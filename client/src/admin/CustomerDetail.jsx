import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, Loading, ErrorBanner, StatusBadge, Badge, useAsync, useToast, ConfirmModal } from '../ui/index.jsx';
import { money, dateTime, date, FINANCIAL } from '../lib/format.js';
import { CustomerEdit } from './Customers.jsx';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: c, loading, error, reload } = useAsync(() => adminApi.get(`/customers/${id}`), [id]);
  const [editing, setEditing] = useState(false);
  const [del, setDel] = useState(false);
  if (loading) return <Page title="Client" back="/admin/customers"><Loading /></Page>;
  if (error) return <Page title="Client" back="/admin/customers"><ErrorBanner error={error} /></Page>;

  return (
    <Page title={[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email} back="/admin/customers"
      actions={<><Button onClick={() => setEditing(true)}>Modifier</Button><Button variant="critical" onClick={() => setDel(true)}>Supprimer</Button></>}>
      <div className="col-2">
        <Card title="Commandes" flush>
          {c.orders.length === 0 ? <div style={{ padding: 20 }} className="muted">Ce client n'a pas encore commandé.</div> : (
            <table className="table">
              <thead><tr><th>Commande</th><th>Date</th><th>Statut</th><th className="th-right">Total</th></tr></thead>
              <tbody>
                {c.orders.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => navigate(`/admin/orders/${o.id}`)}>
                    <td><Link to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()}>#{o.number}</Link></td>
                    <td className="nowrap">{dateTime(o.created_at)}</td>
                    <td><StatusBadge map={FINANCIAL} value={o.financial_status} />{o.status === 'cancelled' && <> <Badge tone="critical">Annulée</Badge></>}</td>
                    <td className="right tabular">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <div className="stack">
          <Card title="Statistiques">
            <div className="row" style={{ gap: 24 }}>
              <div><div className="muted small">Commandes</div><div className="strong" style={{ fontSize: 18 }}>{c.orders_count}</div></div>
              <div><div className="muted small">Dépensé</div><div className="strong tabular" style={{ fontSize: 18 }}>{money(c.total_spent)}</div></div>
              <div><div className="muted small">Panier moyen</div><div className="strong tabular" style={{ fontSize: 18 }}>{money(c.orders_count ? Math.round(c.total_spent / c.orders_count) : 0)}</div></div>
            </div>
          </Card>
          <Card title="Coordonnées">
            <div>{c.email}</div>
            {c.phone && <div className="muted">{c.phone}</div>}
            {c.address && <div style={{ marginTop: 8 }}>{c.address}<br />{c.zip} {c.city}<br />{c.country}</div>}
            {c.accepts_marketing ? <Badge tone="success">Accepte le marketing</Badge> : <Badge>Pas de marketing</Badge>}
            <div className="muted small" style={{ marginTop: 8 }}>Inscrit le {date(c.created_at)}</div>
          </Card>
          {c.note && <Card title="Note interne"><div style={{ whiteSpace: 'pre-wrap' }}>{c.note}</div></Card>}
        </div>
      </div>
      {editing && <CustomerEdit customer={c} onClose={() => setEditing(false)} onSaved={reload} />}
      <ConfirmModal open={del} title="Supprimer ce client ?" message="Ses commandes resteront, mais ne lui seront plus liées." confirmLabel="Supprimer" destructive onClose={() => setDel(false)} onConfirm={async () => { await adminApi.del(`/customers/${id}`); toast('Client supprimé'); navigate('/admin/customers'); }} />
    </Page>
  );
}
