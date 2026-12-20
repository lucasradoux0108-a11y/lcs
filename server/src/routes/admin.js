import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, tx, getSettings, saveSettings } from '../db.js';
import { h, HttpError, validate, uniqueHandle, signToken, verifyToken, bearer } from '../util.js';
import { getProduct, searchProducts, listCollections } from '../catalog.js';
import { loadOrder, createOrder, markPaid, fulfill, refund, cancel } from '../orders.js';
import { report, dashboard } from '../analytics.js';

const r = express.Router();
const notFound = (m) => { throw new HttpError(404, m); };
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || 'data/uploads');

// ---------- Auth ----------
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

r.post('/login', h((req) => {
  const { email, password } = validate(req.body, { email: { type: 'email', required: true }, password: { type: 'string', required: true } });
  const ok = email.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    crypto.timingSafeEqual(crypto.createHash('sha256').update(password).digest(), crypto.createHash('sha256').update(ADMIN_PASSWORD).digest());
  if (!ok) throw new HttpError(401, 'E-mail ou mot de passe incorrect');
  return { token: signToken({ role: 'admin', email }), email };
}));

r.use((req, res, next) => {
  const p = verifyToken(bearer(req));
  if (!p || p.role !== 'admin') return next(new HttpError(401, 'Session expirée, reconnectez-vous'));
  req.admin = p;
  next();
});

r.get('/me', h((req) => ({ email: req.admin.email })));

// ---------- Dashboard & analytics ----------
r.get('/dashboard', h((req) => dashboard(req.query.days)));
r.get('/reports', h((req) => report(req.query.days)));

// ---------- Uploads ----------
r.post('/uploads', express.raw({ type: 'image/*', limit: '8mb' }), h((req) => {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[req.headers['content-type']];
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(422, 'Image PNG, JPEG, WebP ou GIF attendue');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), req.body);
  return { url: `/uploads/${name}` };
}));

// ---------- Products ----------
const productSchema = {
  title: { type: 'string', required: true, max: 200 },
  description: { type: 'string', max: 20000, default: '' },
  status: { type: 'string', enum: ['active', 'draft', 'archived'], default: 'draft' },
  vendor: { type: 'string', max: 100, default: '' },
  product_type: { type: 'string', max: 100, default: '' },
  tags: { type: 'array', default: [] },
  option_name: { type: 'string', max: 50, default: 'Titre' },
  images: { type: 'array', default: [] },
  variants: { type: 'array', default: [] },
  collection_ids: { type: 'array', default: [] },
};
const variantSchema = {
  id: { type: 'int' },
  title: { type: 'string', max: 100, default: 'Default' },
  sku: { type: 'string', max: 100, default: '' },
  price: { type: 'money', required: true },
  compare_at_price: { type: 'money', nullable: true },
  inventory: { type: 'int', min: 0, max: 1e7, default: 0 },
};

