import { useEffect, useState, useCallback, createContext, useContext, useRef } from 'react';
import { Routes, Route, Link, NavLink, useLocation, Navigate } from 'react-router-dom';
import { storeApi, getToken, setToken, ApiError } from '../lib/api.js';
import { Icon, Loading, useAsync } from '../ui/index.jsx';
import { money } from '../lib/format.js';
import '../ui/base.css';
import './store.css';
import Home from './Home.jsx';
import Catalog from './Catalog.jsx';
import ProductPage from './ProductPage.jsx';
import Checkout from './Checkout.jsx';
import OrderConfirmation from './OrderConfirmation.jsx';
import Account from './Account.jsx';
import AuthPage from './AuthPage.jsx';

const FONTS = { system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', serif: '"Playfair Display", Georgia, serif', mono: 'Menlo, monospace', rounded: '"SF Pro Rounded", "Nunito", -apple-system, sans-serif' };

const sessionId = () => { let s = localStorage.getItem('sid'); if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('sid', s); } return s; };
export const track = (type, product_id) => storeApi.post('/events', { type, session_id: sessionId(), product_id }).catch(() => {});

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export default function StoreApp() {
  const settings = useAsync(() => storeApi.get('/settings'), []);
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('cart') || '[]'));
  const [promo, setPromo] = useState(() => localStorage.getItem('promo') || '');
  const [cartOpen, setCartOpen] = useState(false);
  const [customer, setCustomer] = useState(() => (getToken('customer') ? {} : null));
  const [priced, setPriced] = useState(null);
  const pricing = useRef();

  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  useEffect(() => { promo ? localStorage.setItem('promo', promo) : localStorage.removeItem('promo'); }, [promo]);

  const refreshCart = useCallback(async () => {
    const payload = { lines: cart.map(({ variant_id, quantity }) => ({ variant_id, quantity })), discount_code: promo };
    clearTimeout(pricing.current);
    if (!cart.length) return setPriced({ lines: [], subtotal: 0, discount: 0, shipping: 0, total: 0, discount_code: null, discount_error: null });
    pricing.current = setTimeout(async () => {
      try {
        const r = await storeApi.post('/cart', payload);
        setPriced(r);
        // Server reconciles stock/prices → trust it over our local cart lines.
        setCart(r.lines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })));
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          // Over-stock: drop the oldest line and retry.
          setCart((c) => c.slice(0, -1));
        }
      }
    }, 150);
  }, [cart, promo]);
  useEffect(() => { refreshCart(); }, [refreshCart]);

  useEffect(() => {
    if (!settings.data) return;
    const t = settings.data.theme;
    const root = document.documentElement.style;
    root.setProperty('--s-primary', t.primary);
    root.setProperty('--s-accent', t.accent);
    root.setProperty('--s-bg', t.background);
    root.setProperty('--s-text', t.text);
    root.setProperty('--s-radius', `${t.radius}px`);
    root.setProperty('--s-font', FONTS[t.font] || FONTS.system);
    document.title = settings.data.store_name;
  }, [settings.data]);

  useEffect(() => { if (!getToken('customer')) return setCustomer(null); storeApi.get('/account').then(setCustomer, () => { setToken('customer', null); setCustomer(null); }); }, []);

  if (settings.loading) return <Loading />;

  const addToCart = (variant_id, quantity = 1) => {
    setCart((c) => { const i = c.findIndex((x) => x.variant_id === variant_id); return i >= 0 ? c.map((x, j) => j === i ? { ...x, quantity: x.quantity + quantity } : x) : [...c, { variant_id, quantity }]; });
    track('add_to_cart', null);
    setCartOpen(true);
  };
  const updateQty = (variant_id, quantity) => setCart((c) => quantity <= 0 ? c.filter((x) => x.variant_id !== variant_id) : c.map((x) => (x.variant_id === variant_id ? { ...x, quantity } : x)));
  const clearCart = () => { setCart([]); setPromo(''); };
  const cartCount = cart.reduce((s, l) => s + l.quantity, 0);

  return (
    <Ctx.Provider value={{ settings: settings.data, cart, priced, promo, setPromo, addToCart, updateQty, clearCart, cartOpen, setCartOpen, customer, setCustomer }}>
      <div className="store">
        {settings.data.theme.announcement && <div className="announce-bar">{settings.data.theme.announcement}</div>}
        <Header storeName={settings.data.store_name} cartCount={cartCount} customer={customer} />
        <main className="store-main">
          <Routes>
            <Route index element={<Home />} />
            <Route path="products" element={<Catalog />} />
            <Route path="collections/:handle" element={<Catalog />} />
            <Route path="products/:handle" element={<ProductPage />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders/:id" element={<OrderConfirmation />} />
            <Route path="account" element={<Account />} />
            <Route path="account/login" element={<AuthPage mode="login" />} />
            <Route path="account/register" element={<AuthPage mode="register" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
        <CartDrawer />
        <footer className="store-footer">
          © {new Date().getFullYear()} {settings.data.store_name} · <a href="mailto:{settings.data.contact_email}">{settings.data.contact_email}</a> · <Link to="/admin">Espace administration</Link>
        </footer>
      </div>
    </Ctx.Provider>
  );
}

function Header({ storeName, cartCount, customer }) {
  const loc = useLocation();
  const { setCartOpen } = useStore();
  useEffect(() => { track('page_view'); }, [loc.pathname]);
  return (
    <header className="store-header">
      <div className="store-header-inner">
        <Link to="/" className="store-logo">{storeName}</Link>
        <nav className="store-nav">
          <NavLink to="/" end>Accueil</NavLink>
          <NavLink to="/products">Boutique</NavLink>
        </nav>
        <div className="store-actions">
          <Link to={customer ? '/account' : '/account/login'} className="icon-link" aria-label="Compte"><Icon name="user" /></Link>
          <button className="icon-link" onClick={() => setCartOpen(true)} aria-label={`Panier (${cartCount})`}>
            <Icon name="cart" />
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}

function CartDrawer() {
  const { cartOpen, setCartOpen, priced, updateQty, promo, setPromo } = useStore();
  const [code, setCode] = useState(promo);
  useEffect(() => setCode(promo), [promo]);
  if (!cartOpen) return null;
  return (
    <>
      <div className="drawer-backdrop" onClick={() => setCartOpen(false)} />
      <aside className="drawer" aria-label="Panier">
        <header className="drawer-header">
          <h2>Votre panier</h2>
          <button className="icon-link" onClick={() => setCartOpen(false)} aria-label="Fermer"><Icon name="x" /></button>
        </header>
        <div className="drawer-body">
          {!priced || !priced.lines.length ? <div className="cart-empty"><Icon name="cart" size={40} /><p>Votre panier est vide.</p><Link to="/products" className="store-btn" onClick={() => setCartOpen(false)}>Continuer vos achats</Link></div> : (
            <>
              {priced.lines.map((l) => (
                <div key={l.variant_id} className="cart-line">
                  {l.image ? <img src={l.image} alt="" /> : <div className="thumb" />}
                  <div className="cart-line-info">
                    <div className="cart-line-title">{l.title}</div>
                    {l.variant_title && <div className="cart-line-variant">{l.variant_title}</div>}
                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
                      <div className="qty">
                        <button onClick={() => updateQty(l.variant_id, l.quantity - 1)} aria-label="Moins">−</button>
                        <input value={l.quantity} onChange={(e) => updateQty(l.variant_id, Math.max(0, Number(e.target.value) || 0))} aria-label="Quantité" />
                        <button onClick={() => updateQty(l.variant_id, l.quantity + 1)} aria-label="Plus" disabled={l.quantity >= l.available}>+</button>
                      </div>
                      <strong>{money(l.price * l.quantity)}</strong>
                    </div>
                  </div>
                </div>
              ))}
              <div style={{ marginTop: 20 }}>
                <label style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>Code promo</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SOLDES" style={{ flex: 1, padding: '8px 12px', border: '1px solid rgba(0,0,0,0.2)', borderRadius: 'var(--s-radius)' }} />
                  <button className="store-btn outline" onClick={() => setPromo(code)}>Appliquer</button>
                </div>
                {priced?.discount_error && <div className="error" style={{ color: '#d72c0d', fontSize: 12, marginTop: 6 }}>{priced.discount_error}</div>}
                {priced?.discount_code && <div style={{ fontSize: 12, color: 'var(--s-accent)', marginTop: 6 }}>✓ {priced.discount_code} appliqué</div>}
              </div>
            </>
          )}
        </div>
        {priced && priced.lines.length > 0 && (
          <footer className="drawer-footer">
            <div className="line"><span>Sous-total</span><span>{money(priced.subtotal)}</span></div>
            {priced.discount > 0 && <div className="line" style={{ color: 'var(--s-accent)' }}><span>Réduction</span><span>-{money(priced.discount)}</span></div>}
            <div className="line"><span>Livraison</span><span>{priced.shipping === 0 ? 'Offerte' : money(priced.shipping)}</span></div>
            <div className="line total" style={{ borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: 10, marginTop: 10, display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 600 }}>
              <span>Total</span><span>{money(priced.total)}</span>
            </div>
            <Link to="/checkout" className="store-btn full large" style={{ marginTop: 14 }} onClick={() => setCartOpen(false)}>Passer au paiement</Link>
          </footer>
        )}
      </aside>
    </>
  );
}
