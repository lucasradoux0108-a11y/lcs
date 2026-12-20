// Fetch wrapper: JSON in/out, attaches the right token, throws ApiError with field errors.
export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

const TOKENS = { admin: 'admin_token', customer: 'customer_token' };
export const getToken = (kind) => localStorage.getItem(TOKENS[kind]);
export const setToken = (kind, t) => (t ? localStorage.setItem(TOKENS[kind], t) : localStorage.removeItem(TOKENS[kind]));

async function request(kind, method, url, body) {
  const token = getToken(kind);
  const isBlob = body instanceof Blob;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { ...(body && !isBlob ? { 'content-type': 'application/json' } : {}), ...(isBlob ? { 'content-type': body.type } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? (isBlob ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Impossible de joindre le serveur. Vérifiez votre connexion.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && kind === 'admin' && !url.endsWith('/login')) {
      setToken('admin', null);
      window.dispatchEvent(new Event('admin-logout'));
    }
    throw new ApiError(res.status, data.error || `Erreur ${res.status}`, data.fields);
  }
  return data;
}

const make = (kind, prefix) => ({
  get: (u) => request(kind, 'GET', prefix + u),
  post: (u, b) => request(kind, 'POST', prefix + u, b ?? {}),
  put: (u, b) => request(kind, 'PUT', prefix + u, b),
  del: (u) => request(kind, 'DELETE', prefix + u),
});
export const adminApi = make('admin', '/api/admin');
export const storeApi = make('customer', '/api/store');

export const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== '' && v !== undefined && v !== null && v !== false) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};
