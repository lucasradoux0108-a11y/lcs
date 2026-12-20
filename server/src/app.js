import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import adminRoutes, { UPLOAD_DIR } from './routes/admin.js';
import storeRoutes from './routes/store.js';
import { HttpError } from './util.js';

const CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

// Tiny in-memory rate limiter for auth endpoints (per IP).
// shortcut: per-process memory, use a shared store (Redis) if running several instances.
function rateLimit(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const e = hits.get(key)?.filter((t) => now - t < windowMs) || [];
    e.push(now);
    hits.set(key, e);
    if (e.length > max) return next(new HttpError(429, 'Trop de tentatives, réessayez dans une minute'));
    next();
  };
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' });
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const authLimit = rateLimit(20, 60_000);
  app.use(['/api/admin/login', '/api/store/account/login', '/api/store/account/register'], authLimit);
  app.use('/api/admin', adminRoutes);
  app.use('/api/store', storeRoutes);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', (req, res, next) => next(new HttpError(404, 'Route inconnue')));

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false }));
    app.get('*', (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') err = new HttpError(400, 'JSON invalide');
    if (err.type === 'entity.too.large') err = new HttpError(413, 'Fichier trop volumineux');
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Erreur interne du serveur' : err.message, fields: err.fields });
  });
  return app;
}
