#!/usr/bin/env node
// Shopify Replica — audit du rendu public en lecture seule.
// Node.js + playwright requis. Réglages propres à chaque mission via JSON.
// Non testé sur une boutique réelle au 2026-11-13.
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const [configFile, outputArgument] = process.argv.slice(2);
if (!configFile || !outputArgument) {
  console.error('Usage: node visual-audit.mjs config.json dossier-sortie');
  process.exit(2);
}
const config = JSON.parse(await fs.readFile(configFile, 'utf8'));
if (!config.sourceUrl || !config.targetUrl ||
    !Array.isArray(config.elements) || config.elements.length === 0 ||
    !Array.isArray(config.requiredSectionIds) || config.requiredSectionIds.length === 0) {
  throw new Error('sourceUrl, targetUrl, elements et requiredSectionIds non vides sont obligatoires');
}
const viewports = config.viewports || [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
];
const positions = config.scrollPositions || [0, 700];
if (!positions.includes(0) || positions.length < 2) {
  throw new Error('Inclure le scroll initial 0 et au moins un état après défilement');
}
for (const entry of config.elements) {
  if (!entry.id || !entry.source || !entry.target || !Array.isArray(entry.compare)) {
    throw new Error('Chaque element exige id, source, target et compare[]');
  }
}
const output = path.resolve(outputArgument);
await fs.mkdir(output, { recursive: true });
const issues = [];
for (const id of config.requiredSectionIds) {
  if (!config.elements.some(e => e.id === id)) {
    issues.push({ kind: 'missing_section_mapping', id, detail: 'Section du manifeste absente des contrôles' });
  }
}
const measuredFields = new Set([
  'visible', 'x', 'y', 'width', 'height', 'centerX', 'centerY',
  'fontFamily', 'fontSize', 'fontWeight', 'lineHeight',
  'backgroundColor', 'backgroundImage', 'color',
  'position', 'top', 'bottom', 'zIndex', 'opacity'
]);
const pxFields = new Set(['x', 'y', 'width', 'height', 'centerX', 'centerY', 'fontSize']);
const slug = value => String(value).replace(/[^a-z0-9_-]/gi, '_').slice(0, 60);
const samples = {};
const tolerance = Number.isFinite(Number(config.tolerancePx)) ? Number(config.tolerancePx) : 5;
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of viewports) {
    const local = {};
    for (const side of ['source', 'target']) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      const url = config[side + 'Url'];
      local[side] = {};
      try {
        const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        if (!response || response.status() >= 400) {
          issues.push({ viewport: viewport.name, side, kind: 'page_http_error', status: response ? response.status() : null });
          continue;
        }
        await page.evaluate(() => document.fonts.ready.then(() => true));
        for (const scrollY of positions) {
          await page.evaluate(y => window.scrollTo(0, y), scrollY);
          await page.waitForTimeout(400);
          const key = String(scrollY);
          const state = {};
          for (const element of config.elements) {
            const selector = element[side];
            try {
              const locator = page.locator(selector).first();
              if ((await locator.count()) === 0) {
                state[element.id] = { found: false };
                issues.push({ viewport: viewport.name, scrollY, side, id: element.id, kind: 'selector_absent', selector });
                continue;
              }
              state[element.id] = await locator.evaluate(el => {
                const st = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                const images = [...el.querySelectorAll('img')];
                if (el.tagName === 'IMG') images.push(el);
                return {
                  found: true,
                  visible: st.display !== 'none' && st.visibility !== 'hidden' &&
                    Number(st.opacity) > 0 && r.width > 0 && r.height > 0 &&
                    r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
                  x: r.x, y: r.y, width: r.width, height: r.height,
                  centerX: r.x + r.width / 2, centerY: r.y + r.height / 2,
                  fontFamily: st.fontFamily, fontSize: parseFloat(st.fontSize),
                  fontWeight: st.fontWeight, lineHeight: st.lineHeight,
                  color: st.color, backgroundColor: st.backgroundColor,
                  backgroundImage: st.backgroundImage, position: st.position,
                  top: st.top, bottom: st.bottom, zIndex: st.zIndex,
                  opacity: Number(st.opacity),
                  imageCount: images.length,
                  brokenImages: images.filter(img => img.complete && img.naturalWidth === 0)
                    .map(img => img.currentSrc || img.src).slice(0, 12)
                };
              });
              if (state[element.id].brokenImages?.length) {
                issues.push({ viewport: viewport.name, scrollY, side, id: element.id,
                  kind: 'broken_images', sources: state[element.id].brokenImages });
              }
            } catch (error) {
              state[element.id] = { found: false, error: String(error) };
              issues.push({ viewport: viewport.name, scrollY, side, id: element.id,
                kind: 'capture_error', error: String(error) });
            }
          }
          local[side][key] = state;
          await page.screenshot({ path: path.join(output,
            slug(side) + '-' + slug(viewport.name) + '-scroll-' + slug(scrollY) + '.png'),
            animations: 'disabled', timeout: 30000 });
        }
      } catch (error) {
        issues.push({ viewport: viewport.name, side, kind: 'navigation_or_browser_error', error: String(error) });
      } finally {
        await page.close();
      }
    }
    for (const scrollY of positions) {
      for (const element of config.elements) {
        const left = local.source?.[String(scrollY)]?.[element.id];
        const right = local.target?.[String(scrollY)]?.[element.id];
        if (!left?.found || !right?.found) {
          issues.push({ viewport: viewport.name, scrollY, id: element.id,
            kind: 'not_comparable', detail: 'Données source ou cible absentes' });
          continue;
        }
        for (const prop of element.compare) {
          if (!measuredFields.has(prop)) {
            issues.push({ viewport: viewport.name, scrollY, id: element.id,
              kind: 'unknown_field', prop });
            continue;
          }
          const lv = left[prop], rv = right[prop];
          const px = Number.isFinite(lv) && Number.isFinite(rv) && pxFields.has(prop);
          const different = px
            ? Math.abs(lv - rv) > (element.tolerancePx ?? tolerance)
            : lv !== rv;
          if (different) issues.push({ viewport: viewport.name, scrollY, id: element.id,
            kind: 'style_mismatch', prop, source: lv, target: rv });
        }
      }
    }
    samples[viewport.name] = local;
  }
} finally {
  await browser.close();
}
const report = { status: issues.length ? 'ECHEC_OU_NON_VERIFIE' : 'AUCUN_ECART_MESURE_SUR_ELEMENTS_CONFIGURES',
  note: 'Pas une preuve de copie parfaite : inspecter les captures et la couverture du manifeste.',
  configFile, auditCount: config.elements.length, viewports, scrollPositions: positions,
  issues, samples };
await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log('Audit:', report.status, '| écarts ou incertitudes:', issues.length);
console.log('Rapport:', path.join(output, 'report.json'));
if (issues.length) process.exitCode = 1;
