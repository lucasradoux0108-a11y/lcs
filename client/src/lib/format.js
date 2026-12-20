const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const money = (cents) => eur.format((cents || 0) / 100);
export const date = (s) => (s ? new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z')).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const dateTime = (s) => (s ? new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z')).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
// "12,50" or "12.5" → 1250 cents; returns NaN when invalid.
export const toCents = (v) => {
  const n = Number(String(v).replace(',', '.').replace(/\s/g, ''));
  return String(v).trim() === '' || !Number.isFinite(n) || n < 0 ? NaN : Math.round(n * 100);
};
export const fromCents = (c) => (c === null || c === undefined ? '' : (c / 100).toFixed(2));

export const FINANCIAL = { paid: ['Payée', 'success'], pending: ['Paiement en attente', 'warning'], refunded: ['Remboursée', 'neutral'], partially_refunded: ['Remboursée partiellement', 'neutral'] };
export const FULFILLMENT = { fulfilled: ['Expédiée', 'neutral'], unfulfilled: ['Non expédiée', 'attention'] };
export const PRODUCT_STATUS = { active: ['Actif', 'success'], draft: ['Brouillon', 'info'], archived: ['Archivé', 'neutral'] };
