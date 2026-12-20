import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { adminApi, ApiError } from '../lib/api.js';
import { Page, Card, Button, TextField, Select, Icon, Loading, ErrorBanner, useAsync, useToast, Checkbox, ConfirmModal } from '../ui/index.jsx';
import { toCents, fromCents, money } from '../lib/format.js';

const empty = { title: '', description: '', status: 'draft', vendor: '', product_type: '', tags: [], option_name: 'Titre', images: [], variants: [{ title: 'Default', price: '', compare_at_price: '', inventory: 0, sku: '' }], collection_ids: [] };

export default function ProductEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const collections = useAsync(() => adminApi.get('/collections'), []);
  const facets = useAsync(() => adminApi.get('/products/facets'), []);
  const existing = useAsync(() => (id ? adminApi.get(`/products/${id}`) : Promise.resolve(null)), [id]);

  useEffect(() => {
    if (!existing.data) return;
    const p = existing.data;
    setForm({
      title: p.title, description: p.description, status: p.status, vendor: p.vendor, product_type: p.product_type,
      tags: p.tags, option_name: p.option_name, images: p.images.map((i) => i.url),
      variants: p.variants.map((v) => ({ id: v.id, title: v.title, price: fromCents(v.price), compare_at_price: fromCents(v.compare_at_price), inventory: v.inventory, sku: v.sku })),
      collection_ids: p.collections.map((c) => c.id),
    });
  }, [existing.data]);

  if (id && existing.loading) return <Page title="Modifier le produit"><Loading /></Page>;
  if (existing.error) return <Page title="Produit" back="/admin/products"><ErrorBanner error={existing.error} /></Page>;

  const useVariants = form.variants.length > 1 || form.variants[0]?.title !== 'Default';
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setErr(null);
    setSaving(true);
    try {
      const body = {
        ...form,
        variants: form.variants.map((v) => {
          const price = toCents(v.price);
          const compare = v.compare_at_price === '' || v.compare_at_price === null ? null : toCents(v.compare_at_price);
          return { ...v, price: Number.isNaN(price) ? -1 : price, compare_at_price: compare === null ? null : (Number.isNaN(compare) ? -1 : compare), inventory: Number(v.inventory) || 0 };
        }),
      };
      const saved = id ? await adminApi.put(`/products/${id}`, body) : await adminApi.post('/products', body);
      toast(id ? 'Produit enregistré' : 'Produit créé', 'success');
      if (!id) navigate(`/admin/products/${saved.id}`, { replace: true });
    } catch (e) {
      setErr(e);
      if (e instanceof ApiError && !e.fields?.title && !e.fields?.variants) toast(e.message, 'critical');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    await adminApi.del(`/products/${id}`);
    toast('Produit supprimé');
    navigate('/admin/products');
  };

  const addVariant = () => update({ variants: [...form.variants, { title: '', price: form.variants[0]?.price || '', compare_at_price: '', inventory: 0, sku: '' }], option_name: form.option_name === 'Titre' ? 'Option' : form.option_name });
  const updateVariant = (i, patch) => update({ variants: form.variants.map((v, j) => (i === j ? { ...v, ...patch } : v)) });
  const removeVariant = (i) => update({ variants: form.variants.length === 1 ? [{ ...empty.variants[0] }] : form.variants.filter((_, j) => j !== i) });

  return (
    <Page title={id ? form.title || 'Modifier le produit' : 'Nouveau produit'} back="/admin/products"
      actions={<>{id && <Button variant="critical" icon="trash" onClick={() => setDeleting(true)}>Supprimer</Button>}<Button variant="primary" onClick={save} loading={saving}>Enregistrer</Button></>}>
      {err && !err.fields && <ErrorBanner error={err} />}
      <div className="layout-split">
        <div className="stack">
          <Card title="Informations">
            <div className="stack">
              <TextField label="Titre" value={form.title} onChange={(e) => update({ title: e.target.value })} error={err?.fields?.title} required />
              <TextField label="Description" multiline={6} value={form.description} onChange={(e) => update({ description: e.target.value })} />
            </div>
          </Card>

          <Card title="Images">
            <ImageEditor images={form.images} onChange={(images) => update({ images })} />
          </Card>

          <Card title="Prix et stock">
            {!useVariants ? (
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr' }}>
                <TextField label="Prix" prefix="€" inputMode="decimal" value={form.variants[0].price} onChange={(e) => updateVariant(0, { price: e.target.value })} error={err?.fields?.variants?.price} required />
                <TextField label="Prix barré" prefix="€" inputMode="decimal" value={form.variants[0].compare_at_price} onChange={(e) => updateVariant(0, { compare_at_price: e.target.value })} help="Facultatif" />
                <TextField label="Stock" type="number" min="0" value={form.variants[0].inventory} onChange={(e) => updateVariant(0, { inventory: e.target.value })} />
                <TextField label="SKU" value={form.variants[0].sku} onChange={(e) => updateVariant(0, { sku: e.target.value })} />
              </div>
            ) : (
              <div>
                <TextField label="Nom de l'option" value={form.option_name} onChange={(e) => update({ option_name: e.target.value })} help="Ex. Taille, Couleur" />
                <div style={{ marginTop: 16 }}>
                  {form.variants.map((v, i) => (
                    <div key={v.id || i} className="variant-row">
                      <TextField label={i === 0 ? form.option_name : undefined} value={v.title} onChange={(e) => updateVariant(i, { title: e.target.value })} placeholder={form.option_name} />
                      <TextField label={i === 0 ? 'SKU' : undefined} value={v.sku} onChange={(e) => updateVariant(i, { sku: e.target.value })} />
                      <TextField label={i === 0 ? 'Prix' : undefined} prefix="€" inputMode="decimal" value={v.price} onChange={(e) => updateVariant(i, { price: e.target.value })} />
                      <TextField label={i === 0 ? 'Prix barré' : undefined} prefix="€" inputMode="decimal" value={v.compare_at_price} onChange={(e) => updateVariant(i, { compare_at_price: e.target.value })} />
                      <TextField label={i === 0 ? 'Stock' : undefined} type="number" min="0" value={v.inventory} onChange={(e) => updateVariant(i, { inventory: e.target.value })} />
                      <Button size="slim" icon="trash" onClick={() => removeVariant(i)} aria-label="Supprimer la variante" />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <Button icon="plus" size="slim" onClick={addVariant}>Ajouter une variante</Button>
              {useVariants && form.variants.length === 1 && <Button size="slim" onClick={() => update({ variants: [{ ...form.variants[0], title: 'Default' }], option_name: 'Titre' })} style={{ marginLeft: 8 }}>Repasser en produit simple</Button>}
            </div>
            {err?.fields?.variants && typeof err.fields.variants === 'string' && <div className="field-msg" style={{ marginTop: 8 }}>{err.fields.variants}</div>}
          </Card>
        </div>

        <div className="stack">
          <Card title="Statut">
            <Select label="Visibilité" value={form.status} onChange={(e) => update({ status: e.target.value })} options={[['active', 'Actif'], ['draft', 'Brouillon'], ['archived', 'Archivé']]} />
            <p className="muted small" style={{ marginTop: 8 }}>Seuls les produits actifs apparaissent dans la boutique.</p>
          </Card>

          <Card title="Organisation">
            <div className="stack">
              <TextField label="Type" value={form.product_type} list="product-types" onChange={(e) => update({ product_type: e.target.value })} />
              <datalist id="product-types">{facets.data?.types.map((t) => <option key={t} value={t} />)}</datalist>
              <TextField label="Marque / fournisseur" value={form.vendor} list="vendors" onChange={(e) => update({ vendor: e.target.value })} />
              <datalist id="vendors">{facets.data?.vendors.map((v) => <option key={v} value={v} />)}</datalist>
              <TagInput label="Étiquettes" tags={form.tags} onChange={(tags) => update({ tags })} />
              <div>
                <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>Collections</label>
                <div className="stack" style={{ gap: 4, maxHeight: 180, overflowY: 'auto' }}>
                  {(collections.data || []).map((c) => (
                    <Checkbox key={c.id} label={c.title} checked={form.collection_ids.includes(c.id)} onChange={(e) => update({ collection_ids: e.target.checked ? [...form.collection_ids, c.id] : form.collection_ids.filter((x) => x !== c.id) })} />
                  ))}
                  {!collections.data?.length && <span className="muted small">Aucune collection. <a href="/admin/collections">En créer une</a></span>}
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
      <ConfirmModal open={deleting} title="Supprimer ce produit ?" message="Les commandes passées resteront, mais le produit disparaîtra de la boutique." confirmLabel="Supprimer" destructive onClose={() => setDeleting(false)} onConfirm={doDelete} />
    </Page>
  );
}

function TagInput({ label, tags, onChange }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); if (t && !tags.includes(t)) onChange([...tags, t]); setV(''); };
  return (
    <div className="field">
      {label && <label>{label}</label>}
      <div className="tag-input">
        {tags.map((t) => <span key={t} className="tag-chip">{t}<button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Retirer ${t}`}><Icon name="x" size={12} /></button></span>)}
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } if (e.key === 'Backspace' && !v && tags.length) onChange(tags.slice(0, -1)); }} onBlur={add} placeholder={tags.length ? '' : 'Ajouter…'} />
      </div>
    </div>
  );
}

function ImageEditor({ images, onChange }) {
  const toast = useToast();
  const ref = useRef();
  const [uploading, setUploading] = useState(false);
  const upload = async (files) => {
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) { toast(`${file.name} dépasse 8 Mo`, 'critical'); continue; }
        const res = await adminApi.post('/uploads', file);
        uploaded.push(res.url);
      }
      onChange([...images, ...uploaded]);
    } catch (e) {
      toast(e.message, 'critical');
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="images-grid">
      {images.map((url, i) => (
        <div key={url + i} className="image-slot">
          <img src={url} alt="" />
          <button type="button" className="remove" onClick={() => onChange(images.filter((_, j) => j !== i))} aria-label="Retirer"><Icon name="x" size={14} /></button>
        </div>
      ))}
      <label className="image-slot image-add">
        {uploading ? <span className="spinner" /> : <><Icon name="image" size={20} /><span>Ajouter</span></>}
        <input ref={ref} type="file" accept="image/*" multiple onChange={(e) => { upload([...e.target.files]); e.target.value = ''; }} />
      </label>
    </div>
  );
}
