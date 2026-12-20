import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, useNavigate, Navigate, useLocation } from 'react-router-dom';
import { adminApi, getToken, setToken } from '../lib/api.js';
import { Icon, useAsync } from '../ui/index.jsx';
import '../ui/base.css';
import './admin.css';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Products from './Products.jsx';
import ProductEdit from './ProductEdit.jsx';
import Collections from './Collections.jsx';
import Orders from './Orders.jsx';
import OrderDetail from './OrderDetail.jsx';
import OrderCreate from './OrderCreate.jsx';
import Customers from './Customers.jsx';
import CustomerDetail from './CustomerDetail.jsx';
import Discounts from './Discounts.jsx';
import Analytics from './Analytics.jsx';
import Themes from './Themes.jsx';
import Settings from './Settings.jsx';
import GlobalSearch from './GlobalSearch.jsx';

const NAV = [
  ['/admin', 'home', 'Accueil', true],
  ['/admin/orders', 'orders', 'Commandes'],
  ['/admin/products', 'products', 'Produits'],
  ['/admin/collections', 'collections', 'Collections', false, true],
  ['/admin/customers', 'customers', 'Clients'],
  ['/admin/analytics', 'analytics', 'Statistiques'],
  ['/admin/discounts', 'discount', 'Réductions'],
];

export default function AdminApp() {
  const [authed, setAuthed] = useState(!!getToken('admin'));
  useEffect(() => {
    const out = () => setAuthed(false);
    window.addEventListener('admin-logout', out);
    return () => window.removeEventListener('admin-logout', out);
  }, []);
  useEffect(() => { document.title = 'Admin · Shopify Replica'; }, []);
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;
  return <Shell onLogout={() => { setToken('admin', null); setAuthed(false); }} />;
}

function Shell({ onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const settings = useAsync(() => adminApi.get('/settings'), []);
  const me = useAsync(() => adminApi.get('/me'), []);
  useEffect(() => setMenuOpen(false), [loc.pathname]);
  const storeName = settings.data?.store_name || 'Ma boutique';

  return (
    <div className="admin">
      <header className="topbar">
        <button className="icon-btn menu-toggle" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen}><Icon name="menu" /></button>
        <a className="brand" href="/admin" onClick={(e) => { e.preventDefault(); navigate('/admin'); }}>
          <span className="brand-logo"><Icon name="store" size={16} /></span><span className="brand-name">Replica</span>
        </a>
        <GlobalSearch />
        <div className="topbar-right">
          <div className="store-chip" title={me.data?.email}>
            <span className="avatar">{storeName.slice(0, 2).toUpperCase()}</span>
            <span className="store-chip-name">{storeName}</span>
          </div>
          <button className="icon-btn topbar-btn" onClick={onLogout} aria-label="Se déconnecter" title="Se déconnecter"><Icon name="logout" /></button>
        </div>
      </header>
      <nav className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Navigation principale">
        <ul>
          {NAV.map(([to, icon, label, end, sub]) => (
            <li key={to}><NavLink to={to} end={end} className={`nav-item ${sub ? 'nav-sub' : ''}`}><Icon name={icon} />{label}</NavLink></li>
          ))}
        </ul>
        <div className="nav-section">Canaux de vente</div>
        <ul>
          <li><NavLink to="/admin/themes" className="nav-item"><Icon name="theme" />Boutique en ligne</NavLink></li>
          <li><a href="/" target="_blank" rel="noreferrer" className="nav-item"><Icon name="external" />Voir la boutique</a></li>
        </ul>
        <ul className="nav-bottom">
          <li><NavLink to="/admin/settings" className="nav-item"><Icon name="settings" />Paramètres</NavLink></li>
        </ul>
      </nav>
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
      <main className="main" id="main">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductEdit />} />
          <Route path="products/:id" element={<ProductEdit />} />
          <Route path="collections" element={<Collections />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/new" element={<OrderCreate />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="discounts" element={<Discounts />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="themes" element={<Themes onSaved={settings.reload} />} />
          <Route path="settings" element={<Settings onSaved={settings.reload} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
