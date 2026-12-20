import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-test-'));
process.env.DB_FILE = path.join(dir, 'test.db');
process.env.UPLOAD_DIR = path.join(dir, 'uploads');
const { createApp } = await import('../src/app.js');
const { computeTotals } = await import('../src/util.js');

let server, base, token;
const api = async (method, url, body, auth = token) => {
  const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};

before(async () => {
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}`;
  token = (await api('POST', '/api/admin/login', { email: 'admin@example.com', password: 'admin123' }, null)).body.token;
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('totals: percentage, fixed, free shipping, threshold', () => {
  const s = { shipping_rate: 490, free_shipping_threshold: 5000 };
  const lines = [{ price: 2000, quantity: 2 }];
  assert.deepEqual(computeTotals(lines, null, s), { subtotal: 4000, discount: 0, shipping: 490, total: 4490 });
  assert.equal(computeTotals(lines, { type: 'percentage', value: 10 }, s).total, 4090);
  assert.equal(computeTotals(lines, { type: 'fixed_amount', value: 9999 }, s).total, 490);
  assert.equal(computeTotals(lines, { type: 'free_shipping', value: 0 }, s).total, 4000);
  assert.equal(computeTotals([{ price: 5000, quantity: 1 }], null, s).shipping, 0);
});

test('admin routes require auth', async () => {
  assert.equal((await api('GET', '/api/admin/products', null, null)).status, 401);
  assert.equal((await api('POST', '/api/admin/login', { email: 'admin@example.com', password: 'nope' }, null)).status, 401);
});

test('full flow: product → checkout → fulfil → refund', async () => {
  const bad = await api('POST', '/api/admin/products', { title: '' });
  assert.equal(bad.status, 422);
  assert.ok(bad.body.fields.title);

  const p = await api('POST', '/api/admin/products', { title: 'Vase Test', status: 'active', variants: [{ title: 'Bleu', price: 3000, inventory: 2, sku: 'V-1' }] });
  assert.equal(p.status, 201);
  assert.equal(p.body.handle, 'vase-test');
  const vid = p.body.variants[0].id;

  const d = await api('POST', '/api/admin/discounts', { code: 'test20', type: 'percentage', value: 20 });
  assert.equal(d.body.code, 'TEST20');

  const cart = await api('POST', '/api/store/cart', { lines: [{ variant_id: vid, quantity: 2 }], discount_code: 'TEST20' });
  assert.equal(cart.body.total, 6000 - 1200); // free shipping above 50 €

  const over = await api('POST', '/api/store/cart', { lines: [{ variant_id: vid, quantity: 3 }] });
  assert.equal(over.status, 409);

  const addr = { first_name: 'Ana', last_name: 'Lopez', address: '1 rue A', city: 'Paris', zip: '75001' };
  const declined = await api('POST', '/api/store/checkout', { email: 'ana@test.fr', lines: [{ variant_id: vid, quantity: 1 }], shipping_address: addr, payment: { card_number: '4000 0000 0000 0002', expiry: '12/30', cvc: '123' } }, null);
  assert.equal(declined.status, 402);

  const co = await api('POST', '/api/store/checkout', { email: 'ana@test.fr', lines: [{ variant_id: vid, quantity: 2 }], discount_code: 'TEST20', shipping_address: addr, payment: { card_number: '4242424242424242', expiry: '12/30', cvc: '123' } }, null);
  assert.equal(co.status, 201);
  assert.equal(co.body.total, 4800);

  const status = await api('GET', `/api/store/orders/${co.body.id}?token=${co.body.token}`, null, null);
  assert.equal(status.body.number, co.body.number);
  assert.equal((await api('GET', `/api/store/orders/${co.body.id}?token=nope`, null, null)).status, 404);

  assert.equal((await api('GET', `/api/admin/products/${p.body.id}`)).body.variants[0].inventory, 0);
  const sold = await api('POST', '/api/store/cart', { lines: [{ variant_id: vid, quantity: 1 }] });
  assert.equal(sold.status, 409);

  const f = await api('POST', `/api/admin/orders/${co.body.id}/fulfill`, { tracking_number: 'X1', carrier: 'La Poste' });
  assert.equal(f.body.fulfillment_status, 'fulfilled');

  assert.equal((await api('POST', `/api/admin/orders/${co.body.id}/refund`, { amount: 99999 })).status, 422);
  const part = await api('POST', `/api/admin/orders/${co.body.id}/refund`, { amount: 1000, restock: true });
  assert.equal(part.body.financial_status, 'partially_refunded');
  assert.equal((await api('GET', `/api/admin/products/${p.body.id}`)).body.variants[0].inventory, 2);
  const full = await api('POST', `/api/admin/orders/${co.body.id}/refund`, { amount: 3800 });
  assert.equal(full.body.financial_status, 'refunded');

  const c = await api('GET', '/api/admin/customers?q=ana');
  assert.equal(c.body.items[0].orders_count, 1);
  assert.equal((await api('GET', '/api/admin/discounts')).body.find((x) => x.code === 'TEST20').used_count, 1);
});

test('cancel restocks and refunds a paid order', async () => {
  const p = await api('POST', '/api/admin/products', { title: 'Bol', status: 'active', variants: [{ price: 1000, inventory: 5 }] });
  const o = await api('POST', '/api/admin/orders', { email: 'b@test.fr', lines: [{ variant_id: p.body.variants[0].id, quantity: 3 }], payment: 'paid' });
  assert.equal(o.status, 201);
  const c = await api('POST', `/api/admin/orders/${o.body.id}/cancel`);
  assert.equal(c.body.status, 'cancelled');
  assert.equal(c.body.financial_status, 'refunded');
  assert.equal((await api('GET', `/api/admin/products/${p.body.id}`)).body.variants[0].inventory, 5);
});

test('customer account: register, login, orders', async () => {
  const reg = await api('POST', '/api/store/account/register', { email: 'zoe@test.fr', password: 'motdepasse1', first_name: 'Zoé' }, null);
  assert.equal(reg.status, 201);
  assert.equal((await api('POST', '/api/store/account/register', { email: 'zoe@test.fr', password: 'motdepasse1' }, null)).status, 409);
  assert.equal((await api('POST', '/api/store/account/login', { email: 'zoe@test.fr', password: 'mauvais!!' }, null)).status, 401);
  const login = await api('POST', '/api/store/account/login', { email: 'ZOE@test.fr', password: 'motdepasse1' }, null);
  const me = await api('GET', '/api/store/account', null, login.body.token);
  assert.equal(me.body.first_name, 'Zoé');
  assert.equal(me.body.password_hash, undefined);
});

test('drafts are hidden from the storefront', async () => {
  await api('POST', '/api/admin/products', { title: 'Secret', status: 'draft', variants: [{ price: 100, inventory: 1 }] });
  assert.equal((await api('GET', '/api/store/products/secret', null, null)).status, 404);
  assert.ok(!(await api('GET', '/api/store/products?q=Secret', null, null)).body.items.length);
});

test('settings validate theme colours', async () => {
  assert.equal((await api('PUT', '/api/admin/settings', { theme: { primary: 'red' } })).status, 422);
  const ok = await api('PUT', '/api/admin/settings', { store_name: 'Test', theme: { primary: '#ff0000' } });
  assert.equal(ok.body.theme.primary, '#ff0000');
  assert.equal(ok.body.theme.accent, '#008060');
  assert.equal((await api('GET', '/api/store/settings', null, null)).body.store_name, 'Test');
});
