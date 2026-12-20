import { useState } from 'react';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, TextField, Select, Modal, Badge, Loading, EmptyState, useAsync, useToast, ConfirmModal } from '../ui/index.jsx';
import { money, toCents, fromCents, date } from '../lib/format.js';

const TYPES = [['percentage', 'Pourcentage'], ['fixed_amount', 'Montant fixe'], ['free_shipping', 'Livraison offerte']];

export default function Discounts() {
  const { data, loading, reload } = useAsync(() => adminApi.get('/discounts'), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const toast = useToast();

  return (
    <Page title="Codes de réduction" subtitle="Créez des promotions à partager avec vos clients"
      actions={<Button variant="primary" icon="plus" onClick={() => setEdit({})}>Créer un code</Button>}>
      <Card flush>
        {loading ? <Loading /> : !data?.length ? (
          <EmptyState icon="discount" title="Aucun code pour l'instant" action={<Button variant="primary" onClick={() => setEdit({})}>Créer un code</Button>} />
        ) : (
          <table className="table">
            <thead><tr><th>Code</th><th>Type</th><th>Statut</th><th>Utilisations</th><th>Remises accordées</th><th /></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.code}</strong><div className="small muted">{d.type === 'percentage' ? `-${d.value}%` : d.type === 'fixed_amount' ? `-${money(d.value)}` : 'Livraison offerte'}{d.min_subtotal > 0 && ` · dès ${money(d.min_subtotal)}`}</div></td>
                  <td>{TYPES.find((t) => t[0] === d.type)[1]}</td>
                  <td>{d.active ? <Badge tone="success">Actif</Badge> : <Badge>Inactif</Badge>}{d.ends_at && new Date(d.ends_at) < new Date() && <> <Badge tone="warning">Expiré</Badge></>}</td>
                  <td>{d.used_count}{d.usage_limit ? ` / ${d.usage_limit}` : ''}</td>
                  <td className="tabular">{money(d.total_discounted)}</td>
                  <td className="right"><Button size="slim" onClick={() => setEdit(d)}>Modifier</Button> <Button size="slim" variant="critical" onClick={() => setDel(d)}>Supprimer</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <DiscountEdit discount={edit} onClose={() => setEdit(null)} onSaved={reload} />}
      <ConfirmModal open={!!del} title={`Supprimer « ${del?.code} » ?`} message="Il ne pourra plus être utilisé au paiement." destructive confirmLabel="Supprimer" onClose={() => setDel(null)} onConfirm={async () => { await adminApi.del(`/discounts/${del.id}`); toast('Code supprimé'); reload(); }} />
    </Page>
  );
}

function DiscountEdit({ discount, onClose, onSaved }) {
  const [form, setForm] = useState({
    code: discount.code || '', type: discount.type || 'percentage',
    value: discount.type === 'fixed_amount' ? fromCents(discount.value) : (discount.value ?? 10),
    min_subtotal: fromCents(discount.min_subtotal || 0), usage_limit: discount.usage_limit || '',
    active: discount.active !== 0, starts_at: discount.starts_at ? discount.starts_at.slice(0, 10) : '',
    ends_at: discount.ends_at ? discount.ends_at.slice(0, 10) : '',
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const save = async () => {
    setErr(null); setBusy(true);
    try {
      const body = {
        code: form.code, type: form.type,
        value: form.type === 'percentage' ? Number(form.value) : (form.type === 'fixed_amount' ? toCents(form.value) : 0),
        min_subtotal: toCents(form.min_subtotal || 0),
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        active: form.active, starts_at: form.starts_at || null, ends_at: form.ends_at || null,
      };
      await (discount.id ? adminApi.put(`/discounts/${discount.id}`, body) : adminApi.post('/discounts', body));
      toast('Code enregistré', 'success');
      onSaved(); onClose();
    } catch (e) { setErr(e); }
    finally { setBusy(false); }
  };
  return (
    <Modal open size="large" onClose={onClose} title={discount.id ? 'Modifier le code' : 'Nouveau code'}
      footer={<><Button onClick={onClose}>Annuler</Button><Button variant="primary" loading={busy} onClick={save}>Enregistrer</Button></>}>
      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', gap: 12 }}>
        <TextField label="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, '') })} error={err?.fields?.code} required />
        <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} options={TYPES} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 12 }}>
        {form.type !== 'free_shipping' && (
          <TextField label={form.type === 'percentage' ? 'Pourcentage' : 'Montant'} suffix={form.type === 'percentage' ? '%' : undefined} prefix={form.type === 'fixed_amount' ? '€' : undefined} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} error={err?.fields?.value} />
        )}
        <TextField label="Montant minimum" prefix="€" value={form.min_subtotal} onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })} help="0 pour aucun" />
        <TextField label="Limite d'utilisation" type="number" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} help="Vide = illimité" />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
        <TextField label="Date de début" type="date" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
        <TextField label="Date de fin" type="date" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
      </div>
      <label className="checkbox" style={{ marginTop: 10 }}><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /><span>Actif</span></label>
    </Modal>
  );
}
