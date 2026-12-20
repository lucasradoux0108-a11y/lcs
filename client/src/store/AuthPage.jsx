import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { storeApi, setToken } from '../lib/api.js';
import { useStore } from './StoreApp.jsx';

export default function AuthPage({ mode }) {
  const navigate = useNavigate();
  const { setCustomer } = useStore();
  const [form, setForm] = useState({ email: '', password: '', first_name: '', last_name: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setErr(null); setBusy(true);
    try {
      const r = await storeApi.post(isRegister ? '/account/register' : '/account/login', form);
      setToken('customer', r.token);
      setCustomer(r.customer);
      navigate('/account');
    } catch (e) { setErr(e); }
    finally { setBusy(false); }
  };
  const fe = err?.fields || {};
  return (
    <div className="auth">
      <h1>{isRegister ? 'Créer un compte' : 'Se connecter'}</h1>
      {err && !err.fields && <div className="checkout-error">{err.message}</div>}
      <form onSubmit={submit}>
        {isRegister && (
          <div className="field-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Prénom</label><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
            <div className="field"><label>Nom</label><input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
          </div>
        )}
        <div className="field"><label>E-mail</label><input type="email" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />{fe.email && <div className="error">{fe.email}</div>}</div>
        <div className="field"><label>Mot de passe</label><input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />{fe.password && <div className="error">{fe.password}</div>}{isRegister && <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>8 caractères minimum</div>}</div>
        <button type="submit" className="store-btn full large" style={{ marginTop: 16 }} disabled={busy}>{busy ? '…' : isRegister ? 'Créer mon compte' : 'Se connecter'}</button>
      </form>
      <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: '#666' }}>
        {isRegister ? <>Déjà un compte ? <Link to="/account/login">Se connecter</Link></> : <>Pas encore de compte ? <Link to="/account/register">En créer un</Link></>}
      </p>
    </div>
  );
}
