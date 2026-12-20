import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

// Wrap a route so thrown errors reach the error middleware.
export const h = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next);
    if (r && typeof r.then === 'function') r.then((v) => v !== undefined && !res.headersSent && res.json(v), next);
    else if (r !== undefined && !res.headersSent) res.json(r);
  } catch (e) {
    next(e);
  }
};

/**
 * Minimal schema validator. Schema: { field: { type, required, min, max, enum, default } }
 * Types: string, int, bool, email, money (euros or cents → cents int), array, object.
 */
export function validate(body, schema, { partial = false } = {}) {
  const out = {};
  const errors = {};
  const src = body && typeof body === 'object' ? body : {};
  for (const [key, rule] of Object.entries(schema)) {
    let v = src[key];
    if (v === undefined || v === null || v === '') {
      if (rule.required && !partial) errors[key] = 'Champ obligatoire';
      else if (!partial && rule.default !== undefined) out[key] = rule.default;
      else if (v === null && rule.nullable) out[key] = null;
      continue;
    }
    switch (rule.type) {
      case 'string':
      case 'email':
        if (typeof v !== 'string' && typeof v !== 'number') { errors[key] = 'Texte attendu'; continue; }
        v = String(v).trim();
        if (rule.max && v.length > rule.max) { errors[key] = `${rule.max} caractères maximum`; continue; }
        if (rule.min && v.length < rule.min) { errors[key] = `${rule.min} caractères minimum`; continue; }
        if (rule.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { errors[key] = 'E-mail invalide'; continue; }
        if (rule.enum && !rule.enum.includes(v)) { errors[key] = 'Valeur non autorisée'; continue; }
        break;
      case 'int':
        v = Number(v);
        if (!Number.isInteger(v)) { errors[key] = 'Nombre entier attendu'; continue; }
        if (rule.min !== undefined && v < rule.min) { errors[key] = `Minimum ${rule.min}`; continue; }
        if (rule.max !== undefined && v > rule.max) { errors[key] = `Maximum ${rule.max}`; continue; }
        break;
      case 'money':
        // Accepts cents as integer.
        v = Number(v);
        if (!Number.isInteger(v) || v < 0) { errors[key] = 'Montant invalide'; continue; }
        break;
      case 'bool':
        v = v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0;
        break;
      case 'array':
        if (!Array.isArray(v)) { errors[key] = 'Liste attendue'; continue; }
        break;
      case 'object':
        if (typeof v !== 'object' || Array.isArray(v)) { errors[key] = 'Objet attendu'; continue; }
        break;
    }
    out[key] = v;
  }
  if (Object.keys(errors).length) throw new HttpError(422, 'Certains champs sont invalides', errors);
  return out;
}

export function slugify(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';
}

export function uniqueHandle(db, table, base, excludeId = 0) {
  let handle = slugify(base);
  let i = 1;
  const q = db.prepare(`SELECT 1 FROM ${table} WHERE handle = ? AND id != ?`);
  while (q.get(handle, excludeId)) handle = `${slugify(base)}-${++i}`;
  return handle;
}

// ---- Passwords & signed tokens ----
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
}
export function checkPassword(pw, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(pw, salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
export function signToken(payload, ttlSec = 60 * 60 * 24 * 7) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSec * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

export function bearer(req) {
  const a = req.headers.authorization || '';
  return a.startsWith('Bearer ') ? a.slice(7) : null;
}

/**
 * Compute order totals. All amounts in cents.
 * discount: row from discounts table or null. Returns { subtotal, discount, shipping, total }.
 */
export function computeTotals(lines, discount, settings) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  let shipping = subtotal >= settings.free_shipping_threshold && settings.free_shipping_threshold > 0 ? 0 : settings.shipping_rate;
  if (subtotal === 0) shipping = 0;
  let disc = 0;
  if (discount) {
    if (discount.type === 'percentage') disc = Math.round((subtotal * Math.min(discount.value, 100)) / 100);
    else if (discount.type === 'fixed_amount') disc = Math.min(discount.value, subtotal);
    else if (discount.type === 'free_shipping') { disc = shipping; }
  }
  const total = Math.max(0, subtotal + shipping - disc);
  return { subtotal, discount: disc, shipping, total };
}

/** Returns the discount row if usable for this subtotal, else throws a 422 explaining why. */
export function checkDiscount(db, code, subtotal) {
  const d = db.prepare('SELECT * FROM discounts WHERE code = ?').get(String(code).trim());
  const now = new Date().toISOString();
  if (!d || !d.active) throw new HttpError(422, 'Code promo invalide');
  if (d.starts_at && d.starts_at > now) throw new HttpError(422, "Ce code n'est pas encore actif");
  if (d.ends_at && d.ends_at < now) throw new HttpError(422, 'Ce code a expiré');
  if (d.usage_limit !== null && d.used_count >= d.usage_limit) throw new HttpError(422, "Ce code a atteint sa limite d'utilisation");
  if (subtotal < d.min_subtotal) throw new HttpError(422, `Montant minimum : ${(d.min_subtotal / 100).toFixed(2)} €`);
  return d;
}
