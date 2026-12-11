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
    GN: { updated: 2, updatedPending: 1, overwritten: 1, kept: 3, samePersonal: 4, newer: 5, manuallyHandled: 2, missing: ['Arno Est'] },
    NG: { updated: 6, updatedPending: 0, overwritten: 2, kept: 1, samePersonal: 2, newer: 3, manuallyHandled: 1, missing: ['San Nicola Est'] },
    unknown: { updated: 1, updatedPending: 0, overwritten: 0, kept: 0, samePersonal: 0, newer: 0, manuallyHandled: 0, missing: ['Area senza direzione'] }
  };
  const total = ctx.aggregateMimitCounters(report);
  assert.equal(total.updated, 9);
  assert.equal(total.updatedPending, 1);
  assert.equal(total.overwritten, 3);
  assert.equal(total.kept, 4);
  assert.equal(total.samePersonal, 6);
  assert.equal(total.newer, 8);
  assert.equal(total.manuallyHandled, 3);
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


test('alias MIMIT riconosce San Nicola e Monte di Quiesa solo sullo stesso ramo', () => {
  const ctx = context();
  vm.runInContext(section("const MIMIT_SOURCE=", 'function mimitPriceAgeDays'), ctx);
  const san = ctx.mimitMatch({ name: 'San Nicola Est', ramo: 'A1', km: 737.2 }, [
    { id: '3666', nome: 'S.NICOLA EST', autostrada: 'A1', indirizzo: 'Autostrada A1 Km. 737', gpl: 0.943 }
  ]);
  const quiesa = ctx.mimitMatch({ name: 'Monte Quiesa Nord', ramo: 'A11', km: 73.3 }, [
    { id: '3823', nome: 'MONTE DI QUIESA NORD', autostrada: 'A11', indirizzo: 'Autostrada A11 Km. 73.289', gpl: 0.969 }
  ]);
  const wrongRoad = ctx.mimitMatch({ name: 'San Nicola Est', ramo: 'A12', km: 737.2 }, [
    { id: '3666', nome: 'S.NICOLA EST', autostrada: 'A1', indirizzo: 'Autostrada A1 Km. 737', gpl: 0.943 }
  ]);
  assert.equal(san.id, '3666');
  assert.equal(quiesa.id, '3823');
  assert.equal(wrongRoad, null);
});

test('MIMIT sceglie la comunicazione più recente fra duplicati della stessa pompa', () => {
  const ctx = context();
  vm.runInContext(section("const MIMIT_SOURCE=", 'function mimitPriceAgeDays'), ctx);
  const match = ctx.mimitMatch({ name: 'Arno Est', ramo: 'A1', km: 331 }, [
    { id: 'old', nome: 'ARNO EST', autostrada: 'A1', indirizzo: 'Autostrada A1 Km. 331', latitudine: 43.5834743, longitudine: 11.5215334, gpl: 0.886, communicatedAt: 100 },
    { id: 'new', nome: 'ARNO EST', autostrada: 'A1', indirizzo: 'Autostrada A1 direzione nord', latitudine: 43.583515, longitudine: 11.521482, gpl: 0.840, communicatedAt: 200 }
  ]);
  assert.equal(match.id, 'new');
});

test('una modifica manuale salva il prezzo personale anche per un’area senza posizione e riduce i richiami MIMIT', () => {
  const ctx = context();
  vm.runInContext(section('function clearMimitReview(item)', '/* ---------- prezzi automatici MIMIT'), ctx);
  const pending = { name: 'Serravalle Sud', dir: 'GN', ramo: 'A11', km: 35.5, d: null, gpl: 0.969, ts: 10, src: 'Autostrade.it', priceOwner: 'imported', importIssues: ['MIMIT: nessuna corrispondenza certa per nome, autostrada e posizione'], issues: [] };
  const saved = ctx.setPersonalPrice(pending, 0.949, 500, 'modifica manuale');
  assert.equal(saved, true);
  assert.equal(pending.gpl, 0.949);
  assert.equal(pending.priceOwner, 'user');
  assert.equal(pending.mimitSkipConfirmed, true);
  assert.equal(pending.mimitNeedsReview, false);
  assert.equal(pending.importIssues.length, 0);
});

test('confermare il prezzo proposto lo protegge come prezzo personale', () => {
  const ctx = context();
  vm.runInContext(section('function clearMimitReview(item)', 'function overwritePrompt'), ctx);
  const station = { name: 'San Nicola Est', gpl: 0.943, ts: 10, src: 'MIMIT Osservaprezzi', priceOwner: 'imported', importIssues: ['MIMIT: nessuna corrispondenza certa per nome, autostrada e posizione'] };
  assert.equal(ctx.confirmPriceForStation(station), true);
  assert.equal(station.priceOwner, 'user');
  assert.equal(station.priceConfirmed, true);
  assert.equal(station.mimitSkipConfirmed, true);
  assert.equal(station.mimitNeedsReview, false);
});

test('l’editor prezzi ha i comandi salva e annulla e viene aperto dai pulsanti di Aree', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="priceEditDialog"/);
  assert.match(html, /id="priceEditCancelBottom"/);
  assert.match(app, /\$\('#priceEditCancelBottom'\)\?\.addEventListener\('click',closePriceEditor\)/);
  assert.match(app, /data-edit-pending-price/);
  assert.match(app, /data-edit-station-price/);
  assert.match(app, /editStation\.dataset\.editStationPrice/);
  assert.match(app, /editPending\.dataset\.editPendingPrice/);
  assert.match(app, /function saveEditedPrice\(\)/);
});








