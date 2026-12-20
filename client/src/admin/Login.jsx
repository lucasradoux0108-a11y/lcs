import { useState } from 'react';
import { adminApi, setToken } from '../lib/api.js';
import { Button, TextField, Icon } from '../ui/index.jsx';
import '../ui/base.css';
import './admin.css';

export default function Login({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await adminApi.post('/login', form);
      setToken('admin', r.token);
      onLogin();
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="login-logo"><Icon name="store" size={22} /></div>
        <h1>Connexion à l'administration</h1>
        <p className="muted">Gérez votre boutique, vos produits et vos commandes.</p>
        {err && <div className="banner banner-critical" role="alert"><Icon name="alert" />{err.message}</div>}
        <TextField label="E-mail" type="email" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={err?.fields?.email} required />
        <TextField label="Mot de passe" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={err?.fields?.password} required />
        <Button variant="primary" type="submit" loading={busy} className="btn-full">Se connecter</Button>
        <p className="muted small">Démo : admin@example.com / admin123</p>
      </form>
    </div>
  );
}
