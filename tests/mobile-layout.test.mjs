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
  assert.match(app, /APP_VERSION='2\.20\.4'/);
  assert.match(sw, /gpl-v2-20-4/);
});


test('la descrizione MIMIT della lista aree non può allargare la colonna prezzo', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(html, /\.route-list-row\s*\{[^}]*grid-template-columns:minmax\(0,1fr\) auto/s);
  assert.match(html, /\.route-list-row>\.route-price-age\s*\{[^}]*grid-column:1\/-1/s);
  assert.match(html, /\.route-list-row>\.route-price-age\s*\{[^}]*white-space:normal/s);
  assert.match(app, /class="pr route-price"[^>]*>\$\{priceOK\(x\.gpl\)[\s\S]*?<\/div><small class="route-price-age/);
});
