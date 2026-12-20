import { db, tx, getSettings } from './db.js';
import { HttpError, computeTotals, checkDiscount } from './util.js';

export function loadOrder(id) {
  const o = db.prepare(`SELECT o.*, c.first_name, c.last_name FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`).get(Number(id));
  if (!o) return null;
  o.shipping_address = JSON.parse(o.shipping_address || '{}');
  o.items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(o.id);
  o.events = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC').all(o.id);
  o.customer_name = [o.first_name, o.last_name].filter(Boolean).join(' ') || o.shipping_address.name || o.email;
  return o;
}

export function addEvent(orderId, message) {
  db.prepare('INSERT INTO order_events (order_id, message) VALUES (?, ?)').run(orderId, message);
}

/** Resolve cart lines [{variant_id, quantity}] against the DB, checking stock. */
export function resolveLines(lines) {
  if (!Array.isArray(lines) || !lines.length) throw new HttpError(422, 'Le panier est vide');
  const q = db.prepare(`SELECT v.*, p.title AS product_title, p.status, p.option_name,
    (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY position, id LIMIT 1) AS image
    FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`);
  const merged = new Map();
  for (const l of lines) {
    const qty = Number(l?.quantity);
    const vid = Number(l?.variant_id);
    if (!Number.isInteger(qty) || qty < 1 || qty > 999 || !Number.isInteger(vid)) throw new HttpError(422, 'Ligne de panier invalide');
    merged.set(vid, (merged.get(vid) || 0) + qty);
  }
  return [...merged].map(([vid, quantity]) => {
    const v = q.get(vid);
    if (!v || v.status !== 'active') throw new HttpError(422, "Un produit du panier n'est plus disponible");
    if (v.inventory < quantity) throw new HttpError(409, `Stock insuffisant pour « ${v.product_title} » (${v.inventory} restant${v.inventory > 1 ? 's' : ''})`);
    return {
      variant_id: v.id, product_id: v.product_id, title: v.product_title,
      variant_title: v.title === 'Default' ? '' : v.title, sku: v.sku, image: v.image || '',
      price: v.price, quantity, available: v.inventory,
    };
  });
}

/**
 * Create an order. Decrements stock, increments discount usage, links or creates the customer.
 * payment: 'paid' | 'pending'
 */
