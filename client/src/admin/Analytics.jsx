import { useState } from 'react';
import { adminApi } from '../lib/api.js';
import { Page, Card, Select, Loading, ErrorBanner, useAsync, EmptyState } from '../ui/index.jsx';
import { money, date } from '../lib/format.js';

const PERIODS = [['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '90 derniers jours'], ['365', '12 derniers mois']];

export default function Analytics() {
  const [days, setDays] = useState('30');
  const { data, loading, error, reload } = useAsync(() => adminApi.get(`/reports?days=${days}`), [days]);

  return (
    <Page title="Statistiques" subtitle="Comprenez votre activité et vos conversions"
      actions={<Select value={days} onChange={(e) => setDays(e.target.value)} options={PERIODS} aria-label="Période" />}>
      {loading ? <Loading /> : error ? <ErrorBanner error={error} onRetry={reload} /> : (
        <>
          <div className="tile-grid">
            <div className="tile"><div className="tile-label">Chiffre d'affaires net</div><div className="tile-value">{money(data.revenue)}</div></div>
            <div className="tile"><div className="tile-label">Commandes</div><div className="tile-value">{data.orders}</div></div>
            <div className="tile"><div className="tile-label">Panier moyen</div><div className="tile-value">{money(data.aov)}</div></div>
            <div className="tile"><div className="tile-label">Sessions</div><div className="tile-value">{data.sessions}</div></div>
            <div className="tile"><div className="tile-label">Taux de conversion</div><div className="tile-value">{data.conversion_rate.toFixed(1)}%</div></div>
            <div className="tile"><div className="tile-label">Nouveaux clients</div><div className="tile-value">{data.new_customers}</div></div>
            <div className="tile"><div className="tile-label">Remboursements</div><div className="tile-value">{money(data.refunds)}</div></div>
            <div className="tile"><div className="tile-label">Vues produit</div><div className="tile-value">{data.funnel.product_views}</div></div>
          </div>

          <Card title="Chiffre d'affaires par jour" flush>
            <div className="chart"><BarsChart series={data.series} /></div>
          </Card>

          <div className="col-2" style={{ marginTop: 16 }}>
            <Card title="Meilleures ventes" flush>
              {data.top_products.length === 0 ? <EmptyState icon="products" title="Aucune vente sur la période" /> : (
                <table className="table">
                  <thead><tr><th>Produit</th><th>Unités</th><th className="th-right">Chiffre d'affaires</th></tr></thead>
                  <tbody>{data.top_products.map((p) => <tr key={p.product_id}><td>{p.title}</td><td>{p.units}</td><td className="right tabular">{money(p.revenue)}</td></tr>)}</tbody>
                </table>
              )}
            </Card>
            <Card title="Codes promo utilisés" flush>
              {data.discount_usage.length === 0 ? <EmptyState icon="discount" title="Aucune promo utilisée" /> : (
                <table className="table">
                  <thead><tr><th>Code</th><th>Commandes</th><th className="th-right">Remise accordée</th></tr></thead>
                  <tbody>{data.discount_usage.map((d) => <tr key={d.code}><td><strong>{d.code}</strong></td><td>{d.orders}</td><td className="right tabular">{money(d.amount)}</td></tr>)}</tbody>
                </table>
              )}
            </Card>
          </div>
        </>
      )}
    </Page>
  );
}

function BarsChart({ series }) {
  const max = Math.max(1, ...series.map((s) => s.revenue));
  const w = 800, h = 180, pad = 30;
  const bw = (w - 2 * pad) / series.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: 200 }}>
      {series.map((s, i) => {
        const x = pad + i * bw + 2;
        const bh = (s.revenue / max) * (h - 2 * pad);
        const y = h - pad - bh;
        return <g key={i}><rect x={x} y={y} width={bw - 4} height={Math.max(bh, 1)} fill="var(--c-primary)" rx="2"><title>{date(s.day)} — {money(s.revenue)} — {s.orders} cmd</title></rect></g>;
      })}
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} stroke="var(--c-border)" />
    </svg>
  );
}
