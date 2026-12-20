import { Link, useParams, useSearchParams } from 'react-router-dom';
import { storeApi } from '../lib/api.js';
import { Loading, Icon } from '../ui/index.jsx';
import { money, dateTime } from '../lib/format.js';
import { useAsync } from '../ui/index.jsx';

export default function OrderConfirmation() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { data: o, loading, error } = useAsync(() => storeApi.get(`/orders/${id}?token=${token}`), [id, token]);
  if (loading) return <Loading />;
  if (error) return <div className="empty"><h3>Commande introuvable</h3><Link to="/" className="store-btn">Retour à la boutique</Link></div>;
  const addr = o.shipping_address || {};
  return (
    <div className="confirmation">
      <div className="confirmation-icon"><Icon name="check" size={28} /></div>
      <h1>Merci pour votre commande !</h1>
      <p style={{ color: '#666', marginBottom: 20 }}>Commande <strong>#{o.number}</strong> passée le {dateTime(o.created_at)}. Un e-mail de confirmation vient d'être envoyé à {o.email}.</p>
      <div style={{ textAlign: 'left', borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: 24, marginTop: 24 }}>
        {o.items.map((it) => (
          <div key={it.id} className="cart-line">
            {it.image ? <img src={it.image} alt="" /> : <div style={{ width: 72, height: 72, borderRadius: 6, background: 'rgba(0,0,0,0.05)' }} />}
            <div className="cart-line-info">
              <div className="cart-line-title">{it.title}</div>
              {it.variant_title && <div className="cart-line-variant">{it.variant_title}</div>}
              <div className="small" style={{ color: '#666' }}>Qté : {it.quantity}</div>
            </div>
            <strong>{money(it.price * it.quantity)}</strong>
          </div>
        ))}
        <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 6 }}>Livraison</h3>
            <div style={{ color: '#666', fontSize: 14 }}>{addr.name}<br />{addr.address}<br />{addr.zip} {addr.city}<br />{addr.country}</div>
          </div>
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 6 }}>Récapitulatif</h3>
            <div style={{ fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Sous-total</span><span>{money(o.subtotal)}</span></div>
              {o.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--s-accent)' }}><span>Réduction</span><span>-{money(o.discount)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Livraison</span><span>{o.shipping === 0 ? 'Offerte' : money(o.shipping)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, marginTop: 6, fontSize: 16 }}><span>Total</span><span>{money(o.total)}</span></div>
            </div>
          </div>
        </div>
      </div>
      <Link to="/products" className="store-btn" style={{ marginTop: 32 }}>Continuer vos achats</Link>
    </div>
  );
}
