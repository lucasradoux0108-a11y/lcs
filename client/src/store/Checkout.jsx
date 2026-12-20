import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { storeApi, ApiError } from '../lib/api.js';
import { Loading, Icon } from '../ui/index.jsx';
import { money } from '../lib/format.js';
import { useStore, track } from './StoreApp.jsx';

export default function Checkout() {
  const { priced, clearCart, customer, promo } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: customer?.email || '', first_name: customer?.first_name || '', last_name: customer?.last_name || '',
    address: customer?.address || '', city: customer?.city || '', zip: customer?.zip || '', country: customer?.country || 'France', phone: customer?.phone || '',
    card_number: '', expiry: '', cvc: '',
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { track('checkout_started'); }, []);
  useEffect(() => { setForm((f) => ({ ...f, email: customer?.email || f.email, first_name: customer?.first_name || f.first_name, last_name: customer?.last_name || f.last_name, address: customer?.address || f.address, city: customer?.city || f.city, zip: customer?.zip || f.zip })); }, [customer]);

  if (!priced) return <Loading />;
  if (!priced.lines.length) return <div className="empty"><h3>Votre panier est vide</h3><Link to="/products" className="store-btn">Retour à la boutique</Link></div>;

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const sessionId = localStorage.getItem('sid') || '';
      const r = await storeApi.post('/checkout', {
        email: form.email,
        lines: priced.lines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })),
        discount_code: promo || undefined,
        shipping_address: { first_name: form.first_name, last_name: form.last_name, address: form.address, city: form.city, zip: form.zip, country: form.country, phone: form.phone },
        payment: { card_number: form.card_number, expiry: form.expiry, cvc: form.cvc },
        session_id: sessionId,
      });
      clearCart();
      navigate(`/orders/${r.id}?token=${r.token}`, { state: { just: true } });
    } catch (e) { setErr(e); window.scrollTo(0, 0); }
    finally { setBusy(false); }
  };

  const fe = err?.fields || {};
  return (
    <form onSubmit={submit} className="checkout" noValidate>
      <div>
        {err && !err.fields && <div className="checkout-error"><Icon name="alert" /> {err.message}</div>}
        {!customer && <p style={{ marginBottom: 16, color: '#666' }}>Déjà client ? <Link to="/account/login">Connectez-vous</Link></p>}

        <h2>Contact</h2>
        <F label="E-mail" error={fe.email}><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></F>

        <h2>Adresse de livraison</h2>
        <div className="field-grid">
          <F label="Prénom" error={fe.first_name}><input autoComplete="given-name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></F>
          <F label="Nom" error={fe.last_name}><input autoComplete="family-name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required /></F>
        </div>
        <F label="Adresse" error={fe.address}><input autoComplete="street-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required /></F>
        <div className="field-grid cols-3">
          <F label="Code postal" error={fe.zip}><input autoComplete="postal-code" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} required /></F>
          <F label="Ville" error={fe.city}><input autoComplete="address-level2" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></F>
          <F label="Pays"><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></F>
        </div>
        <F label="Téléphone (facultatif)"><input type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></F>

        <h2>Paiement</h2>
        <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>Démo : 4242 4242 4242 4242 passe, 4000 0000 0000 0002 est refusée.</p>
        <F label="Numéro de carte" error={fe.card_number}>
          <input inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={form.card_number} onChange={(e) => setForm({ ...form, card_number: e.target.value.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim() })} required />
        </F>
        <div className="field-grid">
          <F label="Expiration" error={fe.expiry}>
            <input autoComplete="cc-exp" placeholder="MM/AA" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value.replace(/[^\d/]/g, '').replace(/^(\d{2})(?!\/)/, '$1/').slice(0, 5) })} required />
          </F>
          <F label="CVC" error={fe.cvc}>
            <input inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength="4" value={form.cvc} onChange={(e) => setForm({ ...form, cvc: e.target.value.replace(/\D/g, '') })} required />
          </F>
        </div>

        <button type="submit" className="store-btn full large" style={{ marginTop: 24 }} disabled={busy}>
          {busy ? 'Paiement en cours…' : `Payer ${money(priced.total)}`}
        </button>
      </div>

      <aside className="checkout-summary">
        <h3>Votre commande ({priced.lines.reduce((s, l) => s + l.quantity, 0)})</h3>
        <div style={{ maxHeight: 280, overflowY: 'auto', marginBottom: 12 }}>
          {priced.lines.map((l) => (
            <div key={l.variant_id} className="cart-line" style={{ padding: '10px 0' }}>
              {l.image ? <img src={l.image} alt="" /> : <div style={{ width: 56, height: 56, background: 'rgba(0,0,0,0.05)', borderRadius: 6 }} />}
              <div className="cart-line-info">
                <div className="cart-line-title">{l.title}</div>
                {l.variant_title && <div className="cart-line-variant">{l.variant_title}</div>}
                <div className="small" style={{ color: '#666' }}>Qté : {l.quantity}</div>
              </div>
              <strong style={{ fontSize: 14 }}>{money(l.price * l.quantity)}</strong>
            </div>
          ))}
        </div>
        <div className="line"><span>Sous-total</span><span>{money(priced.subtotal)}</span></div>
        {priced.discount > 0 && <div className="line" style={{ color: 'var(--s-accent)' }}><span>Réduction ({priced.discount_code})</span><span>-{money(priced.discount)}</span></div>}
        <div className="line"><span>Livraison</span><span>{priced.shipping === 0 ? 'Offerte' : money(priced.shipping)}</span></div>
        <div className="line total"><span>Total</span><span>{money(priced.total)}</span></div>
      </aside>
    </form>
  );
}

function F({ label, error, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {error && <div className="error">{error}</div>}
    </div>
  );
}
