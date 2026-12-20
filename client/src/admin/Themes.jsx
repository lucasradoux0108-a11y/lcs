import { useState, useEffect } from 'react';
import { adminApi } from '../lib/api.js';
import { Page, Card, Button, TextField, Select, Loading, useAsync, useToast } from '../ui/index.jsx';

const PRESETS = {
  minimal: { primary: '#111111', accent: '#008060', background: '#ffffff', text: '#1a1a1a', font: 'system', radius: 6 },
  warm: { primary: '#a4480b', accent: '#c25b26', background: '#faf4ec', text: '#2a1a0a', font: 'serif', radius: 12 },
  bold: { primary: '#0b1830', accent: '#ff5b2b', background: '#f4f5f7', text: '#0b1830', font: 'rounded', radius: 14 },
  nature: { primary: '#1e5631', accent: '#75a743', background: '#f5f7f0', text: '#19291a', font: 'serif', radius: 10 },
};
const FONTS = [['system', 'Système'], ['serif', 'Serif'], ['mono', 'Mono'], ['rounded', 'Arrondi']];

export default function Themes({ onSaved }) {
  const { data, loading, reload } = useAsync(() => adminApi.get('/settings'), []);
  const [theme, setTheme] = useState(null);
  const [saving, setSaving] = useState(false);
  const [collections, setCollections] = useState([]);
  const toast = useToast();

  useEffect(() => { if (data) setTheme(data.theme); }, [data]);
  useEffect(() => { adminApi.get('/collections').then(setCollections, () => setCollections([])); }, []);

  if (loading || !theme) return <Page title="Boutique en ligne"><Loading /></Page>;

  const update = (patch) => setTheme({ ...theme, ...patch });
  const applyPreset = (name) => update({ preset: name, ...PRESETS[name] });
  const save = async () => { setSaving(true); try { await adminApi.put('/settings', { theme }); toast('Thème enregistré', 'success'); reload(); onSaved?.(); } catch (e) { toast(e.message, 'critical'); } finally { setSaving(false); } };

  return (
    <Page title="Boutique en ligne" subtitle="Personnalisez l'apparence de votre boutique"
      actions={<><a href="/" target="_blank" rel="noreferrer"><Button icon="external">Voir la boutique</Button></a><Button variant="primary" onClick={save} loading={saving}>Enregistrer</Button></>}>
      <div className="theme-editor">
        <div className="theme-fields">
          <Card title="Modèle">
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {Object.entries(PRESETS).map(([k, p]) => (
                <button key={k} className={`btn ${theme.preset === k ? 'btn-primary' : ''}`} style={{ padding: 10, flexDirection: 'column', alignItems: 'flex-start', textTransform: 'capitalize' }} onClick={() => applyPreset(k)}>
                  <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                    <span style={{ width: 16, height: 16, borderRadius: 8, background: p.primary }} />
                    <span style={{ width: 16, height: 16, borderRadius: 8, background: p.accent }} />
                    <span style={{ width: 16, height: 16, borderRadius: 8, background: p.background, border: '1px solid rgba(0,0,0,0.1)' }} />
                  </div>
                  <span>{k}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card title="Couleurs">
            <div className="stack">
              {[['primary', 'Principale'], ['accent', 'Accent'], ['background', 'Fond'], ['text', 'Texte']].map(([k, label]) => (
                <div key={k} className="color-input">
                  <input type="color" value={theme[k]} onChange={(e) => update({ [k]: e.target.value })} aria-label={label} />
                  <div style={{ flex: 1 }}><TextField label={label} value={theme[k]} onChange={(e) => update({ [k]: e.target.value })} /></div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Typographie et style">
            <Select label="Police" value={theme.font} onChange={(e) => update({ font: e.target.value })} options={FONTS} />
            <TextField label={`Arrondi des boutons (${theme.radius}px)`} type="range" min="0" max="20" value={theme.radius} onChange={(e) => update({ radius: Number(e.target.value) })} />
          </Card>
          <Card title="Bandeau d'annonce">
            <TextField label="Message" value={theme.announcement} onChange={(e) => update({ announcement: e.target.value })} help="Laisser vide pour le masquer" />
          </Card>
          <Card title="Section d'accueil">
            <div className="stack">
              <TextField label="Titre" value={theme.hero_title} onChange={(e) => update({ hero_title: e.target.value })} />
              <TextField label="Sous-titre" value={theme.hero_subtitle} onChange={(e) => update({ hero_subtitle: e.target.value })} />
              <TextField label="Bouton d'appel" value={theme.hero_cta} onChange={(e) => update({ hero_cta: e.target.value })} />
              <TextField label="Image (URL)" value={theme.hero_image} onChange={(e) => update({ hero_image: e.target.value })} help="/uploads/... ou URL complète" />
              <Select label="Collection mise en avant" value={theme.featured_collection} onChange={(e) => update({ featured_collection: e.target.value })} options={[['', '— Aucune —'], ...collections.map((c) => [c.handle, c.title])]} />
            </div>
          </Card>
        </div>
        <ThemePreview theme={theme} />
      </div>
    </Page>
  );
}

function ThemePreview({ theme }) {
  const font = { system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto', serif: 'Georgia, serif', mono: 'Menlo, monospace', rounded: '"SF Pro Rounded", "Nunito", sans-serif' }[theme.font] || 'inherit';
  return (
    <div className="theme-preview">
      <div className="muted small" style={{ marginBottom: 8 }}>Aperçu</div>
      <div style={{ background: theme.background, color: theme.text, borderRadius: 12, overflow: 'hidden', fontFamily: font, border: '1px solid rgba(0,0,0,0.08)' }}>
        {theme.announcement && <div style={{ background: theme.primary, color: '#fff', padding: '8px 16px', fontSize: 13, textAlign: 'center' }}>{theme.announcement}</div>}
        <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${theme.text}15` }}>
          <strong style={{ fontSize: 18 }}>Ma boutique</strong><span style={{ color: theme.text, opacity: 0.7, fontSize: 13 }}>Accueil · Boutique · Panier</span>
        </div>
        <div style={{ padding: '40px 20px', textAlign: 'center', background: theme.hero_image ? `linear-gradient(${theme.background}80, ${theme.background}80), url(${theme.hero_image}) center/cover` : 'transparent' }}>
          <h2 style={{ fontSize: 26, margin: '0 0 8px' }}>{theme.hero_title}</h2>
          <p style={{ opacity: 0.8, margin: '0 0 16px' }}>{theme.hero_subtitle}</p>
          <button style={{ background: theme.primary, color: '#fff', padding: '10px 20px', border: 0, borderRadius: theme.radius, cursor: 'pointer', fontSize: 14, fontWeight: 500 }}>{theme.hero_cta}</button>
        </div>
        <div style={{ padding: '0 20px 20px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ background: theme.text + '08', borderRadius: theme.radius, padding: 10, textAlign: 'center', fontSize: 12 }}>
              <div style={{ aspectRatio: '1', background: theme.accent + '20', borderRadius: theme.radius / 2, marginBottom: 6 }} />
              Produit {i}<div style={{ color: theme.accent, fontWeight: 600 }}>19,90 €</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
