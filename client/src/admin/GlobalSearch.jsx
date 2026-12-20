import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, qs } from '../lib/api.js';
import { Icon, TextField, useDebounced } from '../ui/index.jsx';
import { money } from '../lib/format.js';

/** Searches products, orders and customers. */
export default function GlobalSearch() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 200);
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    if (!dq) return setRes(null);
    let alive = true;
    Promise.all([adminApi.get(`/products${qs({ q: dq, limit: 5 })}`), adminApi.get(`/orders${qs({ q: dq, limit: 5 })}`), adminApi.get(`/customers${qs({ q: dq, limit: 5 })}`)])
      .then(([p, o, c]) => alive && setRes({ products: p.items, orders: o.items, customers: c.items }), () => alive && setRes(null));
    return () => { alive = false; };
  }, [dq]);

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const empty = res && !res.products.length && !res.orders.length && !res.customers.length;
  return (
    <div className="global-search" ref={ref}>
      <TextField placeholder="Rechercher produits, commandes, clients…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} prefix={<Icon name="search" size={14} />} />
      {open && dq && res && (
        <div className="search-results" onClick={() => setOpen(false)}>
          {empty && <div style={{ padding: 16 }} className="muted small">Aucun résultat pour « {dq} »</div>}
          {res.products.length > 0 && (
            <div className="search-section">
              <div className="search-section-title">Produits</div>
              {res.products.map((p) => <Link key={p.id} to={`/admin/products/${p.id}`} className="search-item">{p.image ? <img src={p.image} className="thumb" alt="" /> : <div className="thumb" />}<div className="spacer">{p.title}<div className="meta">{money(p.price_min)}</div></div></Link>)}
            </div>
          )}
          {res.orders.length > 0 && (
            <div className="search-section">
              <div className="search-section-title">Commandes</div>
              {res.orders.map((o) => <Link key={o.id} to={`/admin/orders/${o.id}`} className="search-item"><Icon name="orders" /><div className="spacer">#{o.number} · {o.customer_name || o.email}<div className="meta">{money(o.total)}</div></div></Link>)}
            </div>
          )}
          {res.customers.length > 0 && (
            <div className="search-section">
              <div className="search-section-title">Clients</div>
              {res.customers.map((c) => <Link key={c.id} to={`/admin/customers/${c.id}`} className="search-item"><div className="avatar">{(c.first_name || c.email).slice(0, 2).toUpperCase()}</div><div className="spacer">{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email}<div className="meta">{c.email}</div></div></Link>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
