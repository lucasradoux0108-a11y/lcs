// Fills the database with a demo catalogue, customers, orders and traffic.
// Usage: npm run seed  (refuses to run on a non-empty database unless --force)
import fs from 'node:fs';
import path from 'node:path';
import { db, tx, saveSettings } from './db.js';
import { slugify } from './util.js';
import { UPLOAD_DIR } from './routes/admin.js';

const force = process.argv.includes('--force');
if (!force && db.prepare('SELECT COUNT(*) AS n FROM products').get().n > 0) {
  console.log('La base contient déjà des produits. Relancez avec --force pour tout effacer et recharger la démo.');
  process.exit(0);
}

let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

// Generated illustrations so the demo works offline.
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
function illustration(name, hue, shape) {
  const shapes = {
    mug: '<rect x="150" y="170" width="200" height="220" rx="24" fill="#fff" opacity=".92"/><path d="M350 220h40a40 40 0 0 1 0 80h-40" fill="none" stroke="#fff" stroke-width="22" opacity=".92"/>',
    lamp: '<path d="M170 140h160l50 140H120z" fill="#fff" opacity=".92"/><rect x="238" y="280" width="24" height="120" fill="#fff" opacity=".85"/><rect x="170" y="396" width="160" height="22" rx="11" fill="#fff" opacity=".92"/>',
    bag: '<rect x="130" y="200" width="240" height="210" rx="22" fill="#fff" opacity=".92"/><path d="M190 200v-30a60 60 0 0 1 120 0v30" fill="none" stroke="#fff" stroke-width="20" opacity=".92"/>',
    shirt: '<path d="M180 120l-80 50 30 70 40-20v190h160V220l40 20 30-70-80-50c-10 30-40 45-70 45s-60-15-70-45z" fill="#fff" opacity=".92"/>',
    bottle: '<rect x="215" y="100" width="70" height="60" rx="10" fill="#fff" opacity=".85"/><rect x="180" y="160" width="140" height="260" rx="40" fill="#fff" opacity=".92"/>',
    candle: '<rect x="170" y="210" width="160" height="200" rx="16" fill="#fff" opacity=".92"/><path d="M250 120c25 30 25 60 0 80-25-20-25-50 0-80z" fill="#ffd166"/>',
    plant: '<path d="M180 300h140l-20 110H200z" fill="#fff" opacity=".92"/><path d="M250 300c0-80-60-120-100-130 10 60 40 110 100 130zm0 0c0-90 60-130 100-140-10 70-40 120-100 140z" fill="#fff" opacity=".8"/>',
    watch: '<rect x="215" y="100" width="70" height="300" rx="16" fill="#fff" opacity=".7"/><circle cx="250" cy="250" r="85" fill="#fff"/><path d="M250 250V200M250 250h35" stroke="hsl(' + hue + ',40%,35%)" stroke-width="10" stroke-linecap="round"/>',
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,72%)"/><stop offset="1" stop-color="hsl(${(hue + 30) % 360},50%,52%)"/></linearGradient></defs><rect width="500" height="500" fill="url(#g)"/>${shapes[shape]}</svg>`;
  const file = `demo-${slugify(name)}.svg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), svg);
  return `/uploads/${file}`;
}

const collections = [
  ['Maison', 'Objets du quotidien pour un intérieur chaleureux.'],
  ['Mode', 'Pièces essentielles et accessoires.'],
  ['Bien-être', 'Prenez soin de vous.'],
  ['Nouveautés', 'Les dernières arrivées.'],
];

// [title, type, vendor, shape, hue, basePrice cents, collections, options]
const products = [
  ['Mug en grès émaillé', 'Arts de la table', 'Atelier Nord', 'mug', 200, 1890, [0, 3], ['Sable', 'Ardoise', 'Céladon']],
  ['Lampe de chevet Halo', 'Luminaires', 'Lumen', 'lamp', 35, 6900, [0], ['Laiton', 'Noir mat']],
  ['Bougie parfumée Figuier', 'Décoration', 'Atelier Nord', 'candle', 20, 2400, [0, 2], null],
  ['Sac cabas en toile', 'Sacs', 'Maison Lin', 'bag', 140, 3900, [1, 3], ['Naturel', 'Marine', 'Terracotta']],
  ['T-shirt coton bio', 'Vêtements', 'Maison Lin', 'shirt', 260, 2900, [1], ['S', 'M', 'L', 'XL']],
  ['Gourde isotherme 500 ml', 'Accessoires', 'Eaux Vives', 'bottle', 180, 2490, [2, 3], ['Blanc', 'Vert sauge']],
  ['Plante Pilea en pot', 'Décoration', 'Vert Urbain', 'plant', 110, 2200, [0, 2], null],
  ['Montre minimaliste', 'Accessoires', 'Tempo', 'watch', 0, 12900, [1], ['Cuir brun', 'Maille acier']],
  ['Lampe à poser Dune', 'Luminaires', 'Lumen', 'lamp', 300, 8900, [0, 3], null],
  ['Bougie Bois de cèdre', 'Décoration', 'Atelier Nord', 'candle', 45, 2400, [0, 2], null],
  ['Tote bag brodé', 'Sacs', 'Maison Lin', 'bag', 330, 2500, [1], null],
  ['Sweat col rond', 'Vêtements', 'Maison Lin', 'shirt', 220, 5900, [1, 3], ['S', 'M', 'L']],
];

const firstNames = ['Camille', 'Léa', 'Hugo', 'Louis', 'Chloé', 'Emma', 'Lucas', 'Manon', 'Nathan', 'Inès', 'Jules', 'Sarah', 'Tom', 'Zoé', 'Adam', 'Jade'];
const lastNames = ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent'];
const cities = [['Paris', '75011'], ['Lyon', '69003'], ['Marseille', '13006'], ['Nantes', '44000'], ['Lille', '59000'], ['Bordeaux', '33000'], ['Toulouse', '31000']];

tx(() => {
  for (const t of ['order_events', 'order_items', 'orders', 'discounts', 'product_collections', 'variants', 'product_images', 'products', 'collections', 'customers', 'analytics_events', 'settings']) db.exec(`DELETE FROM ${t}`);

  const colIds = collections.map(([title, description], i) => Number(db.prepare('INSERT INTO collections (title, handle, description, image) VALUES (?, ?, ?, ?)')
    .run(title, slugify(title), description, illustration(`collection-${title}`, [30, 220, 150, 300][i], ['lamp', 'bag', 'bottle', 'plant'][i])).lastInsertRowid));

  const variantIds = [];
  products.forEach(([title, type, vendor, shape, hue, price, cols, opts], i) => {
    const pid = Number(db.prepare(`INSERT INTO products (title, handle, description, status, vendor, product_type, tags, option_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`).run(
      title, slugify(title),
      `${title} : conçu avec soin par ${vendor}. Matériaux sélectionnés, finitions soignées et fabrication responsable. Un essentiel qui accompagne votre quotidien.`,
      i === 11 ? 'draft' : 'active', vendor, type, [type.toLowerCase(), vendor.toLowerCase()].join(', '),
      opts ? (opts[0].length <= 2 ? 'Taille' : 'Couleur') : 'Titre', `-${(products.length - i) * 4} days`).lastInsertRowid);
    db.prepare('INSERT INTO product_images (product_id, url, position) VALUES (?, ?, 0)').run(pid, illustration(title, hue, shape));
    db.prepare('INSERT INTO product_images (product_id, url, position) VALUES (?, ?, 1)').run(pid, illustration(`${title}-2`, (hue + 60) % 360, shape));
    (opts || ['Default']).forEach((o, j) => {
      const vid = Number(db.prepare('INSERT INTO variants (product_id, title, sku, price, compare_at_price, inventory, position) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(pid, o, `${vendor.slice(0, 3).toUpperCase()}-${String(pid).padStart(3, '0')}-${j + 1}`, price, i % 4 === 0 ? Math.round(price * 1.25) : null, i === 2 ? 3 : int(4, 60), j).lastInsertRowid);
      variantIds.push({ id: vid, pid, title, variant: o === 'Default' ? '' : o, price, image: `/uploads/demo-${slugify(title)}.svg`, sku: `${vendor.slice(0, 3).toUpperCase()}-${String(pid).padStart(3, '0')}-${j + 1}` });
    });
    for (const c of cols) db.prepare('INSERT INTO product_collections (product_id, collection_id) VALUES (?, ?)').run(pid, colIds[c]);
  });

  db.prepare("INSERT INTO discounts (code, type, value, min_subtotal, usage_limit, used_count) VALUES ('BIENVENUE10', 'percentage', 10, 0, NULL, 0)").run();
  db.prepare("INSERT INTO discounts (code, type, value, min_subtotal, usage_limit, used_count) VALUES ('NOEL15', 'fixed_amount', 1500, 6000, 100, 0)").run();
  db.prepare("INSERT INTO discounts (code, type, value, min_subtotal, usage_limit, used_count) VALUES ('LIVRAISON', 'free_shipping', 0, 0, NULL, 0)").run();

  const customers = [];
  for (let i = 0; i < 28; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 7) % lastNames.length];
    const [city, zip] = pick(cities);
    customers.push(Number(db.prepare(`INSERT INTO customers (first_name, last_name, email, phone, address, city, zip, accepts_marketing, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`).run(fn, ln, `${slugify(fn)}.${slugify(ln)}${i}@exemple.fr`, `06 ${int(10, 99)} ${int(10, 99)} ${int(10, 99)} ${int(10, 99)}`,
      `${int(1, 120)} rue de la République`, city, zip, rand() > 0.5 ? 1 : 0, `-${int(1, 120)} days`).lastInsertRowid));
  }

  const discounts = { BIENVENUE10: (s) => Math.round(s * 0.1), NOEL15: (s) => (s >= 6000 ? 1500 : 0) };
  let number = 1000;
  for (let d = 60; d >= 0; d--) {
    const n = int(0, 4) + (d < 14 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const cid = pick(customers);
      const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(cid);
      const lines = Array.from({ length: int(1, 3) }, () => ({ ...pick(variantIds), qty: int(1, 2) }));
      const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
      const code = rand() < 0.2 ? pick(Object.keys(discounts)) : null;
      const discount = code ? discounts[code](subtotal) : 0;
      const shipping = subtotal >= 5000 ? 0 : 490;
      const total = subtotal + shipping - discount;
      const age = d * 86400 + int(0, 80000);
      const fulfilled = d > 2 || rand() > 0.6;
      const pending = d < 3 && rand() < 0.2;
      const cancelled = !pending && rand() < 0.04;
      const refunded = !cancelled && fulfilled && rand() < 0.05 ? total : 0;
      const oid = Number(db.prepare(`INSERT INTO orders (number, customer_id, email, status, financial_status, fulfillment_status, subtotal, discount, shipping, total, refunded, discount_code, shipping_address, tracking_number, carrier, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`).run(
        ++number, cid, c.email, cancelled ? 'cancelled' : 'open', pending ? 'pending' : refunded || cancelled ? 'refunded' : 'paid',
        fulfilled && !pending && !cancelled ? 'fulfilled' : 'unfulfilled', subtotal, discount, shipping, total, cancelled ? total : refunded, code && discount ? code : null,
        JSON.stringify({ name: `${c.first_name} ${c.last_name}`, first_name: c.first_name, last_name: c.last_name, address: c.address, city: c.city, zip: c.zip, country: c.country, phone: c.phone }),
        fulfilled && !pending && !cancelled ? `6A${int(100000000, 999999999)}` : null, fulfilled && !pending && !cancelled ? 'Colissimo' : null, `-${age} seconds`).lastInsertRowid);
      for (const l of lines) db.prepare('INSERT INTO order_items (order_id, product_id, variant_id, title, variant_title, sku, image, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(oid, l.pid, l.id, l.title, l.variant, l.sku, l.image, l.price, l.qty);
      const ev = db.prepare(`INSERT INTO order_events (order_id, message, created_at) VALUES (?, ?, datetime('now', ?))`);
      ev.run(oid, 'Commande passée', `-${age} seconds`);
      if (!pending) ev.run(oid, `Paiement de ${(total / 100).toFixed(2)} € reçu`, `-${age - 5} seconds`);
      if (fulfilled && !pending && !cancelled) ev.run(oid, 'Commande expédiée via Colissimo', `-${Math.max(age - 86400, 60)} seconds`);
      if (cancelled) ev.run(oid, 'Commande annulée, articles remis en stock', `-${Math.max(age - 3600, 60)} seconds`);
      if (refunded) ev.run(oid, `Remboursement de ${(refunded / 100).toFixed(2)} €`, `-${Math.max(age - 172800, 60)} seconds`);
      if (code && discount) db.prepare('UPDATE discounts SET used_count = used_count + 1 WHERE code = ?').run(code);

      // Traffic that led to this purchase.
      const sid = `seed-${oid}`;
      const at = `-${age + 600} seconds`;
      const evt = db.prepare(`INSERT INTO analytics_events (type, session_id, product_id, created_at) VALUES (?, ?, ?, datetime('now', ?))`);
      for (const t of ['page_view', 'product_view', 'add_to_cart', 'checkout_started', 'purchase']) evt.run(t, sid, lines[0].pid, at);
    }
    // Sessions that did not convert.
    for (let s = 0; s < int(25, 45); s++) {
      const sid = `seed-v-${d}-${s}`;
      const at = `-${d * 86400 + int(0, 80000)} seconds`;
      const evt = db.prepare(`INSERT INTO analytics_events (type, session_id, product_id, created_at) VALUES (?, ?, ?, datetime('now', ?))`);
      evt.run('page_view', sid, null, at);
      const r = rand();
      if (r < 0.55) evt.run('product_view', sid, pick(variantIds).pid, at);
      if (r < 0.15) evt.run('add_to_cart', sid, pick(variantIds).pid, at);
      if (r < 0.05) evt.run('checkout_started', sid, null, at);
    }
  }
});

saveSettings({ store_name: 'Maison Lumen', theme: { featured_collection: 'nouveautes', hero_image: '/uploads/demo-lampe-a-poser-dune.svg' } });
console.log('Démo chargée : 12 produits, 4 collections, 28 clients, commandes sur 60 jours, 3 codes promo.');