export function createOrder({ email, lines, discount_code, shipping_address = {}, customer_id = null, payment = 'paid', note = '' }) {
  return tx(() => {
    const settings = getSettings();
    const resolved = resolveLines(lines);
    const subtotal = resolved.reduce((s, l) => s + l.price * l.quantity, 0);
    const discount = discount_code ? checkDiscount(db, discount_code, subtotal) : null;
    const totals = computeTotals(resolved, discount, settings);

    let custId = customer_id;
    if (!custId) {
      const existing = db.prepare('SELECT id FROM customers WHERE email = ?').get(email);
      custId = existing ? existing.id : Number(db.prepare(`INSERT INTO customers (email, first_name, last_name, address, city, zip, country, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(email, shipping_address.first_name || '', shipping_address.last_name || '', shipping_address.address || '', shipping_address.city || '', shipping_address.zip || '', shipping_address.country || 'France', shipping_address.phone || '').lastInsertRowid);
    }
    const number = (db.prepare('SELECT MAX(number) AS n FROM orders').get().n || 1000) + 1;
    const name = [shipping_address.first_name, shipping_address.last_name].filter(Boolean).join(' ');
    const id = Number(db.prepare(`INSERT INTO orders (number, customer_id, email, financial_status, subtotal, discount, shipping, total, discount_code, shipping_address, note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(number, custId, email, payment, totals.subtotal, totals.discount, totals.shipping, totals.total, discount?.code || null, JSON.stringify({ ...shipping_address, name }), note).lastInsertRowid);

    const ins = db.prepare('INSERT INTO order_items (order_id, product_id, variant_id, title, variant_title, sku, image, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const dec = db.prepare('UPDATE variants SET inventory = inventory - ? WHERE id = ? AND inventory >= ?');
    for (const l of resolved) {
      ins.run(id, l.product_id, l.variant_id, l.title, l.variant_title, l.sku, l.image, l.price, l.quantity);
      if (dec.run(l.quantity, l.variant_id, l.quantity).changes !== 1) throw new HttpError(409, `Stock insuffisant pour « ${l.title} »`);
    }
    if (discount) db.prepare('UPDATE discounts SET used_count = used_count + 1 WHERE id = ?').run(discount.id);
    addEvent(id, 'Commande passée');
    if (payment === 'paid') addEvent(id, `Paiement de ${(totals.total / 100).toFixed(2)} € reçu`);
    return loadOrder(id);
  });
}

const restock = (orderId) => {
  const up = db.prepare('UPDATE variants SET inventory = inventory + ? WHERE id = ?');
  for (const it of db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?').all(orderId)) if (it.variant_id) up.run(it.quantity, it.variant_id);
};

export function markPaid(id) {
  const o = loadOrder(id);
  if (!o) throw new HttpError(404, 'Commande introuvable');
  if (o.financial_status !== 'pending') throw new HttpError(409, 'Cette commande est déjà payée');
  db.prepare("UPDATE orders SET financial_status = 'paid' WHERE id = ?").run(o.id);
  addEvent(o.id, `Paiement de ${(o.total / 100).toFixed(2)} € marqué comme reçu`);
  return loadOrder(o.id);
}

export function fulfill(id, { tracking_number = '', carrier = '' } = {}) {
  const o = loadOrder(id);
  if (!o) throw new HttpError(404, 'Commande introuvable');
  if (o.status === 'cancelled') throw new HttpError(409, 'Commande annulée');
  if (o.fulfillment_status === 'fulfilled') throw new HttpError(409, 'Commande déjà expédiée');
  db.prepare("UPDATE orders SET fulfillment_status = 'fulfilled', tracking_number = ?, carrier = ? WHERE id = ?").run(tracking_number || null, carrier || null, o.id);
  addEvent(o.id, `Commande expédiée${carrier ? ` via ${carrier}` : ''}${tracking_number ? ` (suivi ${tracking_number})` : ''}`);
  return loadOrder(o.id);
}

/** Simulated refund (no payment provider). amount in cents; restock puts items back in inventory. */
export function refund(id, { amount, restock: doRestock = false, reason = '' }) {
  return tx(() => {
    const o = loadOrder(id);
    if (!o) throw new HttpError(404, 'Commande introuvable');
    if (!['paid', 'partially_refunded'].includes(o.financial_status)) throw new HttpError(409, 'Seule une commande payée peut être remboursée');
    const max = o.total - o.refunded;
    if (!Number.isInteger(amount) || amount <= 0 || amount > max) throw new HttpError(422, `Montant invalide (maximum ${(max / 100).toFixed(2)} €)`);
    const refunded = o.refunded + amount;
    db.prepare('UPDATE orders SET refunded = ?, financial_status = ? WHERE id = ?').run(refunded, refunded === o.total ? 'refunded' : 'partially_refunded', o.id);
    if (doRestock) restock(o.id);
    addEvent(o.id, `Remboursement de ${(amount / 100).toFixed(2)} €${reason ? ` : ${reason}` : ''}${doRestock ? ' (articles remis en stock)' : ''}`);
    return loadOrder(o.id);
  });
}

export function cancel(id) {
  return tx(() => {
    const o = loadOrder(id);
    if (!o) throw new HttpError(404, 'Commande introuvable');
    if (o.status === 'cancelled') throw new HttpError(409, 'Commande déjà annulée');
    if (o.fulfillment_status === 'fulfilled') throw new HttpError(409, "Impossible d'annuler une commande expédiée");
    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(o.id);
    restock(o.id);
    if (o.financial_status === 'paid' || o.financial_status === 'partially_refunded') {
      db.prepare("UPDATE orders SET refunded = total, financial_status = 'refunded' WHERE id = ?").run(o.id);
      addEvent(o.id, `Remboursement intégral de ${((o.total - o.refunded) / 100).toFixed(2)} €`);
    }
    addEvent(o.id, 'Commande annulée, articles remis en stock');
    return loadOrder(o.id);
  });
}
