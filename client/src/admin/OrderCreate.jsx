import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi, qs } from '../lib/api.js';
import { Page, Card, Button, TextField, Icon, EmptyState, useDebounced, useAsync, useToast } from '../ui/index.jsx';
import { money } from '../lib/format.js';

export default function OrderCreate() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const ds = useDebounced(search, 250);
  const products = useAsync(() => (ds ? adminApi.get(`/products${qs({ q: ds, status: 'active', limit: 10 })}`) : Promise.resolve({ items: [] })), [ds]);
  const [lines, setLines] = useState([]);
  const [form, setForm] = useState({ email: '', discount_code: '', payment: 'pending', first_name: '', last_name: '', address: '', city: '', zip: '' });
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);

  const add = (p, v) => setLines((l) => {
    const i = l.findIndex((x) => x.variant_id === v.id);
    if (i >= 0) return l.map((x, j) => j === i ? { ...x, quantity: x.quantity + 1 } : x);
    return [...l, { variant_id: v.id, quantity: 1, title: p.title, variant_title: v.title === 'Default' ? '' : v.title, price: v.price, image: p.image }];
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

  const save = async () => {
    setErr(null);
    setSaving(true);
    try {
      const o = await adminApi.post('/orders', {
        email: form.email, discount_code: form.discount_code || undefined,
        shipping_address: { first_name: form.first_name, last_name: form.last_name, address: form.address, city: form.city, zip: form.zip },
        lines: lines.map(({ variant_id, quantity }) => ({ variant_id, quantity })), payment: form.payment,
      });
      toast(`Commande #${o.number} créée`, 'success');
      navigate(`/admin/orders/${o.id}`);
    } catch (e) { setErr(e); toast(e.message, 'critical'); }
    finally { setSaving(false); }
  };

  return (
    <Page title="Nouvelle commande" back="/admin/orders"
      actions={<Button variant="primary" onClick={save} loading={saving} disabled={!lines.length || !form.email}>Créer la commande</Button>}>
      <div className="col-2">
        <div className="stack">
          <Card title="Articles" flush>
            <div className="filter-bar">
              <TextField placeholder="Rechercher un produit…" value={search} onChange={(e) => setSearch(e.target.value)} prefix={<Icon name="search" size={14} />} />
            </div>
            {ds && products.data?.items.length > 0 && (
              <div style={{ padding: '0 20px 12px' }}>
                {products.data.items.map((p) => p.variants.map((v) => (
                  <div key={v.id} className="row" style={{ padding: '6px 0', borderBottom: '1px solid var(--c-border)' }}>
                    {p.image ? <img src={p.image} className="thumb thumb-sm" alt="" /> : <div className="thumb thumb-sm" />}
                    <div className="spacer"><div>{p.title}{v.title !== 'Default' && <span className="muted"> · {v.title}</span>}</div><div className="small muted">{v.stock} dispo · {money(v.price)}</div></div>
                    <Button size="slim" onClick={() => add(p, v)} disabled={!v.available}>Ajouter</Button>
                  </div>
                )))}
              </div>
            )}
            {lines.length === 0 ? <EmptyState icon="cart" title="Aucun article"><span>Cherchez un produit à ajouter.</span></EmptyState> : (
              <div style={{ padding: '0 20px' }}>
                {lines.map((l, i) => (
                  <div key={l.variant_id} className="order-item">
                    {l.image ? <img src={l.image} className="thumb" alt="" /> : <div className="thumb" />}
                    <div className="order-item-info"><div>{l.title}{l.variant_title && <span className="muted"> · {l.variant_title}</span>}</div><div className="small muted">{money(l.price)}</div></div>
                    <input type="number" min="1" value={l.quantity} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x))} className="input" style={{ width: 70 }} />
                    <div className="tabular strong">{money(l.price * l.quantity)}</div>
                    <button className="icon-btn" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label="Retirer"><Icon name="x" /></button>
                  </div>
                ))}
                <div className="row" style={{ justifyContent: 'flex-end', padding: '10px 0', fontWeight: 600 }}>Sous-total : <span className="tabular">{money(subtotal)}</span></div>
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title="Client">
            <div className="stack">
              <TextField label="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={err?.fields?.email} required />
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <TextField label="Prénom" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
                <TextField label="Nom" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
              </div>
              <TextField label="Adresse" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <div className="grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
                <TextField label="Code postal" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
                <TextField label="Ville" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
            </div>
          </Card>
          <Card title="Paiement et réduction">
            <div className="stack">
              <TextField label="Code promo" value={form.discount_code} onChange={(e) => setForm({ ...form, discount_code: e.target.value.toUpperCase() })} />
              <label className="checkbox"><input type="radio" name="pm" checked={form.payment === 'paid'} onChange={() => setForm({ ...form, payment: 'paid' })} /><span>Déjà payée</span></label>
              <label className="checkbox"><input type="radio" name="pm" checked={form.payment === 'pending'} onChange={() => setForm({ ...form, payment: 'pending' })} /><span>Paiement en attente (facture à envoyer)</span></label>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
