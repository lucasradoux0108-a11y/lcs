import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { storeApi, qs } from '../lib/api.js';
import { Loading, EmptyState, useAsync, useDebounced } from '../ui/index.jsx';
import { money } from '../lib/format.js';

export function ProductCard({ product }) {
  const compare = product.variants[0]?.compare_at_price;
  const soldOut = !product.available;
  return (
    <Link to={`/products/${product.handle}`} className={`product-card ${soldOut ? 'sold-out' : ''}`}>
      {compare && compare > product.price_min && <span className="product-badge">Promo</span>}
      <div className="product-image-wrap">
        {product.image ? <img src={product.image} alt={product.title} className="product-image" loading="lazy" /> : <div className="product-image" style={{ background: 'linear-gradient(135deg, var(--s-primary), var(--s-accent))' }} />}
      </div>
      <h3>{product.title}</h3>
      <div className="product-price">
        {product.price_min === product.price_max ? <strong>{money(product.price_min)}</strong> : <strong>à partir de {money(product.price_min)}</strong>}
        {compare && compare > product.price_min && <span className="compare">{money(compare)}</span>}
      </div>
    </Link>
  );
}

const SORTS = [['newest', 'Nouveautés'], ['price_asc', 'Prix croissant'], ['price_desc', 'Prix décroissant'], ['title', 'A–Z']];

export default function Catalog() {
  const { handle } = useParams();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const dq = useDebounced(q, 250);
  const sort = params.get('sort') || 'newest';
  const type = params.get('type') || '';
  const inStock = params.get('in_stock') === '1';

  const collection = useAsync(() => (handle ? storeApi.get(`/collections/${handle}`) : Promise.resolve(null)), [handle]);
  const list = useAsync(() => storeApi.get(`/products${qs({ q: dq, collection: handle, type, in_stock: inStock ? '1' : '', sort, limit: 40 })}`), [dq, handle, type, inStock, sort]);

  const setParam = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p); };
  useEffect(() => { if (q !== (params.get('q') || '')) setParam('q', q); }, [q]);

  const title = collection.data?.title || (dq ? `Résultats pour « ${dq} »` : 'Tous les produits');
  return (
    <>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, marginBottom: 6 }}>{title}</h1>
        {collection.data?.description && <p style={{ color: '#666', maxWidth: 600 }}>{collection.data.description}</p>}
      </div>
      <div className="catalog">
        <aside className="catalog-sidebar">
          <div className="filter-group">
            <h4>Rechercher</h4>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mot-clé…" style={{ width: '100%', padding: '8px 12px', border: '1px solid rgba(0,0,0,0.15)', borderRadius: 'var(--s-radius)' }} />
          </div>
          {list.data?.types?.length > 0 && (
            <div className="filter-group">
              <h4>Catégorie</h4>
              <label className="filter-check"><input type="radio" name="type" checked={!type} onChange={() => setParam('type', '')} />Toutes</label>
              {list.data.types.map((t) => <label key={t} className="filter-check"><input type="radio" name="type" checked={type === t} onChange={() => setParam('type', t)} />{t}</label>)}
            </div>
          )}
          <div className="filter-group">
            <h4>Disponibilité</h4>
            <label className="filter-check"><input type="checkbox" checked={inStock} onChange={(e) => setParam('in_stock', e.target.checked ? '1' : '')} />En stock uniquement</label>
          </div>
        </aside>
        <div className="catalog-main">
          <div className="toolbar">
            <span>{list.data?.total || 0} produit{(list.data?.total || 0) > 1 ? 's' : ''}</span>
            <select value={sort} onChange={(e) => setParam('sort', e.target.value)} aria-label="Trier">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </div>
          {list.loading ? <Loading /> : !list.data?.items.length ? (
            <EmptyState icon="search" title="Aucun produit">Essayez un autre mot-clé ou retirez un filtre.</EmptyState>
          ) : (
            <div className="products-grid">{list.data.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          )}
        </div>
      </div>
    </>
  );
}
