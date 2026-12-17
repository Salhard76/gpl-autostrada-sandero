import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('la navigazione viene collegata prima delle operazioni che possono fallire', () => {
  const init = app.slice(app.indexOf('function init(){'), app.indexOf("const infoDialog=$('#infoDialog')"));
  assert.ok(init.indexOf('bindNavigationSafely();') >= 0);
  assert.ok(init.indexOf('bindNavigationSafely();') < init.indexOf('updateRecoveryModeUI();'));
});

test('un errore nella normalizzazione iniziale non impedisce l’avvio dell’interfaccia', () => {
  assert.match(app, /try\{if\(ensureArnoStations\(\)\)persistLocal\(true,false\)\}catch\(error\)/);
  assert.match(app, /Normalizzazione iniziale delle aree/);
});

test('un errore di init mostra una diagnosi e mantiene la navigazione', () => {
  assert.match(app, /catch\(error\)\{\s*reportAppBootError\(error,'Avvio applicazione interrotto'\);[\s\S]*?bindNavigationSafely\(\)/);
  assert.match(html, /id="bootRecoveryBanner"/);
  assert.match(html, /onerror="window\.__gplBootError/);
});

test('la cache bust delle risorse JS è coerente con la cache service worker', () => {
  assert.match(html, /area-name-normalization\.js\?v=2\.21\.3/);
  assert.match(html, /app\.js\?v=2\.21\.3/);
  assert.match(sw, /app\.js\?v=2\.21\.3/);
  assert.match(sw, /area-name-normalization\.js\?v=2\.21\.3/);
});


test('road è disponibile durante load e le migrazioni iniziali', () => {
  assert.match(app, /function road\(v\)\{/);
  assert.ok(app.indexOf('function road(v)') < app.indexOf('let S=load()'));
  assert.doesNotMatch(app.slice(app.indexOf('hasNum=v=>'), app.indexOf('dirSt=d=>')), /road=v=>/);
});
