import express from 'express';
import { db, getSettings } from '../db.js';
import { h, HttpError, validate, computeTotals, checkDiscount, hashPassword, checkPassword, signToken, verifyToken, bearer } from '../util.js';
import { searchProducts, listCollections, loadProducts } from '../catalog.js';
import { createOrder, resolveLines, loadOrder } from '../orders.js';

const r = express.Router();

const publicSettings = () => {
  const s = getSettings();
  return { store_name: s.store_name, contact_email: s.contact_email, currency: s.currency, shipping_rate: s.shipping_rate, free_shipping_threshold: s.free_shipping_threshold, theme: s.theme };
};
// Storefront hides stock levels beyond "available" and strips internal fields.
const publicProduct = (p) => p && ({
  id: p.id, title: p.title, handle: p.handle, description: p.description, vendor: p.vendor, product_type: p.product_type,
  tags: p.tags, option_name: p.option_name, images: p.images.map((i) => i.url), image: p.image,
  price_min: p.price_min, price_max: p.price_max, available: p.inventory > 0,
  collections: p.collections,
  variants: p.variants.map((v) => ({ id: v.id, title: v.title, price: v.price, compare_at_price: v.compare_at_price, available: v.inventory > 0, stock: Math.min(v.inventory, 10) })),
});

const customerFrom = (req) => {
  const p = verifyToken(bearer(req));
  return p?.role === 'customer' ? db.prepare('SELECT * FROM customers WHERE id = ?').get(p.id) : null;
};

r.get('/settings', h(() => publicSettings()));
r.get('/collections', h(() => listCollections().filter((c) => c.products_count > 0)));
r.get('/collections/:handle', h((req) => {
  const c = db.prepare('SELECT * FROM collections WHERE handle = ?').get(req.params.handle);
  if (!c) throw new HttpError(404, 'Collection introuvable');
  return c;
}));
r.get('/products', h((req) => {
  const { q, collection, type, min, max, sort, limit, offset, in_stock } = req.query;
  const res = searchProducts({ q, collection, type, min, max, sort, limit: limit || 24, offset, inStock: in_stock === '1', status: 'active' });
  const types = db.prepare("SELECT DISTINCT product_type AS v FROM products WHERE status = 'active' AND product_type != '' ORDER BY v").all().map((x) => x.v);
  return { items: res.items.map(publicProduct), total: res.total, types };
}));
r.get('/products/:handle', h((req) => {
  const row = db.prepare("SELECT id FROM products WHERE handle = ? AND status = 'active'").get(req.params.handle);
  if (!row) throw new HttpError(404, 'Produit introuvable');
  const p = loadProducts([row.id])[0];
  const related = searchProducts({ status: 'active', collection: p.collections[0]?.id, limit: 5 }).items.filter((x) => x.id !== p.id).slice(0, 4);
  return { ...publicProduct(p), related: related.map(publicProduct) };
}));

// Price a cart without creating an order: returns resolved lines + totals, or a discount error.
r.post('/cart', h((req) => {
  const { lines, discount_code } = validate(req.body, { lines: { type: 'array', default: [] }, discount_code: { type: 'string', max: 40 } });
  const settings = getSettings();
  if (!lines.length) return { lines: [], ...computeTotals([], null, settings), discount_code: null };
  const resolved = resolveLines(lines);
  const subtotal = resolved.reduce((s, l) => s + l.price * l.quantity, 0);
  let discount = null;
  let discount_error = null;
  if (discount_code) {
    try { discount = checkDiscount(db, discount_code, subtotal); } catch (e) { discount_error = e.message; }
  }
  return { lines: resolved, ...computeTotals(resolved, discount, settings), discount_code: discount?.code || null, discount_error };
}));

r.post('/checkout', h((req, res) => {
  const d = validate(req.body, {
    email: { type: 'email', required: true },
    lines: { type: 'array', required: true },
    discount_code: { type: 'string', max: 40 },
    shipping_address: { type: 'object', required: true },
    payment: { type: 'object', required: true },
    session_id: { type: 'string', max: 100, default: '' },
  });
  const a = validate(d.shipping_address, {
    first_name: { type: 'string', required: true, max: 100 }, last_name: { type: 'string', required: true, max: 100 },
    address: { type: 'string', required: true, max: 300 }, city: { type: 'string', required: true, max: 100 },
    zip: { type: 'string', required: true, max: 20 }, country: { type: 'string', max: 100, default: 'France' },
    phone: { type: 'string', max: 50, default: '' },
  });
  // Simulated card payment: test numbers only, 4000000000000002 is declined (like a payment gateway sandbox).
  const card = String(d.payment.card_number || '').replace(/\s+/g, '');
  if (!/^\d{16}$/.test(card)) throw new HttpError(422, 'Numéro de carte invalide', { card_number: '16 chiffres' });
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(d.payment.expiry || ''))) throw new HttpError(422, "Date d'expiration invalide", { expiry: 'MM/AA' });
  if (!/^\d{3,4}$/.test(String(d.payment.cvc || ''))) throw new HttpError(422, 'CVC invalide', { cvc: '3 chiffres' });
  if (card === '4000000000000002') throw new HttpError(402, 'Paiement refusé par la banque. Essayez une autre carte.');

  const customer = customerFrom(req);
  const order = createOrder({ email: customer?.email || d.email, lines: d.lines, discount_code: d.discount_code, shipping_address: a, customer_id: customer?.id || null, payment: 'paid' });
  if (d.session_id) db.prepare("INSERT INTO analytics_events (type, session_id) VALUES ('purchase', ?)").run(d.session_id);
  res.status(201);
  return { id: order.id, number: order.number, total: order.total, email: order.email, token: signToken({ role: 'order', id: order.id }, 60 * 60 * 24 * 30) };
}));

