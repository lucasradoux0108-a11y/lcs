import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { adminApi, qs } from '../lib/api.js';
import { Page, Card, Button, TextField, Select, Icon, Loading, EmptyState, StatusBadge, Pagination, useAsync, useDebounced, useToast, ConfirmModal } from '../ui/index.jsx';
import { money, PRODUCT_STATUS } from '../lib/format.js';

const TABS = [['all', 'Tous'], ['active', 'Actifs'], ['draft', 'Brouillons'], ['archived', 'Archivés']];
const SORTS = [['newest', 'Récents'], ['oldest', 'Anciens'], ['title', 'Titre'], ['price_asc', 'Prix ↑'], ['price_desc', 'Prix ↓'], ['inventory', 'Stock ↑']];

export default function Products() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'all';
  const [q, setQ] = useState(params.get('q') || '');
  const dq = useDebounced(q, 250);
  const [sort, setSort] = useState('newest');
  const [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState([]);
  const toast = useToast();
  const navigate = useNavigate();

  const query = { q: dq, status: tab === 'all' ? '' : tab, sort, limit: 25, offset };
  const list = useAsync(() => adminApi.get(`/products${qs(query)}`), [dq, tab, sort, offset]);
  const [confirm, setConfirm] = useState(null);

  const switchTab = (k) => { setParams({ tab: k, q }); setSelection([]); setOffset(0); };
  const bulk = async (action) => {
    await adminApi.post('/products/bulk', { ids: selection, action });
    toast(`${selection.length} produit${selection.length > 1 ? 's' : ''} mis à jour`, 'success');
    setSelection([]);
    list.reload();
  };

  const items = list.data?.items || [];
  const allSelected = items.length > 0 && items.every((p) => selection.includes(p.id));

  return (
    <Page title="Produits" actions={<Button variant="primary" icon="plus" onClick={() => navigate('/admin/products/new')}>Ajouter un produit</Button>}>
      <Card flush>
        <div style={{ padding: '4px 16px 0' }}>
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => switchTab(k)}>{label}</button>)}
          </div>
        </div>
        <div className="filter-bar">
          <TextField placeholder="Rechercher par nom, SKU, étiquette…" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} prefix={<Icon name="search" size={14} />} />
          <Select value={sort} onChange={(e) => setSort(e.target.value)} options={SORTS} aria-label="Tri" />
        </div>
        {selection.length > 0 && (
          <div className="bulk-bar">
            <strong>{selection.length}</strong> sélectionné{selection.length > 1 ? 's' : ''}
            <div className="spacer" />
            <Button size="slim" onClick={() => bulk('active')}>Activer</Button>
            <Button size="slim" onClick={() => bulk('draft')}>Brouillon</Button>
            <Button size="slim" onClick={() => bulk('archived')}>Archiver</Button>
            <Button size="slim" variant="critical" onClick={() => setConfirm({ ids: [...selection] })}>Supprimer</Button>
          </div>
        )}
        {list.loading ? <Loading /> : items.length === 0 ? (
          <EmptyState icon="products" title={q ? 'Aucun produit trouvé' : 'Ajoutez votre premier produit'} action={!q && <Button variant="primary" icon="plus" onClick={() => navigate('/admin/products/new')}>Ajouter un produit</Button>}>
            {q ? 'Essayez un autre mot-clé.' : 'Mettez en ligne des articles pour commencer à vendre.'}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead><tr>
                  <th style={{ width: 32 }}><input type="checkbox" checked={allSelected} onChange={(e) => setSelection(e.target.checked ? items.map((p) => p.id) : [])} aria-label="Tout sélectionner" /></th>
                  <th style={{ width: 56 }} />
                  <th>Produit</th><th>Statut</th><th>Stock</th><th>Type</th><th className="th-right">Prix</th>
                </tr></thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.id} className="clickable" onClick={(e) => { if (e.target.tagName !== 'INPUT') navigate(`/admin/products/${p.id}`); }}>
                      <td><input type="checkbox" checked={selection.includes(p.id)} onChange={(e) => setSelection((s) => e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id))} aria-label={`Sélectionner ${p.title}`} /></td>
                      <td>{p.image ? <img src={p.image} className="thumb" alt="" /> : <div className="thumb" />}</td>
                      <td><Link to={`/admin/products/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.title}</Link>{p.variants.length > 1 && <div className="small muted">{p.variants.length} variantes</div>}</td>
                      <td><StatusBadge map={PRODUCT_STATUS} value={p.status} /></td>
                      <td className="tabular"><span className={p.inventory === 0 ? 'strong' : ''} style={p.inventory === 0 ? { color: 'var(--c-critical)' } : {}}>{p.inventory}</span> en stock</td>
                      <td>{p.product_type || <span className="muted">—</span>}</td>
                      <td className="right tabular">{p.price_min === p.price_max ? money(p.price_min) : `${money(p.price_min)}–${money(p.price_max)}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination total={list.data.total} limit={25} offset={offset} onChange={setOffset} />
          </>
        )}
      </Card>
      <ConfirmModal open={!!confirm} title={`Supprimer ${confirm?.ids.length} produit${confirm?.ids.length > 1 ? 's' : ''} ?`} message="Cette action est définitive." confirmLabel="Supprimer" destructive onClose={() => setConfirm(null)} onConfirm={async () => { await bulk('delete'); }} />
    </Page>
  );
}
