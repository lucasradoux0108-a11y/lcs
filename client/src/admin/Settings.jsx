import { useEffect, useState } from 'react';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, TextField, Loading, useAsync, useToast } from '../ui/index.jsx';
import { toCents, fromCents } from '../lib/format.js';

export default function Settings({ onSaved }) {
  const { data, loading, reload } = useAsync(() => adminApi.get('/settings'), []);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  useEffect(() => { if (data) setForm({ store_name: data.store_name, contact_email: data.contact_email, shipping_rate: fromCents(data.shipping_rate), free_shipping_threshold: fromCents(data.free_shipping_threshold) }); }, [data]);

  if (loading || !form) return <Page title="Paramètres"><Loading /></Page>;
  const save = async () => {
    setSaving(true);
    try {
      await adminApi.put('/settings', {
        store_name: form.store_name, contact_email: form.contact_email,
        shipping_rate: toCents(form.shipping_rate || 0), free_shipping_threshold: toCents(form.free_shipping_threshold || 0),
      });
      toast('Paramètres enregistrés', 'success');
      reload(); onSaved?.();
    } catch (e) { toast(e.message, 'critical'); }
    finally { setSaving(false); }
  };

  return (
    <Page title="Paramètres" narrow actions={<Button variant="primary" onClick={save} loading={saving}>Enregistrer</Button>}>
      <Card title="Informations de la boutique">
        <div className="stack">
          <TextField label="Nom de la boutique" value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} />
          <TextField label="E-mail de contact" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        </div>
      </Card>
      <Card title="Livraison">
        <div className="stack">
          <TextField label="Frais de livraison standard" prefix="€" value={form.shipping_rate} onChange={(e) => setForm({ ...form, shipping_rate: e.target.value })} />
          <TextField label="Livraison offerte dès" prefix="€" value={form.free_shipping_threshold} onChange={(e) => setForm({ ...form, free_shipping_threshold: e.target.value })} help="0 pour désactiver la livraison offerte" />
        </div>
      </Card>
    </Page>
  );
}