test('la chiave delle aree pendenti consente di riaprire l’editor prezzo', () => {
  const pending = { name: 'Serravalle Sud', dir: 'GN', ramo: 'A11', km: 35.5 };
  const ctx = context({ S: { ign: [{ ...pending, key: 'chiave-salvata' }] }, pendingAreaKey: item => `${item.name}|${item.dir}|${item.ramo}|${item.km}` });
  vm.runInContext(section('function findPendingPriceTarget(key)', 'function openPriceEditor'), ctx);
  assert.equal(ctx.findPendingPriceTarget('chiave-salvata').name, 'Serravalle Sud');
  assert.equal(ctx.findPendingPriceTarget('Serravalle Sud|GN|A11|35.5').name, 'Serravalle Sud');
});


test('le anomalie CSV generiche non vengono mostrate nell’app ma restano nei dati tecnici', () => {
  assert.doesNotMatch(app, /mimit-csv-warning|righe anomale nell’anagrafica/);
  const parser = readFileSync(new URL('../scripts/prezzi.mjs', import.meta.url), 'utf8');
  assert.match(parser, /righeCSVAnomaleAnagrafica/);
  assert.match(parser, /righeCSVAnomalePrezzi/);
  assert.match(parser, /CSV MIMIT non affidabile/);
  assert.match(app, /Aree senza corrispondenza certa/);
});


test('il trend medio conserva la copertura delle stazioni con timestamp non valido', () => {
  const ctx = context({ workbookAreaKey: station => String(station.id) });
  vm.runInContext(section('function directionalImportedMeanTrend(positioned)', '/* I prezzi inseriti'), ctx);
  const source = 'MIMIT Osservaprezzi';
  const history = (price, ts) => ({ price, ts, source, owner: 'imported' });
  const positioned = [
    { id: 'A', priceHistory: [history(0.90, 0), history(0.89, 0)] },
    { id: 'B', priceHistory: [history(0.91, 0), history(0.90, 0)] },
    { id: 'C', priceHistory: [history(0.92, 100), history(0.91, 200)] },
    { id: 'D', priceHistory: [history(0.93, 100), history(0.92, 200)] },
    { id: 'E', priceHistory: [history(0.94, 100), history(0.93, 200)] }
  ];
  // Cinque stazioni concorrono alla copertura, ma solo tre hanno timestamp validi.
  assert.equal(ctx.directionalImportedMeanTrend(positioned), null);
});


test('la classifica economica del report evidenzia i primi due prezzi validi, includendo i pari merito', () => {
  const ctx = context({ priceEligibleForPlanning: station => station.valid !== false });
  vm.runInContext(section('function cheapestPriceRanks(rows)', 'function trendText'), ctx);
  const ranks = ctx.cheapestPriceRanks([
    { station: { valid: true }, price: 0.899 },
    { station: { valid: true }, price: 0.799 },
    { station: { valid: true }, price: 0.799 },
    { station: { valid: true }, price: 0.849 },
    { station: { valid: false }, price: 0.699 }
  ]);
  assert.equal(ranks.get('0.799'), 1);
  assert.equal(ranks.get('0.849'), 2);
  assert.equal(ranks.has('0.699'), false);
});

test('il report pre-viaggio non introduce data, ora o budget e mantiene il confronto Excel su 50 L', () => {
  const report = section('function printPreTripReport()', 'function cheapestPriceRanks');
  assert.match(report, /Report PRE-VIAGGIO|Piano PRE-VIAGGIO/i);
  assert.match(report, /Costo 50 L/);
  assert.match(report, /window\.print\(\)/);
  assert.doesNotMatch(report, /new Date\(|toLocaleDateString|toLocaleTimeString|budget|consuntivo/i);
});

test('la riserva predefinita e la migrazione della precedente soglia sono fissate a 80 km', () => {
  assert.match(app, /const DEF=\{[^}]*res:80/);
  assert.match(app, /if\(oldSet\.res===40\)settings\.res=80/);
});


test('le anomalie offrono link Prezzi Benzina solo per aree con ID verificato', () => {
  assert.match(app, /function prezziBenzinaUrl\(station\)/);
  assert.match(app, /GN\|rivierasud':'9331'/);
  assert.match(app, /GN\|serravallesud':'6332'/);
  assert.match(app, /NG\|sannicolaest':'11028'/);
  assert.match(app, /Apri su Prezzi Benzina/);
  assert.match(app, /target="_blank" rel="noopener noreferrer"/);
  assert.match(app, /function workbookAreaKey\(x\)/);
});

test('il report pre-viaggio si apre nella pagina corrente e non usa popup', () => {
  const report = section('function printPreTripReport(){', 'function cheapestPriceRanks(rows){');
  assert.doesNotMatch(report, /window\.open/);
  assert.match(report, /id="pretripOverlay"/);
  assert.match(report, /window\.print\(\)/);
  assert.match(report, /pretripClose/);
});

test('la tabella ID Prezzi Benzina è inizializzata prima del caricamento dello stato locale', () => {
  const ids = app.indexOf('const PREZZI_BENZINA_IDS=');
  const loadState = app.indexOf('let S=load();');
  assert.notEqual(ids, -1, 'tabella ID Prezzi Benzina presente');
  assert.notEqual(loadState, -1, 'inizializzazione stato presente');
  assert.ok(ids < loadState, 'la tabella deve essere disponibile prima che load() richiami applyWorkbookMetadata()');
});
