// Shared product/collection queries used by admin and storefront routes.
import { db } from './db.js';

export function loadProducts(ids) {
  if (!ids.length) return [];
  const ph = ids.map(() => '?').join(',');
  const products = db.prepare(`SELECT * FROM products WHERE id IN (${ph})`).all(...ids);
  const images = db.prepare(`SELECT * FROM product_images WHERE product_id IN (${ph}) ORDER BY position, id`).all(...ids);
  const variants = db.prepare(`SELECT * FROM variants WHERE product_id IN (${ph}) ORDER BY position, id`).all(...ids);
  const cols = db.prepare(`SELECT pc.product_id, c.id, c.title, c.handle FROM product_collections pc JOIN collections c ON c.id = pc.collection_id WHERE pc.product_id IN (${ph})`).all(...ids);
  const byId = new Map(products.map((p) => [p.id, { ...p, tags: p.tags ? p.tags.split(',').map((t) => t.trim()).filter(Boolean) : [], images: [], variants: [], collections: [] }]));
  for (const i of images) byId.get(i.product_id).images.push(i);
  for (const v of variants) byId.get(v.product_id).variants.push(v);
  for (const c of cols) byId.get(c.product_id).collections.push({ id: c.id, title: c.title, handle: c.handle });
  for (const p of byId.values()) {
    const prices = p.variants.map((v) => v.price);
    p.price_min = prices.length ? Math.min(...prices) : 0;
    p.price_max = prices.length ? Math.max(...prices) : 0;
    p.inventory = p.variants.reduce((s, v) => s + v.inventory, 0);
    p.image = p.images[0]?.url || '';
  }
  // Keep caller's order.
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

export function getProduct(id) {
  return loadProducts([Number(id)])[0] || null;
}

const SORTS = {
  newest: 'p.created_at DESC, p.id DESC',
  oldest: 'p.created_at ASC, p.id ASC',
  title: 'p.title COLLATE NOCASE ASC',
  price_asc: 'price_min ASC',
  price_desc: 'price_min DESC',
  inventory: 'inventory ASC',
};

/**
 * Search products with filters. Returns { items, total }.
 * opts: q, status, collection (id or handle), type, vendor, min, max (cents), sort, limit, offset, inStock
 */
export function searchProducts(opts = {}) {
  const where = [];
  const args = [];
  if (opts.q) {
    where.push('(p.title LIKE ? OR p.tags LIKE ? OR p.vendor LIKE ? OR p.product_type LIKE ? OR EXISTS (SELECT 1 FROM variants v2 WHERE v2.product_id = p.id AND v2.sku LIKE ?))');
    const like = `%${opts.q}%`;
    args.push(like, like, like, like, like);
  }
  if (opts.status) { where.push('p.status = ?'); args.push(opts.status); }
  if (opts.type) { where.push('p.product_type = ?'); args.push(opts.type); }
  if (opts.vendor) { where.push('p.vendor = ?'); args.push(opts.vendor); }
  if (opts.collection) {
    where.push('EXISTS (SELECT 1 FROM product_collections pc JOIN collections c ON c.id = pc.collection_id WHERE pc.product_id = p.id AND (c.id = ? OR c.handle = ?))');
    args.push(Number(opts.collection) || 0, String(opts.collection));
  }
  const having = [];
  if (opts.min) { having.push('price_min >= ?'); args.push(Number(opts.min)); }
  if (opts.max) { having.push('price_min <= ?'); args.push(Number(opts.max)); }
  if (opts.inStock) having.push('inventory > 0');
  const sql = `SELECT p.id, COALESCE(MIN(v.price), 0) AS price_min, COALESCE(SUM(v.inventory), 0) AS inventory
    FROM products p LEFT JOIN variants v ON v.product_id = p.id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    GROUP BY p.id ${having.length ? 'HAVING ' + having.join(' AND ') : ''}
    ORDER BY ${SORTS[opts.sort] || SORTS.newest}`;
  const all = db.prepare(sql).all(...args);
  const limit = Math.min(Number(opts.limit) || 50, 200);
  const offset = Math.max(Number(opts.offset) || 0, 0);
  return { items: loadProducts(all.slice(offset, offset + limit).map((r) => r.id)), total: all.length };
}

export function listCollections() {
  return db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM product_collections pc WHERE pc.collection_id = c.id) AS products_count
    FROM collections c ORDER BY c.title COLLATE NOCASE`).all();
}