function saveProduct(id, body, partial) {
  const data = validate(body, productSchema, { partial });
  const variants = data.variants?.map((v, i) => {
    try { return validate(v, variantSchema); } catch (e) { throw new HttpError(422, `Variante ${i + 1} : ${Object.values(e.fields || {}).join(', ') || e.message}`, { variants: e.fields }); }
  });
  if (variants && !partial && !variants.length) throw new HttpError(422, 'Au moins une variante est requise', { variants: 'Ajoutez un prix' });
  const titles = variants?.map((v) => v.title.toLowerCase());
  if (titles && new Set(titles).size !== titles.length) throw new HttpError(422, 'Deux variantes ont le même nom');
  if (data.images?.some((u) => typeof u !== 'string' || !/^(https?:\/\/|\/uploads\/)/.test(u))) throw new HttpError(422, 'URL d’image invalide', { images: 'URL http(s) attendue' });

  return tx(() => {
    if (id) {
      if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) throw new HttpError(404, 'Produit introuvable');
    } else {
      id = Number(db.prepare('INSERT INTO products (title, handle) VALUES (?, ?)').run(data.title, uniqueHandle(db, 'products', data.title)).lastInsertRowid);
    }
    const cols = ['title', 'description', 'status', 'vendor', 'product_type', 'option_name'].filter((k) => k in data);
    const sets = cols.map((k) => `${k} = ?`);
    const vals = cols.map((k) => data[k]);
    if ('tags' in data) { sets.push('tags = ?'); vals.push(data.tags.map(String).map((t) => t.trim()).filter(Boolean).join(', ')); }
    sets.push("updated_at = datetime('now')");
    db.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).run(...vals, id);

    if (data.images) {
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
      const ins = db.prepare('INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)');
      data.images.forEach((u, i) => ins.run(id, u, i));
    }
    if (variants) {
      const keep = variants.filter((v) => v.id).map((v) => v.id);
      db.prepare(`DELETE FROM variants WHERE product_id = ? AND id NOT IN (${keep.map(() => '?').join(',') || '0'})`).run(id, ...keep);
      const upd = db.prepare('UPDATE variants SET title = ?, sku = ?, price = ?, compare_at_price = ?, inventory = ?, position = ? WHERE id = ? AND product_id = ?');
      const ins = db.prepare('INSERT INTO variants (product_id, title, sku, price, compare_at_price, inventory, position) VALUES (?, ?, ?, ?, ?, ?, ?)');
      variants.forEach((v, i) => {
        const args = [v.title, v.sku, v.price, v.compare_at_price ?? null, v.inventory, i];
        if (v.id) upd.run(...args, v.id, id); else ins.run(id, ...args);
      });
    }
    if (data.collection_ids) {
      db.prepare('DELETE FROM product_collections WHERE product_id = ?').run(id);
      const ins = db.prepare('INSERT OR IGNORE INTO product_collections (product_id, collection_id) SELECT ?, id FROM collections WHERE id = ?');
      for (const c of data.collection_ids) ins.run(id, Number(c));
    }
    return getProduct(id);
  });
}

r.get('/products', h((req) => searchProducts(req.query)));
r.get('/products/facets', h(() => ({
  types: db.prepare("SELECT DISTINCT product_type AS v FROM products WHERE product_type != '' ORDER BY v").all().map((x) => x.v),
  vendors: db.prepare("SELECT DISTINCT vendor AS v FROM products WHERE vendor != '' ORDER BY v").all().map((x) => x.v),
})));
r.get('/products/:id', h((req) => getProduct(req.params.id) || notFound('Produit introuvable')));
r.post('/products', h((req, res) => { res.status(201); return saveProduct(null, req.body, false); }));
r.put('/products/:id', h((req) => saveProduct(Number(req.params.id), req.body, true)));
r.post('/products/bulk', h((req) => {
  const { ids, action } = validate(req.body, { ids: { type: 'array', required: true }, action: { type: 'string', required: true, enum: ['active', 'draft', 'archived', 'delete'] } });
  const nums = ids.map(Number).filter(Number.isInteger);
  const ph = nums.map(() => '?').join(',') || '0';
  const n = action === 'delete'
    ? db.prepare(`DELETE FROM products WHERE id IN (${ph})`).run(...nums).changes
    : db.prepare(`UPDATE products SET status = ?, updated_at = datetime('now') WHERE id IN (${ph})`).run(action, ...nums).changes;
  return { updated: n };
}));
r.delete('/products/:id', h((req, res) => {
  const n = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id)).changes;
  if (!n) throw new HttpError(404, 'Produit introuvable');
  res.status(204).end();
}));

// ---------- Collections ----------
const collectionSchema = {
  title: { type: 'string', required: true, max: 200 },
  description: { type: 'string', max: 5000, default: '' },
  image: { type: 'string', max: 2000, default: '' },
};
r.get('/collections', h(() => listCollections()));
r.post('/collections', h((req, res) => {
  const d = validate(req.body, collectionSchema);
  const id = db.prepare('INSERT INTO collections (title, handle, description, image) VALUES (?, ?, ?, ?)').run(d.title, uniqueHandle(db, 'collections', d.title), d.description, d.image).lastInsertRowid;
  res.status(201);
  return db.prepare('SELECT * FROM collections WHERE id = ?').get(id);
}));
r.put('/collections/:id', h((req) => {
  const d = validate(req.body, collectionSchema);
  const n = db.prepare('UPDATE collections SET title = ?, description = ?, image = ? WHERE id = ?').run(d.title, d.description, d.image, Number(req.params.id)).changes;
  if (!n) throw new HttpError(404, 'Collection introuvable');
  return db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(req.params.id));
}));
r.delete('/collections/:id', h((req, res) => {
  if (!db.prepare('DELETE FROM collections WHERE id = ?').run(Number(req.params.id)).changes) throw new HttpError(404, 'Collection introuvable');
  res.status(204).end();
}));

