import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, qs } from '../lib/api.js';
import { Page, Card, Button, TextField, Select, Icon, Loading, EmptyState, StatusBadge, Pagination, Badge, useAsync, useDebounced } from '../ui/index.jsx';
import { money, dateTime, FINANCIAL, FULFILLMENT } from '../lib/format.js';

const TABS = [['all', 'Toutes'], ['unfulfilled', 'Non expédiées'], ['pending', 'Paiement en attente'], ['cancelled', 'Annulées']];

export default function Orders() {
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 250);
  const [offset, setOffset] = useState(0);
  const navigate = useNavigate();
  const query = { q: dq, limit: 50, offset, ...(tab === 'unfulfilled' ? { fulfillment: 'unfulfilled', status: 'open' } : tab === 'pending' ? { financial: 'pending', status: 'open' } : tab === 'cancelled' ? { status: 'cancelled' } : {}) };
  const list = useAsync(() => adminApi.get(`/orders${qs(query)}`), [tab, dq, offset]);
  const items = list.data?.items || [];

  return (
    <Page title="Commandes" actions={<Button variant="primary" icon="plus" onClick={() => navigate('/admin/orders/new')}>Créer</Button>}>
      <Card flush>
        <div style={{ padding: '4px 16px 0' }}>
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => { setTab(k); setOffset(0); }}>{label}</button>)}
          </div>
        </div>
        <div className="filter-bar">
          <TextField placeholder="Rechercher par numéro, client, e-mail…" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} prefix={<Icon name="search" size={14} />} />
        </div>
        {list.loading ? <Loading /> : items.length === 0 ? (
          <EmptyState icon="orders" title={q ? 'Aucune commande trouvée' : 'Aucune commande pour l\'instant'} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Commande</th><th>Date</th><th>Client</th><th>Total</th><th>Paiement</th><th>Expédition</th><th>Articles</th></tr></thead>
                <tbody>
                  {items.map((o) => (
                    <tr key={o.id} className="clickable" onClick={() => navigate(`/admin/orders/${o.id}`)}>
                      <td><Link to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()}><strong>#{o.number}</strong></Link></td>
                      <td className="nowrap">{dateTime(o.created_at)}</td>
                      <td>{o.customer_name || o.email}</td>
                      <td className="tabular">{money(o.total)}{o.refunded > 0 && <div className="small muted">-{money(o.refunded)} remboursé</div>}</td>
                      <td><StatusBadge map={FINANCIAL} value={o.financial_status} /></td>
                      <td>{o.status === 'cancelled' ? <Badge tone="critical">Annulée</Badge> : <StatusBadge map={FULFILLMENT} value={o.fulfillment_status} />}</td>
                      <td>{o.items_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination total={list.data.total} limit={50} offset={offset} onChange={setOffset} />
          </>
        )}
      </Card>
    </Page>
  );
}
