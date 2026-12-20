import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, Loading, ErrorBanner, StatusBadge, Badge, Icon, Modal, TextField, useAsync, useToast, ConfirmModal } from '../ui/index.jsx';
import { money, dateTime, fromCents, toCents, FINANCIAL, FULFILLMENT } from '../lib/format.js';

export default function OrderDetail() {
  const { id } = useParams();
  const { data: o, loading, error, reload } = useAsync(() => adminApi.get(`/orders/${id}`), [id]);
  const [modal, setModal] = useState(null);
  const toast = useToast();
  const action = async (fn, msg) => { try { await fn(); toast(msg, 'success'); reload(); } catch (e) { toast(e.message, 'critical'); } };

  if (loading) return <Page title="Commande" back="/admin/orders"><Loading /></Page>;
  if (error) return <Page title="Commande" back="/admin/orders"><ErrorBanner error={error} /></Page>;

  const canFulfill = o.status === 'open' && o.fulfillment_status === 'unfulfilled' && o.financial_status !== 'pending';
  const canPay = o.status === 'open' && o.financial_status === 'pending';
  const canRefund = ['paid', 'partially_refunded'].includes(o.financial_status) && o.total > o.refunded;
  const canCancel = o.status === 'open' && o.fulfillment_status !== 'fulfilled';
  const addr = o.shipping_address || {};

  return (
    <Page title={`Commande #${o.number}`} back="/admin/orders" subtitle={dateTime(o.created_at)}
      actions={<>
        {canPay && <Button variant="primary" onClick={() => action(() => adminApi.post(`/orders/${id}/pay`), 'Paiement marqué comme reçu')}>Marquer payée</Button>}
        {canFulfill && <Button variant="primary" onClick={() => setModal('fulfill')}>Expédier</Button>}
        {canRefund && <Button onClick={() => setModal('refund')}>Rembourser</Button>}
        {canCancel && <Button variant="critical" onClick={() => setModal('cancel')}>Annuler</Button>}
      </>}>
      <div className="col-2">
        <div className="stack">
          <Card title={<span className="row">Articles <StatusBadge map={FULFILLMENT} value={o.fulfillment_status} /></span>} flush>
            <div style={{ padding: '0 20px' }}>
              {o.items.map((it) => (
                <div key={it.id} className="order-item">
                  {it.image ? <img src={it.image} className="thumb" alt="" /> : <div className="thumb" />}
                  <div className="order-item-info">
                    <div><strong>{it.title}</strong>{it.variant_title && <span className="muted"> · {it.variant_title}</span>}</div>
                    <div className="small muted">{it.sku || '—'} · {money(it.price)} × {it.quantity}</div>
                  </div>
                  <div className="tabular strong">{money(it.price * it.quantity)}</div>
                </div>
              ))}
            </div>
            {o.tracking_number && <div className="banner banner-info" style={{ margin: '12px 20px' }}><Icon name="truck" />Expédié{o.carrier ? ` via ${o.carrier}` : ''} · Suivi : <strong>{o.tracking_number}</strong></div>}
          </Card>

          <Card title={<span className="row">Paiement <StatusBadge map={FINANCIAL} value={o.financial_status} /></span>} flush>
            <div className="order-totals">
              <div className="row"><span className="spacer">Sous-total</span><span className="tabular">{money(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="row"><span className="spacer">Réduction {o.discount_code && `(${o.discount_code})`}</span><span className="tabular">-{money(o.discount)}</span></div>}
              <div className="row"><span className="spacer">Livraison</span><span className="tabular">{money(o.shipping)}</span></div>
              <div className="row total"><span className="spacer">Total</span><span className="tabular">{money(o.total)}</span></div>
              {o.refunded > 0 && <div className="row" style={{ color: 'var(--c-text-muted)' }}><span className="spacer">Remboursé</span><span className="tabular">-{money(o.refunded)}</span></div>}
            </div>
          </Card>

          <Card title="Historique" flush>
            <div className="timeline">{o.events.map((e) => <div key={e.id} className="timeline-item">{e.message}<div className="meta">{dateTime(e.created_at)}</div></div>)}</div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Client">
            {o.customer_id ? <Link to={`/admin/customers/${o.customer_id}`}><strong>{o.customer_name}</strong></Link> : <strong>{o.email}</strong>}
            <div className="muted small">{o.email}</div>
            {addr.phone && <div className="muted small">{addr.phone}</div>}
          </Card>
          <Card title="Adresse de livraison">
            {addr.name ? <>
              <div>{addr.name}</div>
              <div>{addr.address}</div>
              <div>{addr.zip} {addr.city}</div>
              <div className="muted">{addr.country}</div>
            </> : <span className="muted">—</span>}
          </Card>
          <NoteCard order={o} onSaved={reload} />
        </div>
      </div>

      {modal === 'fulfill' && <FulfillModal onClose={() => setModal(null)} onSave={async (d) => { await action(() => adminApi.post(`/orders/${id}/fulfill`, d), 'Commande expédiée'); setModal(null); }} />}
      {modal === 'refund' && <RefundModal max={o.total - o.refunded} onClose={() => setModal(null)} onSave={async (d) => { await action(() => adminApi.post(`/orders/${id}/refund`, d), 'Remboursement effectué'); setModal(null); }} />}
      <ConfirmModal open={modal === 'cancel'} title={`Annuler la commande #${o.number} ?`} message="Les articles seront remis en stock. Si elle était payée, elle sera remboursée." confirmLabel="Annuler la commande" destructive onClose={() => setModal(null)} onConfirm={async () => { await action(() => adminApi.post(`/orders/${id}/cancel`), 'Commande annulée'); }} />
    </Page>
  );
}

function NoteCard({ order, onSaved }) {
  const [note, setNote] = useState(order.note || '');
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const save = async () => { setSaving(true); try { await adminApi.put(`/orders/${order.id}/note`, { note }); toast('Note enregistrée', 'success'); onSaved(); } finally { setSaving(false); } };
  return (
    <Card title="Note interne">
      <TextField multiline={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Visible uniquement par votre équipe" />
      <Button size="slim" onClick={save} loading={saving} style={{ marginTop: 8 }}>Enregistrer</Button>
    </Card>
  );
}

function FulfillModal({ onClose, onSave }) {
  const [form, setForm] = useState({ carrier: 'Colissimo', tracking_number: '' });
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title="Expédier la commande" footer={<><Button onClick={onClose}>Annuler</Button><Button variant="primary" loading={busy} onClick={async () => { setBusy(true); try { await onSave(form); } finally { setBusy(false); } }}>Marquer expédiée</Button></>}>
      <div className="stack">
        <TextField label="Transporteur" value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} />
        <TextField label="Numéro de suivi" value={form.tracking_number} onChange={(e) => setForm({ ...form, tracking_number: e.target.value })} />
      </div>
    </Modal>
  );
}

function RefundModal({ max, onClose, onSave }) {
  const [form, setForm] = useState({ amount: fromCents(max), restock: false, reason: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title="Rembourser" footer={<><Button onClick={onClose}>Annuler</Button><Button variant="primary" loading={busy} onClick={async () => { const amount = toCents(form.amount); if (!amount || amount > max) return setErr('Montant invalide'); setBusy(true); try { await onSave({ amount, restock: form.restock, reason: form.reason }); } finally { setBusy(false); } }}>Rembourser {money(toCents(form.amount) || 0)}</Button></>}>
      <div className="stack">
        <TextField label="Montant" prefix="€" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} error={err} help={`Jusqu'à ${money(max)}`} />
        <label className="checkbox"><input type="checkbox" checked={form.restock} onChange={(e) => setForm({ ...form, restock: e.target.checked })} /><span>Remettre les articles en stock</span></label>
        <TextField label="Motif (facultatif)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
      </div>
    </Modal>
  );
}
