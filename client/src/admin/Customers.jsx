import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, qs } from '../lib/api.js';
import { Page, Card, Button, TextField, Modal, Icon, Loading, EmptyState, Pagination, Checkbox, useAsync, useDebounced, useToast } from '../ui/index.jsx';
import { money, date } from '../lib/format.js';

const SEGMENTS = [['all', 'Tous'], ['new', 'Nouveaux (30j)'], ['repeat', 'Fidèles'], ['vip', 'VIP (>200€)'], ['inactive', 'Inactifs'], ['marketing', 'Opt-in marketing'], ['no_orders', 'Sans commande']];

export default function Customers() {
  const [segment, setSegment] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 250);
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState(null);
  const navigate = useNavigate();
  const { data, loading, reload } = useAsync(() => adminApi.get(`/customers${qs({ segment, q: dq, limit: 50, offset })}`), [segment, dq, offset]);
  const items = data?.items || [];

  return (
    <Page title="Clients" actions={<Button variant="primary" icon="plus" onClick={() => setEditing({})}>Ajouter</Button>}>
      <Card flush>
        <div style={{ padding: '4px 16px 0', overflowX: 'auto' }}>
          <div className="tabs" role="tablist">
            {SEGMENTS.map(([k, label]) => <button key={k} role="tab" aria-selected={segment === k} className={`tab ${segment === k ? 'active' : ''}`} onClick={() => { setSegment(k); setOffset(0); }}>{label}<span className="tab-count">{data?.segments?.[k] ?? 0}</span></button>)}
          </div>
        </div>
        <div className="filter-bar">
          <TextField placeholder="Nom, e-mail, ville…" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} prefix={<Icon name="search" size={14} />} />
        </div>
        {loading ? <Loading /> : !items.length ? (
          <EmptyState icon="customers" title={q ? 'Aucun client trouvé' : 'Aucun client pour ce segment'} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nom</th><th>E-mail</th><th>Ville</th><th>Commandes</th><th className="th-right">Dépensé</th><th>Inscrit</th></tr></thead>
                <tbody>
                  {items.map((c) => (
                    <tr key={c.id} className="clickable" onClick={() => navigate(`/admin/customers/${c.id}`)}>
                      <td><Link to={`/admin/customers/${c.id}`} onClick={(e) => e.stopPropagation()}>{[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}</Link></td>
                      <td>{c.email}</td><td>{c.city || '—'}</td><td>{c.orders_count}</td>
                      <td className="right tabular">{money(c.total_spent)}</td><td className="nowrap">{date(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination total={data.total} limit={50} offset={offset} onChange={setOffset} />
          </>
        )}
      </Card>
      {editing && <CustomerEdit customer={editing} onClose={() => setEditing(null)} onSaved={(c) => { reload(); navigate(`/admin/customers/${c.id}`); }} />}
    </Page>
  );
}

export function CustomerEdit({ customer, onClose, onSaved }) {
  const [form, setForm] = useState({
    first_name: customer.first_name || '', last_name: customer.last_name || '', email: customer.email || '',
    phone: customer.phone || '', address: customer.address || '', city: customer.city || '', zip: customer.zip || '',
    country: customer.country || 'France', accepts_marketing: customer.accepts_marketing || false, note: customer.note || '', tags: customer.tags || [],
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const save = async () => {
    setErr(null); setBusy(true);
    try {
      const saved = await (customer.id ? adminApi.put(`/customers/${customer.id}`, form) : adminApi.post('/customers', form));
      toast('Client enregistré', 'success');
      onSaved(saved);
      onClose();
    } catch (e) { setErr(e); }
    finally { setBusy(false); }
  };
  return (
    <Modal open size="large" onClose={onClose} title={customer.id ? 'Modifier le client' : 'Nouveau client'}
      footer={<><Button onClick={onClose}>Annuler</Button><Button variant="primary" loading={busy} onClick={save}>Enregistrer</Button></>}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <TextField label="Prénom" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
        <TextField label="Nom" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
        <TextField label="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={err?.fields?.email} required />
        <TextField label="Téléphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <TextField label="Adresse" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 2fr 1fr', gap: 12, marginTop: 12 }}>
        <TextField label="Code postal" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
        <TextField label="Ville" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        <TextField label="Pays" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
      </div>
      <div style={{ marginTop: 12 }}>
        <TextField label="Note interne" multiline={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </div>
      <div style={{ marginTop: 10 }}>
        <Checkbox label="Accepte le marketing" checked={form.accepts_marketing} onChange={(e) => setForm({ ...form, accepts_marketing: e.target.checked })} />
      </div>
    </Modal>
  );
}
