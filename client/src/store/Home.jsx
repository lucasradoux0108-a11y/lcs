import { Link } from 'react-router-dom';
import { storeApi, qs } from '../lib/api.js';
import { Loading, useAsync } from '../ui/index.jsx';
import { useStore } from './StoreApp.jsx';
import { ProductCard } from './Catalog.jsx';

export default function Home() {
  const { settings } = useStore();
  const theme = settings.theme;
  const collections = useAsync(() => storeApi.get('/collections'), []);
  const featured = useAsync(() => storeApi.get(`/products${qs({ collection: theme.featured_collection, limit: 8, sort: 'newest' })}`), [theme.featured_collection]);

  return (
    <>
      <section className={`hero ${theme.hero_image ? 'with-image' : ''}`} style={theme.hero_image ? { backgroundImage: `url(${theme.hero_image})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
        <h1>{theme.hero_title}</h1>
        <p>{theme.hero_subtitle}</p>
        <div style={{ marginTop: 20 }}>
          <Link to="/products" className="store-btn inverse large">{theme.hero_cta}</Link>
        </div>
      </section>

      {collections.data?.length > 0 && (
        <>
          <h2 className="section-title">Collections</h2>
          <div className="collections-row">
            {collections.data.map((c) => (
              <Link key={c.id} to={`/collections/${c.handle}`} className={`collection-card ${c.image ? 'has-image' : ''}`}>
                {c.image && <img src={c.image} alt="" />}
                <span>{c.title}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <h2 className="section-title">{theme.featured_collection ? collections.data?.find((c) => c.handle === theme.featured_collection)?.title || 'Mis en avant' : 'Nos produits'}<Link to="/products">Tout voir →</Link></h2>
      {featured.loading ? <Loading /> : (
        <div className="products-grid">{(featured.data?.items || []).map((p) => <ProductCard key={p.id} product={p} />)}</div>
      )}
    </>
  );
}
