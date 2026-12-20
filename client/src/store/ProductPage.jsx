import { useEffect, useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { storeApi } from '../lib/api.js';
import { Loading, useAsync } from '../ui/index.jsx';
import { money } from '../lib/format.js';
import { useStore, track } from './StoreApp.jsx';
import { ProductCard } from './Catalog.jsx';

export default function ProductPage() {
  const { handle } = useParams();
  const { addToCart } = useStore();
  const { data: p, loading, error } = useAsync(() => storeApi.get(`/products/${handle}`), [handle]);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);

  useEffect(() => { if (p) { setVariantId(p.variants.find((v) => v.available)?.id || p.variants[0]?.id); setImg(0); setQty(1); track('product_view', p.id); } }, [p?.id]);

  const variant = useMemo(() => p?.variants.find((v) => v.id === variantId), [p, variantId]);
  if (loading) return <Loading />;
  if (error) return <div className="empty"><h3>Produit introuvable</h3><Link to="/products" className="store-btn outline">Retour à la boutique</Link></div>;

  return (
    <>
      <nav style={{ fontSize: 13, color: '#666', marginBottom: 20 }}>
        <Link to="/">Accueil</Link> › <Link to="/products">Boutique</Link>
        {p.collections[0] && <> › <Link to={`/collections/${p.collections[0].handle}`}>{p.collections[0].title}</Link></>}
        › {p.title}
      </nav>
      <div className="product-page">
        <div className="gallery">
          <div className="gallery-main">{p.images[img] ? <img src={p.images[img]} alt={p.title} /> : <div className="gallery-main" style={{ background: 'linear-gradient(135deg, var(--s-primary), var(--s-accent))' }} />}</div>
          {p.images.length > 1 && (
            <div className="gallery-thumbs">{p.images.map((url, i) => <button key={i} onClick={() => setImg(i)} className={i === img ? 'active' : ''} aria-label={`Image ${i + 1}`}><img src={url} alt="" /></button>)}</div>
          )}
        </div>
        <div className="product-details">
          {p.vendor && <div className="vendor">{p.vendor}</div>}
          <h1>{p.title}</h1>
          <div className="price-row">
            <strong>{money(variant?.price || p.price_min)}</strong>
            {variant?.compare_at_price && variant.compare_at_price > variant.price && <span className="compare">{money(variant.compare_at_price)}</span>}
          </div>
          {p.variants.length > 1 && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 13, marginBottom: 8, color: '#666' }}>{p.option_name}</div>
              <div className="variant-options">
                {p.variants.map((v) => <button key={v.id} className={`variant-option ${v.id === variantId ? 'active' : ''}`} disabled={!v.available} onClick={() => setVariantId(v.id)}>{v.title}</button>)}
              </div>
            </div>
          )}
          <div className="qty-row">
            <div className="qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuer">−</button>
              <input value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} aria-label="Quantité" />
              <button onClick={() => setQty((q) => q + 1)} aria-label="Augmenter">+</button>
            </div>
            <button className="store-btn large" disabled={!variant?.available} onClick={() => addToCart(variantId, qty)}>
              {variant?.available ? 'Ajouter au panier' : 'Épuisé'}
            </button>
          </div>
          {variant?.available && variant.stock <= 5 && <p style={{ color: 'var(--s-accent)', fontSize: 13 }}>⚡ Plus que {variant.stock} en stock</p>}
          {p.description && <div className="description">{p.description}</div>}
        </div>
      </div>

      {p.related?.length > 0 && (
        <>
          <h2 className="section-title">Vous aimerez aussi</h2>
          <div className="products-grid">{p.related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </>
      )}
    </>
  );
}
