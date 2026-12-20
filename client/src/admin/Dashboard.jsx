import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../lib/api.js';
import { Page, Card, Loading, ErrorBanner, useAsync, Select, StatusBadge, Badge, Icon, EmptyState, Button } from '../ui/index.jsx';
import { money, date, dateTime, FINANCIAL, FULFILLMENT } from '../lib/format.js';

const PERIODS = [['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '90 derniers jours'], ['365', '12 derniers mois']];

export default function Dashboard() {
  const [days, setDays] = useState('30');
  const { data, error, loading, reload } = useAsync(() => adminApi.get(`/dashboard?days=${days}`), [days]);
  if (loading) return <Page title="Accueil"><Loading /></Page>;
  if (error) return <Page title="Accueil"><ErrorBanner error={error} onRetry={reload} /></Page>;

  return (
    <Page title="Accueil" subtitle={`Aperçu des ${days} derniers jours`} actions={<Select value={days} onChange={(e) => setDays(e.target.value)} options={PERIODS} aria-label="Période" />}>
      {(data.to_fulfill > 0 || data.pending_payment > 0) && (
        <div className="banner banner-info" style={{ marginBottom: 20 }}>
          <Icon name="truck" />
          <div className="spacer">
            {data.to_fulfill > 0 && <div><strong>{data.to_fulfill}</strong> commande{data.to_fulfill > 1 ? 's' : ''} à expédier</div>}
            {data.pending_payment > 0 && <div><strong>{data.pending_payment}</strong> paiement{data.pending_payment > 1 ? 's' : ''} en attente</div>}
          </div>
          <Link to="/admin/orders"><Button size="slim">Voir les commandes</Button></Link>
        </div>
      )}

      <div className="tile-grid">
        <Tile label="Chiffre d'affaires" value={money(data.revenue)} change={data.revenue_change} />
        <Tile label="Commandes" value={data.orders} change={data.orders_change} />
        <Tile label="Panier moyen" value={money(data.aov)} />
        <Tile label="Taux de conversion" value={`${data.conversion_rate.toFixed(1)}%`} />
      </div>

      <div className="col-2">
        <SalesChart series={data.series} />
        <Card title="Entonnoir de conversion"><Funnel funnel={data.funnel} /></Card>
      </div>

      <div className="col-2" style={{ marginTop: 16 }}>
        <Card title="Commandes récentes" actions={<Link to="/admin/orders"><Button size="slim">Toutes</Button></Link>} flush>
          {data.recent_orders.length === 0 ? (
            <EmptyState icon="orders" title="Aucune commande récente"><Link to="/admin/orders/new">Créer une commande</Link></EmptyState>
          ) : (
            <table className="table">
              <thead><tr><th>Commande</th><th>Client</th><th>Statut</th><th className="th-right">Total</th></tr></thead>
              <tbody>
                {data.recent_orders.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => (window.location.href = `/admin/orders/${o.id}`)}>
                    <td><Link to={`/admin/orders/${o.id}`}>#{o.number}</Link><div className="small muted">{dateTime(o.created_at)}</div></td>
                    <td>{o.customer_name || o.email}</td>
                    <td><StatusBadge map={FINANCIAL} value={o.financial_status} /> {o.status === 'cancelled' && <Badge tone="critical">Annulée</Badge>}</td>
                    <td className="right tabular">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <div className="stack">
          <Card title="Stock faible" flush>
            {data.low_stock.length === 0 ? (
              <EmptyState icon="products" title="Tout est en stock">Les produits actifs ont encore de la marge.</EmptyState>
            ) : (
              <ul className="stack" style={{ listStyle: 'none', padding: '8px 0', margin: 0 }}>
                {data.low_stock.map((v) => (
                  <li key={v.id} style={{ padding: '6px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to={`/admin/products/${v.product_id}`}>{v.title}{v.variant_title !== 'Default' && <span className="muted"> · {v.variant_title}</span>}</Link>
                    <Badge tone={v.inventory === 0 ? 'critical' : 'attention'}>{v.inventory} en stock</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Activité récente" flush>
            <div className="timeline" style={{ padding: 20 }}>
              {data.activity.length === 0 ? <div className="muted small">Pas d'activité pour l'instant.</div> : data.activity.map((a, i) => (
                <div key={i} className="timeline-item">
                  <Link to={`/admin/orders/${a.order_id}`}>#{a.number}</Link> · {a.message}
                  <div className="meta">{dateTime(a.created_at)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}

function Tile({ label, value, change }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {change !== null && change !== undefined && Number.isFinite(change) && (
        <div className={`tile-change ${change > 0 ? 'up' : change < 0 ? 'down' : ''}`}>
          {change !== 0 && <Icon name={change > 0 ? 'arrowUp' : 'arrowDown'} size={12} />}
          {change === 0 ? 'Aucune variation' : `${Math.abs(change)}% vs période précédente`}
        </div>
      )}
    </div>
  );
}

function SalesChart({ series }) {
  const [hover, setHover] = useState(null);
  const { points, max, path, area } = useMemo(() => {
    const max = Math.max(1, ...series.map((s) => s.revenue));
    const w = 600, h = 180, pad = 20;
    const points = series.map((s, i) => ({ ...s, x: pad + (i * (w - 2 * pad)) / Math.max(1, series.length - 1), y: h - pad - (s.revenue / max) * (h - 2 * pad) }));
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const area = `${path} L ${points.at(-1)?.x || 0} ${h - pad} L ${points[0]?.x || 0} ${h - pad} Z`;
    return { points, max, path, area };
  }, [series]);
  return (
    <Card title="Ventes" flush>
      <div className="chart">
        <svg viewBox="0 0 600 180" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
          <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--c-primary)" stopOpacity=".2" /><stop offset="100%" stopColor="var(--c-primary)" stopOpacity="0" /></linearGradient></defs>
          <path d={area} fill="url(#g1)" />
          <path d={path} fill="none" stroke="var(--c-primary)" strokeWidth="2" />
          {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="8" fill="transparent" onMouseEnter={() => setHover(i)} />)}
          {hover !== null && <circle cx={points[hover].x} cy={points[hover].y} r="3.5" fill="var(--c-primary)" stroke="#fff" strokeWidth="1.5" />}
        </svg>
        {hover !== null && (
          <div className="chart-tt" style={{ left: `${(points[hover].x / 600) * 100}%`, top: `${(points[hover].y / 180) * 220 - 40}px` }}>
            {date(points[hover].day)} · {money(points[hover].revenue)} · {points[hover].orders} cmd
          </div>
        )}
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, color: 'var(--c-text-muted)', fontSize: 12 }}>
          <span>{date(series[0]?.day)}</span><span>Max {money(max)}</span><span>{date(series.at(-1)?.day)}</span>
        </div>
      </div>
    </Card>
  );
}

function Funnel({ funnel }) {
  const steps = [['Sessions', funnel.sessions], ['Vues produit', funnel.product_views], ['Ajout au panier', funnel.added_to_cart], ['Checkout', funnel.reached_checkout], ['Achats', funnel.purchased]];
  const max = Math.max(1, ...steps.map((s) => s[1]));
  return (
    <div className="funnel">
      {steps.map(([label, val]) => (
        <div key={label} className="funnel-step">
          <div className="funnel-step-label">{label}</div>
          <div className="funnel-step-bar"><div className="funnel-step-bar-fill" style={{ width: `${(val / max) * 100}%` }} /></div>
          <div className="funnel-step-value tabular">{val}</div>
        </div>
      ))}
    </div>
  );
}
