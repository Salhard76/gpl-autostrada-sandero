import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = app.indexOf(start);
  assert.notEqual(a, -1, `sezione non trovata: ${start}`);
  const b = app.indexOf(end, a);
  assert.notEqual(b, -1, `fine sezione non trovata: ${end}`);
  return app.slice(a, b);
}
function context(extra = {}) {
  const ctx = vm.createContext({
    Date,
    Math,
    Number,
    String,
    Array,
    Map,
    Set,
    JSON,
    priceOK: value => Number.isFinite(+value) && +value >= 0.3 && +value <= 3,
    recordPriceObservation: (station, price, ts, source, owner = 'imported', metadata = {}) => {
      station.priceHistory ||= [];
      station.priceHistory.push({ price: +price, ts, source, owner, ...metadata });
    },
    applyWorkbookMetadata: (station, source) => { station.sourceTag = source === 'Prezzi Benzina' ? 'PB' : source === 'Autostrade.it' ? 'Autostrade' : station.sourceTag; },
    isPrezziBenzinaArea: station => station?.sourceTag === 'PB' || /\(\s*PB\s*\)/i.test(String(station?.name || '')),
    nk: value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
    road: value => String(value || '').toUpperCase().trim(),
    hasNum: value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)),
    p3: value => Number(value).toFixed(3).replace('.', ','),
    ...extra
  });
  return ctx;
}

test('chiusure con stessa fascia oraria vengono raggruppate in forma compatta', () => {
  const ctx = context();
  vm.runInContext(section('function compactClosures(events)', 'function conciseIssues'), ctx);
  const result = ctx.compactClosures([
    [21, 0, 6, 0, '2026-12-10', '2026-12-11'],
    [21, 0, 6, 0, '2026-12-14', '2026-12-15'],
    [9, 30, 12, 0, '2026-12-16', '2026-12-16']
  ]);
  assert.equal(result, 'Chius. 10–11, 14–15/12 · 21–06 | 16/12 · 09:30–12');
});

test('un prezzo personale uguale resta protetto senza richiesta di sovrascrittura', () => {
  const ctx = context();
  vm.runInContext(section('function applyImportedPrice(', '/* ---------- prezzi automatici MIMIT'), ctx);
  const station = { gpl: 0.899, ts: 100, src: 'inserito da te', priceOwner: 'user' };
  const result = ctx.applyImportedPrice(station, 0.899, 'MIMIT Osservaprezzi', 200, true, {});
  assert.equal(result, 'same');
  assert.equal(station.gpl, 0.899);
  assert.equal(station.priceOwner, 'user');
  assert.equal(station.lastImported.gpl, 0.899);
});

test('un prezzo personale diverso viene protetto se l’utente non autorizza la sostituzione', () => {
  const ctx = context();
  vm.runInContext(section('function applyImportedPrice(', '/* ---------- prezzi automatici MIMIT'), ctx);
  const station = { gpl: 0.899, ts: 100, src: 'inserito da te', priceOwner: 'user' };
  const result = ctx.applyImportedPrice(station, 0.849, 'Autostrade.it', 200, false, {});
  assert.equal(result, 'protected');
  assert.equal(station.gpl, 0.899);
  assert.equal(station.priceOwner, 'user');
  assert.equal(station.lastImported.gpl, 0.849);
});

test('una sostituzione autorizzata aggiorna il prezzo e conserva il precedente personale', () => {
  const ctx = context();
  vm.runInContext(section('function applyImportedPrice(', '/* ---------- prezzi automatici MIMIT'), ctx);
  const station = { gpl: 0.899, ts: 100, src: 'inserito da te', priceOwner: 'user', priceConfirmed: true, priceConfirmedAt: 100 };
  const result = ctx.applyImportedPrice(station, 0.849, 'MIMIT Osservaprezzi', 200, true, { snapshotDate: '2026-12-10' });
  assert.equal(result, 'updated');
  assert.equal(station.gpl, 0.849);
  assert.equal(station.priceOwner, 'imported');
  assert.equal(station.reviewStatus, 'overwritten');
  assert.equal(station.previousPersonalPrice.gpl, 0.899);
  assert.equal(station.previousPersonalPrice.confirmed, true);
});

test('il trend di un prezzo confermato non mescola prezzi pagati al distributore', () => {
  const ctx = context();
  vm.runInContext(section('function stationPriceTrend(station)', 'function directionalImportedMeanTrend'), ctx);
  const station = {
    priceOwner: 'user', priceConfirmed: true, priceConfirmedSource: 'MIMIT Osservaprezzi', src: 'MIMIT Osservaprezzi',
    priceHistory: [
      { price: 0.90, ts: 100, source: 'confermato da te · MIMIT Osservaprezzi', owner: 'user' },
      { price: 0.80, ts: 150, source: 'prezzo pagato da te', owner: 'user' },
      { price: 0.88, ts: 200, source: 'confermato da te · MIMIT Osservaprezzi', owner: 'user' }
    ]
  };
  const trend = ctx.stationPriceTrend(station);
  assert.equal(trend.previous, 0.9);
  assert.equal(trend.current, 0.88);
  assert.ok(Math.abs(trend.delta - (-0.02)) < 1e-9);
});


