import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const file = process.env.DB_FILE || path.resolve('data/shop.db');
if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });

export const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

// Migrations: each entry runs once, tracked by PRAGMA user_version.
const migrations = [
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE collections (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL, handle TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE products (
    id INTEGER PRIMARY KEY, title TEXT NOT NULL, handle TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft',
    vendor TEXT NOT NULL DEFAULT '', product_type TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '', option_name TEXT NOT NULL DEFAULT 'Titre',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE product_images (
    id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE variants (
    id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Default', sku TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL, compare_at_price INTEGER, inventory INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE product_collections (
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    PRIMARY KEY (product_id, collection_id)
  );

  CREATE TABLE customers (
    id INTEGER PRIMARY KEY, first_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL UNIQUE COLLATE NOCASE, phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', zip TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT 'France', tags TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
    accepts_marketing INTEGER NOT NULL DEFAULT 0, password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE discounts (
    id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    type TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0, min_subtotal INTEGER NOT NULL DEFAULT 0,
    usage_limit INTEGER, used_count INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
    starts_at TEXT, ends_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE orders (
    id INTEGER PRIMARY KEY, number INTEGER NOT NULL UNIQUE,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL, email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', financial_status TEXT NOT NULL DEFAULT 'pending',
    fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled',
    subtotal INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0, shipping INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL, refunded INTEGER NOT NULL DEFAULT 0, discount_code TEXT,
    shipping_address TEXT NOT NULL DEFAULT '{}', tracking_number TEXT, carrier TEXT, note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE order_items (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER, variant_id INTEGER, title TEXT NOT NULL, variant_title TEXT NOT NULL DEFAULT '',
    sku TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, quantity INTEGER NOT NULL
  );

  CREATE TABLE order_events (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE analytics_events (
    id INTEGER PRIMARY KEY, type TEXT NOT NULL, session_id TEXT NOT NULL DEFAULT '',
    product_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_events_type_date ON analytics_events(type, created_at);
  CREATE INDEX idx_orders_date ON orders(created_at);
  `,
];

const version = db.prepare('PRAGMA user_version').get().user_version;
for (let i = version; i < migrations.length; i++) {
  db.exec('BEGIN');
  try {
    db.exec(migrations[i]);
    db.exec(`PRAGMA user_version = ${i + 1}`);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const DEFAULT_SETTINGS = {
  store_name: 'Ma Boutique',
  contact_email: 'contact@example.com',
  currency: 'EUR',
  shipping_rate: 490,
  free_shipping_threshold: 5000,
  theme: {
    preset: 'minimal',
    primary: '#111111',
    accent: '#008060',
    background: '#ffffff',
    text: '#1a1a1a',
    font: 'system',
    radius: 8,
    hero_title: 'Nouvelle collection',
    hero_subtitle: 'Des produits pensés pour durer.',
    hero_image: '',
    hero_cta: 'Découvrir',
    announcement: 'Livraison offerte dès 50 €',
    featured_collection: '',
  },
};

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = structuredClone(DEFAULT_SETTINGS);
  for (const r of rows) s[r.key] = JSON.parse(r.value);
  s.theme = { ...DEFAULT_SETTINGS.theme, ...s.theme };
  return s;
}

export function saveSettings(patch) {
  const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  tx(() => {
    for (const [k, v] of Object.entries(patch)) if (k in DEFAULT_SETTINGS) up.run(k, JSON.stringify(v));
  });
  return getSettings();
}