// ---------- Orders ----------
r.get('/orders', h((req) => {
  const where = [];
  const args = [];
  const { q, status, financial, fulfillment } = req.query;
  if (q) { where.push("(CAST(o.number AS TEXT) LIKE ? OR o.email LIKE ? OR (c.first_name || ' ' || c.last_name) LIKE ?)"); args.push(`%${String(q).replace(/^#/, '')}%`, `%${q}%`, `%${q}%`); }
  if (status) { where.push('o.status = ?'); args.push(status); }
  if (financial) { where.push('o.financial_status = ?'); args.push(financial); }
  if (fulfillment) { where.push('o.fulfillment_status = ?'); args.push(fulfillment); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const total = db.prepare(`SELECT COUNT(*) AS n FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ${w}`).get(...args).n;
  const items = db.prepare(`SELECT o.id, o.number, o.email, o.total, o.refunded, o.status, o.financial_status, o.fulfillment_status, o.created_at,
      TRIM(COALESCE(c.first_name,'') || ' ' || COALESCE(c.last_name,'')) AS customer_name,
      (SELECT SUM(quantity) FROM order_items WHERE order_id = o.id) AS items_count
      FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ${w} ORDER BY o.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { items, total };
}));
r.get('/orders/:id', h((req) => loadOrder(req.params.id) || notFound('Commande introuvable')));
r.post('/orders', h((req, res) => {
  const d = validate(req.body, {
    email: { type: 'email', required: true }, lines: { type: 'array', required: true },
    discount_code: { type: 'string' }, shipping_address: { type: 'object', default: {} },
    payment: { type: 'string', enum: ['paid', 'pending'], default: 'pending' }, note: { type: 'string', max: 2000, default: '' },
  });
  res.status(201);
  return createOrder(d);
}));
r.post('/orders/:id/pay', h((req) => markPaid(req.params.id)));
r.post('/orders/:id/fulfill', h((req) => fulfill(req.params.id, validate(req.body, { tracking_number: { type: 'string', max: 100 }, carrier: { type: 'string', max: 100 } }))));
r.post('/orders/:id/refund', h((req) => refund(req.params.id, validate(req.body, { amount: { type: 'money', required: true }, restock: { type: 'bool', default: 0 }, reason: { type: 'string', max: 500, default: '' } }))));
r.post('/orders/:id/cancel', h((req) => cancel(req.params.id)));
r.put('/orders/:id/note', h((req) => {
  const { note } = validate(req.body, { note: { type: 'string', max: 2000, default: '' } });
  if (!db.prepare('UPDATE orders SET note = ? WHERE id = ?').run(note, Number(req.params.id)).changes) throw new HttpError(404, 'Commande introuvable');
  return loadOrder(req.params.id);
}));

// ---------- Customers ----------
const customerSchema = {
  first_name: { type: 'string', max: 100, default: '' }, last_name: { type: 'string', max: 100, default: '' },
  email: { type: 'email', required: true }, phone: { type: 'string', max: 50, default: '' },
  address: { type: 'string', max: 300, default: '' }, city: { type: 'string', max: 100, default: '' },
  zip: { type: 'string', max: 20, default: '' }, country: { type: 'string', max: 100, default: 'France' },
  tags: { type: 'array', default: [] }, note: { type: 'string', max: 5000, default: '' },
  accepts_marketing: { type: 'bool', default: 0 },
};
// Segments are saved filters computed from order history.
const SEGMENTS = {
  all: '1=1',
  repeat: 'orders_count >= 2',
  vip: 'total_spent >= 20000',
  new: "c.created_at >= datetime('now', '-30 days')",
  no_orders: 'orders_count = 0',
  marketing: 'c.accepts_marketing = 1',
  inactive: "orders_count > 0 AND last_order_at < datetime('now', '-90 days')",
};
const customerSelect = `SELECT * FROM (SELECT c.id, c.first_name, c.last_name, c.email, c.phone, c.address, c.city, c.zip, c.country, c.tags, c.note,
    c.accepts_marketing, c.created_at,
    (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND o.status != 'cancelled') AS orders_count,
    (SELECT COALESCE(SUM(total - refunded), 0) FROM orders o WHERE o.customer_id = c.id AND o.status != 'cancelled' AND o.financial_status != 'pending') AS total_spent,
    (SELECT MAX(created_at) FROM orders o WHERE o.customer_id = c.id) AS last_order_at
    FROM customers c) c`;
const fmtCustomer = (c) => c && ({ ...c, tags: c.tags ? c.tags.split(',').map((t) => t.trim()).filter(Boolean) : [] });

r.get('/customers', h((req) => {
  const seg = SEGMENTS[req.query.segment] || SEGMENTS.all;
  const args = [];
  let w = `WHERE ${seg}`;
  if (req.query.q) { w += " AND (c.email LIKE ? OR (c.first_name || ' ' || c.last_name) LIKE ? OR c.city LIKE ?)"; const l = `%${req.query.q}%`; args.push(l, l, l); }
  const sort = { spent: 'total_spent DESC', orders: 'orders_count DESC', name: 'c.last_name COLLATE NOCASE' }[req.query.sort] || 'c.id DESC';
  const all = db.prepare(`${customerSelect} ${w} ORDER BY ${sort}`).all(...args);
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const segments = Object.fromEntries(Object.entries(SEGMENTS).map(([k, s]) => [k, db.prepare(`SELECT COUNT(*) AS n FROM (${customerSelect} WHERE ${s})`).get().n]));
  return { items: all.slice(offset, offset + limit).map(fmtCustomer), total: all.length, segments };
}));
r.get('/customers/:id', h((req) => {
  const c = fmtCustomer(db.prepare(`${customerSelect} WHERE c.id = ?`).get(Number(req.params.id)));
  if (!c) throw new HttpError(404, 'Client introuvable');
  c.orders = db.prepare('SELECT id, number, total, financial_status, fulfillment_status, status, created_at FROM orders WHERE customer_id = ? ORDER BY id DESC').all(c.id);
  return c;
}));
function saveCustomer(id, body) {
  const d = validate(body, customerSchema);
  const vals = [d.first_name, d.last_name, d.email, d.phone, d.address, d.city, d.zip, d.country, d.tags.map(String).join(', '), d.note, d.accepts_marketing];
  try {
    if (id) {
      if (!db.prepare('UPDATE customers SET first_name=?, last_name=?, email=?, phone=?, address=?, city=?, zip=?, country=?, tags=?, note=?, accepts_marketing=? WHERE id = ?').run(...vals, id).changes) throw new HttpError(404, 'Client introuvable');
    } else {
      id = Number(db.prepare('INSERT INTO customers (first_name, last_name, email, phone, address, city, zip, country, tags, note, accepts_marketing) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(...vals).lastInsertRowid);
    }
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new HttpError(409, 'Un client avec cet e-mail existe déjà', { email: 'Déjà utilisé' });
    throw e;
  }
  return fmtCustomer(db.prepare(`${customerSelect} WHERE c.id = ?`).get(id));
}
r.post('/customers', h((req, res) => { res.status(201); return saveCustomer(null, req.body); }));
r.put('/customers/:id', h((req) => saveCustomer(Number(req.params.id), req.body)));
r.delete('/customers/:id', h((req, res) => {
  if (!db.prepare('DELETE FROM customers WHERE id = ?').run(Number(req.params.id)).changes) throw new HttpError(404, 'Client introuvable');
  res.status(204).end();
}));

// ---------- Discounts ----------
const discountSchema = {
  code: { type: 'string', required: true, min: 3, max: 40 },
  type: { type: 'string', required: true, enum: ['percentage', 'fixed_amount', 'free_shipping'] },
  value: { type: 'int', min: 0, default: 0 },
  min_subtotal: { type: 'money', default: 0 },
  usage_limit: { type: 'int', min: 1, nullable: true },
  active: { type: 'bool', default: 1 },
  starts_at: { type: 'string', nullable: true },
  ends_at: { type: 'string', nullable: true },
};
function saveDiscount(id, body) {
  const d = validate(body, discountSchema);
  d.code = d.code.toUpperCase().replace(/\s+/g, '');
  if (d.type === 'percentage' && (d.value < 1 || d.value > 100)) throw new HttpError(422, 'Pourcentage entre 1 et 100', { value: 'Entre 1 et 100' });
  if (d.type === 'fixed_amount' && d.value < 1) throw new HttpError(422, 'Montant requis', { value: 'Montant requis' });
  for (const k of ['starts_at', 'ends_at']) if (d[k] && Number.isNaN(Date.parse(d[k]))) throw new HttpError(422, 'Date invalide', { [k]: 'Date invalide' });
  const vals = [d.code, d.type, d.value, d.min_subtotal, d.usage_limit ?? null, d.active, d.starts_at ? new Date(d.starts_at).toISOString() : null, d.ends_at ? new Date(d.ends_at).toISOString() : null];
  try {
    if (id) {
      if (!db.prepare('UPDATE discounts SET code=?, type=?, value=?, min_subtotal=?, usage_limit=?, active=?, starts_at=?, ends_at=? WHERE id = ?').run(...vals, id).changes) throw new HttpError(404, 'Code introuvable');
    } else id = db.prepare('INSERT INTO discounts (code, type, value, min_subtotal, usage_limit, active, starts_at, ends_at) VALUES (?,?,?,?,?,?,?,?)').run(...vals).lastInsertRowid;
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new HttpError(409, 'Ce code existe déjà', { code: 'Déjà utilisé' });
    throw e;
  }
  return db.prepare('SELECT * FROM discounts WHERE id = ?').get(id);
}
r.get('/discounts', h(() => db.prepare(`SELECT d.*, (SELECT COALESCE(SUM(discount),0) FROM orders o WHERE o.discount_code = d.code AND o.status != 'cancelled') AS total_discounted FROM discounts d ORDER BY d.id DESC`).all()));
r.post('/discounts', h((req, res) => { res.status(201); return saveDiscount(null, req.body); }));
r.put('/discounts/:id', h((req) => saveDiscount(Number(req.params.id), req.body)));
r.delete('/discounts/:id', h((req, res) => {
  if (!db.prepare('DELETE FROM discounts WHERE id = ?').run(Number(req.params.id)).changes) throw new HttpError(404, 'Code introuvable');
  res.status(204).end();
}));

// ---------- Settings & theme ----------
r.get('/settings', h(() => getSettings()));
r.put('/settings', h((req) => {
  const d = validate(req.body, {
    store_name: { type: 'string', min: 1, max: 100 }, contact_email: { type: 'email' },
    currency: { type: 'string', enum: ['EUR'] },
    shipping_rate: { type: 'money' }, free_shipping_threshold: { type: 'money' },
    theme: { type: 'object' },
  }, { partial: true });
  if (d.theme) {
    const t = d.theme;
    for (const k of ['primary', 'accent', 'background', 'text']) if (t[k] !== undefined && !/^#[0-9a-f]{6}$/i.test(t[k])) throw new HttpError(422, `Couleur invalide : ${k}`, { [k]: 'Format #rrggbb' });
    if (t.radius !== undefined && !(Number.isInteger(t.radius) && t.radius >= 0 && t.radius <= 24)) throw new HttpError(422, 'Arrondi entre 0 et 24', { radius: '0 à 24' });
    if (t.font !== undefined && !['system', 'serif', 'mono', 'rounded'].includes(t.font)) throw new HttpError(422, 'Police invalide');
    for (const k of Object.keys(t)) if (typeof t[k] === 'string' && t[k].length > 500) throw new HttpError(422, `Texte trop long : ${k}`);
    d.theme = { ...getSettings().theme, ...t };
  }
  return saveSettings(d);
}));

export default r;