test('una nuova lista non sovrascrive un prezzo personale in attesa di posizionamento', () => {
  const ctx = context({ S: { ign: [] } });
  vm.runInContext(section('function applyImportedPrice(', '/* ---------- prezzi automatici MIMIT'), ctx);
  vm.runInContext(section('function pendingAreaKey(', 'function importAreaRecord'), ctx);
  const old = { name: 'Area X', dir: 'GN', ramo: 'A1', km: 100, d: null, gpl: 0.939, ts: 100, src: 'inserito da te', priceOwner: 'user', reviewStatus: 'manual', priceHistory: [] };
  old.key = ctx.pendingAreaKey(old);
  ctx.S.ign.push(old);
  ctx.addPending({ name: 'Area X', dir: 'GN', ramo: 'A1', km: 100, d: null, gpl: 0.899, ts: 200, src: 'Autostrade.it', priceOwner: 'imported', issues: [] });
  assert.equal(old.gpl, 0.939);
  assert.equal(old.priceOwner, 'user');
  assert.equal(old.lastImported.gpl, 0.899);
  assert.ok(old.issues.some(value => value.includes('prezzo personale ha priorità')));
});

test('una sovrascrittura autorizzata aggiorna anche un prezzo in attesa di posizionamento', () => {
  const ctx = context({ S: { ign: [] } });
  vm.runInContext(section('function applyImportedPrice(', '/* ---------- prezzi automatici MIMIT'), ctx);
  vm.runInContext(section('function pendingAreaKey(', 'function importAreaRecord'), ctx);
  const old = { name: 'Area X', dir: 'GN', ramo: 'A1', km: 100, d: null, gpl: 0.939, ts: 100, src: 'inserito da te', priceOwner: 'user', reviewStatus: 'manual', priceHistory: [] };
  old.key = ctx.pendingAreaKey(old);
  ctx.S.ign.push(old);
  ctx.addPending({ name: 'Area X', dir: 'GN', ramo: 'A1', km: 100, d: null, gpl: 0.899, ts: 200, src: 'Autostrade.it', forceImport: true, issues: [] });
  assert.equal(old.gpl, 0.899);
  assert.equal(old.priceOwner, 'imported');
  assert.equal(old.reviewStatus, 'overwritten');
  assert.equal(old.previousPersonalPrice.gpl, 0.939);
});


test('resoconto MIMIT attribuisce le aree alla direzione dichiarata o univoca', () => {
  const ctx = context({
    mimitNameKey: value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  });
  vm.runInContext(section('function emptyMimitCounters()', 'async function syncMimit(manual)'), ctx);
  const known = [
    { name: 'Arno Ovest', dir: 'GN' },
    { name: 'Teano Est', dir: 'NG' },
    { name: 'Area Doppia', dir: 'GN' },
    { name: 'Area Doppia', dir: 'NG' }
  ];
  assert.equal(ctx.mimitReportDirection({ name: 'Arno Ovest' }, known), 'GN');
  assert.equal(ctx.mimitReportDirection({ name: 'Teano Est', dir: 'NG' }, known), 'NG');
  assert.equal(ctx.mimitReportDirection({ name: 'Area Doppia' }, known), 'unknown');
});

test('resoconto MIMIT somma i contatori delle due tratte e mantiene separato il dato senza direzione', () => {
  const ctx = context();
  vm.runInContext(section('function emptyMimitCounters()', 'async function syncMimit(manual)'), ctx);
  const report = {
    GN: { updated: 2, updatedPending: 1, overwritten: 1, kept: 3, samePersonal: 4, newer: 5, missing: ['Arno Est'] },
    NG: { updated: 6, updatedPending: 0, overwritten: 2, kept: 1, samePersonal: 2, newer: 3, missing: ['San Nicola Est'] },
    unknown: { updated: 1, updatedPending: 0, overwritten: 0, kept: 0, samePersonal: 0, newer: 0, missing: ['Area senza direzione'] }
  };
  const total = ctx.aggregateMimitCounters(report);
  assert.equal(total.updated, 9);
  assert.equal(total.updatedPending, 1);
  assert.equal(total.overwritten, 3);
  assert.equal(total.kept, 4);
  assert.equal(total.samePersonal, 6);
  assert.equal(total.newer, 8);
  assert.deepEqual(Array.from(total.missing), [
    'Genova → Napoli: Arno Est',
    'Napoli → Genova: San Nicola Est',
    'Direzione non determinabile: Area senza direzione'
  ]);
});


test('resoconto MIMIT mostra separatamente le sei voci per tratta e le aree non abbinate', () => {
  const ctx = context({ esc: value => String(value) });
  vm.runInContext(section('function emptyMimitCounters()', 'async function syncMimit(manual)'), ctx);
  const html = ctx.renderMimitCounters('Genova → Napoli', {
    updated: 2, updatedPending: 1, overwritten: 1, kept: 3,
    samePersonal: 4, newer: 5, missing: ['Arno Est', 'Area Riviera']
  });
  assert.match(html, /Genova → Napoli/);
  assert.match(html, /Prezzi GPL aggiornati/);
  assert.match(html, /Personali sovrascritti con autorizzazione/);
  assert.match(html, /Personali diversi conservati/);
  assert.match(html, /Personali già coincidenti/);
  assert.match(html, /Importazioni più recenti mantenute/);
  assert.match(html, /2/);
  assert.match(html, /Arno Est, Area Riviera/);
  assert.match(html, /1 aggiornamenti riguardano aree ancora da posizionare/);
});
