import { useState, useEffect } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { storeApi, setToken, getToken } from '../lib/api.js';
import { Loading, useAsync } from '../ui/index.jsx';
import { money, dateTime, FINANCIAL, FULFILLMENT } from '../lib/format.js';
import { useStore } from './StoreApp.jsx';

export default function Account() {
  const navigate = useNavigate();
  const { setCustomer } = useStore();
  const [tab, setTab] = useState('orders');
  const { data: c, loading, reload } = useAsync(() => (getToken('customer') ? storeApi.get('/account') : Promise.resolve(null)), []);
  if (!getToken('customer')) return <Navigate to="/account/login" />;
  if (loading) return <Loading />;
  if (!c) return <Navigate to="/account/login" />;

  const logout = () => { setToken('customer', null); setCustomer(null); navigate('/'); };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div><h1 style={{ fontSize: 24, marginBottom: 4 }}>Mon compte</h1><p style={{ color: '#666' }}>{c.email}</p></div>
        <button className="store-btn outline" onClick={logout}>Se déconnecter</button>
      </div>
      <div className="account-tabs">
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>Commandes ({c.orders.length})</button>
        <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>Informations</button>
      </div>
      {tab === 'orders' ? <Orders orders={c.orders} /> : <Profile customer={c} onSaved={reload} />}
    </>
  );
}

function Orders({ orders }) {
  if (!orders.length) return <div className="empty"><h3>Aucune commande pour le moment</h3><Link to="/products" className="store-btn">Découvrir la boutique</Link></div>;
  return (
    <div>
      {orders.map((o) => {
        const [fl, ft] = FINANCIAL[o.financial_status] || [];
        const [ful, fut] = FULFILLMENT[o.fulfillment_status] || [];
        return (
          <Link key={o.id} to={`/orders/${o.id}`} className="order-row">
            <div>
              <strong>Commande #{o.number}</strong>
              <div style={{ color: '#666', fontSize: 13 }}>{dateTime(o.created_at)}</div>
              <div style={{ marginTop: 6 }}>
                <span className={`sb ${ft || ''}`}>{fl}</span>{' '}
                {o.status !== 'cancelled' && <span className={`sb ${fut || ''}`}>{ful}</span>}
                {o.status === 'cancelled' && <span className="sb critical">Annulée</span>}
              </div>
            </div>
            <strong>{money(o.total)}</strong>
          </Link>
        );
      })}
    </div>
  );
}

function Profile({ customer, onSaved }) {
  const [form, setForm] = useState({ first_name: customer.first_name, last_name: customer.last_name, phone: customer.phone, address: customer.address, city: customer.city, zip: customer.zip, country: customer.country, accepts_marketing: !!customer.accepts_marketing });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const submit = async (e) => { e.preventDefault(); setSaving(true); setSaved(false); try { await storeApi.put('/account', form); setSaved(true); onSaved(); } finally { setSaving(false); } };
  return (
    <form onSubmit={submit} style={{ maxWidth: 560 }}>
      {saved && <div style={{ background: '#e3f1df', color: '#0f6e3b', padding: '10px 14px', borderRadius: 'var(--s-radius)', marginBottom: 16 }}>Enregistré.</div>}
      <div className="field-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="field"><label>Prénom</label><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
        <div className="field"><label>Nom</label><input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
      </div>
      <div className="field"><label>Téléphone</label><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
      <div className="field"><label>Adresse</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
      <div className="field-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: 12 }}>
        <div className="field"><label>Code postal</label><input value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} /></div>
        <div className="field"><label>Ville</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
        <div className="field"><label>Pays</label><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
      </div>
      <label style={{ display: 'flex', gap: 8, marginTop: 10 }}><input type="checkbox" checked={form.accepts_marketing} onChange={(e) => setForm({ ...form, accepts_marketing: e.target.checked })} /><span>Je souhaite recevoir des e-mails marketing</span></label>
      <button type="submit" className="store-btn" style={{ marginTop: 20 }} disabled={saving}>{saving ? '…' : 'Enregistrer'}</button>
    </form>
  );
}
