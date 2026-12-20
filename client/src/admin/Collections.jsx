import { useState } from 'react';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, TextField, Modal, Loading, EmptyState, useAsync, useToast, ConfirmModal } from '../ui/index.jsx';

export default function Collections() {
  const { data, loading, reload } = useAsync(() => adminApi.get('/collections'), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  return (
    <Page title="Collections" subtitle="Regroupez vos produits pour faciliter la navigation" actions={<Button variant="primary" icon="plus" onClick={() => setEdit({})}>Créer une collection</Button>}>
      <Card flush>
        {loading ? <Loading /> : !data?.length ? (
          <EmptyState icon="collections" title="Aucune collection" action={<Button variant="primary" onClick={() => setEdit({})}>En créer une</Button>}>Regroupez les produits par thème : promotions, nouveautés, catégories…</EmptyState>
        ) : (
          <table className="table">
            <thead><tr><th>Collection</th><th>Produits</th><th /></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}><td><strong>{c.title}</strong><div className="small muted">{c.description || '—'}</div></td><td>{c.products_count}</td>
                  <td className="right"><Button size="slim" onClick={() => setEdit(c)}>Modifier</Button> <Button size="slim" variant="critical" onClick={() => setDel(c)}>Supprimer</Button></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {edit && <CollectionEdit collection={edit} onClose={() => setEdit(null)} onSaved={reload} />}
      <ConfirmModal open={!!del} title={`Supprimer « ${del?.title} » ?`} message="Les produits restent, mais ne font plus partie de cette collection." confirmLabel="Supprimer" destructive onClose={() => setDel(null)} onConfirm={async () => { await adminApi.del(`/collections/${del.id}`); reload(); }} />
    </Page>
  );
}

function CollectionEdit({ collection, onClose, onSaved }) {
  const [form, setForm] = useState({ title: collection.title || '', description: collection.description || '', image: collection.image || '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const save = async () => {
    setErr(null);
    setBusy(true);
    try {
      await (collection.id ? adminApi.put(`/collections/${collection.id}`, form) : adminApi.post('/collections', form));
      toast('Collection enregistrée', 'success');
      onSaved();
      onClose();
    } catch (e) { setErr(e); }
    finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={collection.id ? 'Modifier la collection' : 'Nouvelle collection'}
      footer={<><Button onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save} loading={busy}>Enregistrer</Button></>}>
      <div className="stack">
        <TextField label="Titre" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={err?.fields?.title} required />
        <TextField label="Description" multiline={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <TextField label="Image de couverture (URL)" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="/uploads/..." help="Facultatif" />
      </div>
    </Modal>
  );
}