// Order status page, accessible with the token returned at checkout or as the owning customer.
r.get('/orders/:id', h((req) => {
  const p = verifyToken(String(req.query.token || '')) || {};
  const customer = customerFrom(req);
  const o = loadOrder(req.params.id);
  if (!o || !((p.role === 'order' && p.id === o.id) || (customer && customer.id === o.customer_id))) throw new HttpError(404, 'Commande introuvable');
  const { note, events, ...pub } = o;
  return { ...pub, events: events.filter((e) => !e.message.startsWith('Note')) };
}));

const EVENT_TYPES = ['page_view', 'product_view', 'add_to_cart', 'checkout_started'];
r.post('/events', h((req, res) => {
  const d = validate(req.body, { type: { type: 'string', required: true, enum: EVENT_TYPES }, session_id: { type: 'string', required: true, max: 100 }, product_id: { type: 'int' } });
  db.prepare('INSERT INTO analytics_events (type, session_id, product_id) VALUES (?, ?, ?)').run(d.type, d.session_id, d.product_id ?? null);
  res.status(204).end();
}));

// ---------- Customer accounts ----------
const authResponse = (c) => ({ token: signToken({ role: 'customer', id: c.id }), customer: { id: c.id, email: c.email, first_name: c.first_name, last_name: c.last_name } });

r.post('/account/register', h((req, res) => {
  const d = validate(req.body, {
    email: { type: 'email', required: true }, password: { type: 'string', required: true, min: 8, max: 200 },
    first_name: { type: 'string', max: 100, default: '' }, last_name: { type: 'string', max: 100, default: '' },
    accepts_marketing: { type: 'bool', default: 0 },
  });
  const existing = db.prepare('SELECT * FROM customers WHERE email = ?').get(d.email);
  if (existing?.password_hash) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail', { email: 'Déjà utilisé' });
  let id;
  // A guest who already ordered claims their customer record by creating a password.
  if (existing) {
    db.prepare('UPDATE customers SET password_hash = ?, first_name = COALESCE(NULLIF(?, \'\'), first_name), last_name = COALESCE(NULLIF(?, \'\'), last_name), accepts_marketing = ? WHERE id = ?')
      .run(hashPassword(d.password), d.first_name, d.last_name, d.accepts_marketing, existing.id);
    id = existing.id;
  } else {
    id = db.prepare('INSERT INTO customers (email, first_name, last_name, accepts_marketing, password_hash) VALUES (?, ?, ?, ?, ?)').run(d.email, d.first_name, d.last_name, d.accepts_marketing, hashPassword(d.password)).lastInsertRowid;
  }
  res.status(201);
  return authResponse(db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
}));

r.post('/account/login', h((req) => {
  const d = validate(req.body, { email: { type: 'email', required: true }, password: { type: 'string', required: true } });
  const c = db.prepare('SELECT * FROM customers WHERE email = ?').get(d.email);
  if (!c || !checkPassword(d.password, c.password_hash)) throw new HttpError(401, 'E-mail ou mot de passe incorrect');
  return authResponse(c);
}));

r.get('/account', h((req) => {
  const c = customerFrom(req);
  if (!c) throw new HttpError(401, 'Connectez-vous pour accéder à votre compte');
  const orders = db.prepare('SELECT id, number, total, financial_status, fulfillment_status, status, created_at FROM orders WHERE customer_id = ? ORDER BY id DESC').all(c.id);
  const { password_hash, note, tags, ...pub } = c;
  return { ...pub, orders };
}));

r.put('/account', h((req) => {
  const c = customerFrom(req);
  if (!c) throw new HttpError(401, 'Connectez-vous pour accéder à votre compte');
  const d = validate(req.body, {
    first_name: { type: 'string', max: 100, default: '' }, last_name: { type: 'string', max: 100, default: '' },
    phone: { type: 'string', max: 50, default: '' }, address: { type: 'string', max: 300, default: '' },
    city: { type: 'string', max: 100, default: '' }, zip: { type: 'string', max: 20, default: '' },
    country: { type: 'string', max: 100, default: 'France' }, accepts_marketing: { type: 'bool', default: 0 },
  });
  db.prepare('UPDATE customers SET first_name=?, last_name=?, phone=?, address=?, city=?, zip=?, country=?, accepts_marketing=? WHERE id = ?')
    .run(d.first_name, d.last_name, d.phone, d.address, d.city, d.zip, d.country, d.accepts_marketing, c.id);
  return { ok: true };
}));

export default r;
