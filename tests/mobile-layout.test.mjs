import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('le schede area hanno una griglia mobile che impedisce il collasso della colonna nome', () => {
  assert.match(html, /\.issue-head\s*\{[^}]*display:grid/s);
  assert.match(html, /grid-template-columns:minmax\(0,1fr\) minmax\(0,220px\)/);
  assert.match(html, /\.issue-head>b\s*\{[^}]*min-width:0/s);
  assert.match(html, /\.issue-box\s*\{[^}]*min-width:0/s);
});

test('stati e note MIMIT possono andare a capo senza sovrapporsi', () => {
  assert.match(html, /\.price-status\s*\{[^}]*white-space:normal/s);
  assert.match(html, /\.issue-box>small\s*\{[^}]*overflow-wrap:anywhere/s);
});

test('i pulsanti delle aree possono andare a capo mantenendo dimensioni leggibili', () => {
  assert.match(html, /\.issue-actions\s*\{[^}]*flex-wrap:wrap/s);
  assert.match(html, /\.issue-actions>button,\s*\.issue-actions>a\s*\{[^}]*max-width:100%/s);
  assert.match(html, /@media\(max-width:360px\)[\s\S]*?\.issue-actions>button,\s*\.issue-actions>a\s*\{[^}]*flex:1 1 100%/s);
});

test('la versione mobile aggiorna cache e versione applicazione', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const version = app.match(/APP_VERSION='([^']+)'/)?.[1];
  assert.ok(version, 'APP_VERSION deve essere dichiarata');
  assert.match(sw, new RegExp(`gpl-v${version.replaceAll('.', '-')}`));
});


test('la data del prezzo compare accanto al nome senza creare una colonna che comprime la scheda', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /class="route-station-name">\$\{esc\(x\.name\)\} \$\{priceAgeInlineHtml\(x\)\}/);
  assert.match(app, /<td><b>\$\{esc\(x\.name\)\} \$\{priceAgeInlineHtml\(x\)\}<\/b>/);
  assert.match(html, /\.price-age-fresh\{color:#16834f\}/);
  assert.match(html, /\.price-age-aging\{color:#b66b13\}/);
  assert.match(html, /\.price-age-old\{color:#b42318\}/);
  assert.match(app, /Età del prezzo tra parentesi: verde 0–2 giorni/);
  assert.doesNotMatch(app, /<small class="route-price-age/);
});


test('il questionario viaggio resta utilizzabile su schermi mobili e ha chiusura differita', () => {
  assert.match(html, /\.trip-survey-dialog\{[^}]*max-height:92dvh/s);
  assert.match(html, /@media\(max-width:480px\)[\s\S]*?\.trip-survey-grid\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(html, /\.trip-survey-body\{[^}]*overflow-y:auto/s);
  assert.match(html, /id="tripSurveyCancelBottom"/);
});
