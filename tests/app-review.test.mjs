import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const GPLAreaNormalization = require('../area-name-normalization.js');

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
    GPLAreaNormalization,
    ...extra
  });
  return ctx;
}


test('la modifica dei soli metadati generatedAt non cambia il prezzo utile al piano', () => {
  const ctx = context({ MIMIT_SOURCE: 'MIMIT Osservaprezzi', DAY: 86400000 });
  vm.runInContext(section('function mimitPriceAgeDays(', 'function emptyMimitCounters()'), ctx);
  vm.runInContext(section('function mimitPlanPriceChanged(', 'async function syncMimit(manual)'), ctx);
  const before = { gpl: 0.899, priceOwner: 'imported', src: 'MIMIT Osservaprezzi', mimitCommunicatedAt: Date.parse('2026-12-10T10:00:00Z') };
  const after = { ...before };
  assert.equal(ctx.mimitPlanPriceChanged(before, after, Date.parse('2026-12-11T12:00:00Z')), false);
});

test('sync MIMIT ignora generatedAt ai fini del piano e non parte in automatico', () => {
  const syncBlock = section('async function syncMimit(manual)', '/* ---------- importazione liste');
  assert.doesNotMatch(syncBlock, /mimitGeneratedAt\s*!==\s*metadata\.generatedAt/);
  assert.match(syncBlock, /shouldInvalidatePlanAfterMimitSync\(planRelevantChange\)/);
  assert.doesNotMatch(app, /syncMimitIfDue/);
  assert.doesNotMatch(app, /addEventListener\('visibilitychange',syncMimit/);
});

test('l’aggiornamento MIMIT non invalida il piano durante un viaggio attivo', () => {
  const ctx = context();
  vm.runInContext(section('function isJourneyInProgress(', 'async function syncMimit(manual)'), ctx);
  assert.equal(ctx.shouldInvalidatePlanAfterMimitSync(true, { trip: { pos: 120 }, log: [] }), false);
  assert.equal(ctx.shouldInvalidatePlanAfterMimitSync(true, { trip: { pos: 0 }, log: [{ f: 'GPL' }] }), false);
  assert.equal(ctx.shouldInvalidatePlanAfterMimitSync(true, { trip: { pos: 0 }, log: [], trips: [] }), true);
  assert.equal(ctx.shouldInvalidatePlanAfterMimitSync(false, { trip: { pos: 0 }, log: [] }), false);
  assert.equal(ctx.shouldDeferCloudSync({ trip: { pos: 130 }, log: [] }), true);
  assert.equal(ctx.shouldDeferCloudSync({ trip: { pos: 0 }, log: [], trips: [] }), false);
});

test('la sincronizzazione cloud viene rinviata se il viaggio inizia durante una transazione', () => {
  const cloudBlock = section('function scheduleCloudSync(', 'async function initCloud()');
  assert.match(cloudBlock, /shouldDeferCloudSync\(\)/);
  assert.match(cloudBlock, /deferUntilTripEnds/);
  assert.match(cloudBlock, /Viaggio iniziato durante la sincronizzazione/);
});

test('la stima benzina automatica richiede conferma esplicita, il dato manuale no', () => {
  const ctx = context({ optNum: value => String(value ?? '').trim() === '' ? NaN : Number(value) });
  vm.runInContext(section('function petrolEstimateNeedsConfirmation(', 'function resolvePetrolRange'), ctx);
  assert.equal(ctx.petrolEstimateNeedsConfirmation('', { bEstimateConfirmed: false }), true);
  assert.equal(ctx.petrolEstimateNeedsConfirmation('', { bEstimateConfirmed: true }), false);
  assert.equal(ctx.petrolEstimateNeedsConfirmation('250', { bEstimateConfirmed: false }), false);
});

test('la normalizzazione MIMIT condivisa gestisce alias e prefissi area', () => {
  assert.equal(GPLAreaNormalization.normalizeMimitName('Area di servizio S.Nicola Ovest'), 'sannicolaovest');
  assert.equal(GPLAreaNormalization.normalizeMimitName('Monte di Quiesa Nord'), 'montequiesanord');
});

test('chiusure con stessa fascia oraria vengono raggruppate in forma compatta', () => {
  const ctx = context();
  vm.runInContext(section('const CLOSURE_NOTICE_HOURS=', 'function conciseIssues'), ctx);
  const result = ctx.compactClosures([
    [21, 0, 6, 0, '2026-12-10', '2026-12-11'],
    [21, 0, 6, 0, '2026-12-14', '2026-12-15'],
    [9, 30, 12, 0, '2026-12-16', '2026-12-16']
  ]);
  assert.equal(result, 'Chius. 10–11, 14–15/12 · 21–06 | 16/12 · 09:30–12');
});

test('chiusure e indisponibilità sono visibili solo nella finestra di 48 ore dall’aggiornamento', () => {
  const ctx = context();
  vm.runInContext(section('const CLOSURE_NOTICE_HOURS=', 'function conciseIssues'), ctx);
  const updatedAt = new Date('2026-12-14T10:00:00').getTime();
  const station = {
    closureUpdatedAt: updatedAt,
    unavailable: false,
    ev: [
      [21, 0, 6, 0, '2026-12-14', '2026-12-15'], // inizia entro 48 ore
      [9, 0, 12, 0, '2026-12-16', '2026-12-16'], // entro 48 ore
      [11, 0, 14, 0, '2026-12-16', '2026-12-16'], // oltre 48 ore
      [21, 0, 6, 0, '2026-12-13', '2026-12-14']  // già terminata
    ]
  };
  const now = new Date('2026-12-14T11:00:00').getTime();
  const visible = ctx.relevantClosureEvents(station, now);
  assert.equal(visible.length, 2);
  assert.equal(ctx.stationHasRecentClosureInfo(station, now), true);
  assert.match(ctx.compactClosures(station, now), /14–15/);
  assert.doesNotMatch(ctx.compactClosures(station, now), /11–14/);
  assert.equal(ctx.relevantClosureEvents(station, updatedAt + 49 * 3600000).length, 0);
  assert.equal(ctx.stationHasRecentClosureInfo({ ...station, closureUpdatedAt: updatedAt - 49 * 3600000 }, now), false);
  assert.equal(ctx.hasRecentUnparsedClosure({ closureUpdatedAt: updatedAt, unavailable: true }, now), true);
  assert.equal(ctx.hasRecentUnparsedClosure({ closureUpdatedAt: updatedAt - 49 * 3600000, unavailable: true }, now), false);
  assert.equal(ctx.stationHasRecentClosureInfo({ importedAt: updatedAt, importSource: 'MIMIT Osservaprezzi', unavailable: true, ev: station.ev }, now), false, 'un aggiornamento prezzi non deve rinfrescare le chiusure');
  assert.equal(ctx.stationHasRecentClosureInfo({ importedAt: updatedAt, importSource: 'Autostrade.it', unavailable: true, ev: station.ev }, now), true, 'solo un aggiornamento Autostrade può rinfrescare le chiusure legacy');
});

test('la finestra chiusure di 48 ore viene aggiornata quando si importa Autostrade', () => {
  assert.match(app, /station\.closureUpdatedAt=stamp/);
  assert.match(app, /old\.closureUpdatedAt=stamp/);
  assert.match(app, /closureUpdatedAt:src==='Autostrade\.it'\?stamp:0/);
  assert.match(app, /'closureUpdatedAt'/);
});

test('BEST dinamiche hanno un fondo dedicato nella scheda Piano', () => {
  assert.match(app, /bestIds=new Set\(summaryForDirection\(t\.dir\)\.bestSelected/);
  assert.match(app, /route-list-row\$\{isBest\?' route-best':''\}/);
  assert.match(app, /BEST · PREZZO MINIMO/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /\.route-list-row\.route-best\s*\{/);
  assert.match(html, /\.route-best-badge/);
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
  vm.runInContext(section('function clearResolvedMimitIssues(item)', '/* ---------- prezzi automatici MIMIT'), ctx);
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
  vm.runInContext(section('function clearResolvedMimitIssues(item)', 'function overwritePrompt'), ctx);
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

test('il report PRE-VIAGGIO resta disponibile senza conferma serbatoio e senza autonomia GPL', () => {
  const reportBlock = section('function printPreTripReport()', 'function cheapestPriceRanks(rows){');
  assert.doesNotMatch(reportBlock, /petrolEstimateNeedsConfirmation/);
  assert.match(reportBlock, /const g=optNum\(.*hasG=/);
  assert.match(reportBlock, /if\(!hasG\)/);
  assert.match(reportBlock, /REPORT INFORMATIVO/);
  assert.match(reportBlock, /window\.print\(\)/);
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


test('Prezzi Benzina: ID verificati per Arno Ovest e San Nicola Ovest e fallback senza ID', () => {
  assert.match(app, /function prezziBenzinaUrl\(station\)/);
  assert.match(app, /function prezziBenzinaMatch\(station\)/);
  assert.match(app, /function prezziBenzinaLinkHtml\(station/);
  assert.match(app, /GN\|rivierasud':'9331'/);
  assert.match(app, /GN\|serravallesud':'6332'/);
  assert.match(app, /NG\|sannicolaest':'11028'/);
  assert.match(app, /GN\|arnoovest':'8600'/);
  assert.match(app, /GN\|sannicolaovest':'11027'/);
  assert.match(app, /GN\|teanoovest':'10990'/);
  assert.match(app, /Cerca su Prezzi Benzina/);
  assert.match(app, /Apri su Prezzi Benzina/);
  assert.match(app, /target="_blank" rel="noopener noreferrer"/);
  assert.match(app, /function workbookAreaKey\(x\)/);

  const ctx = context();
  const mapStart = app.indexOf('const PREZZI_BENZINA_IDS=');
  const mapEnd = app.indexOf('\nlet S=load();', mapStart);
  assert.ok(mapStart >= 0 && mapEnd > mapStart, 'mappa PB presente');
  vm.runInContext(app.slice(mapStart, mapEnd), ctx);
  vm.runInContext(section('function workbookAreaKey(x)', 'function applyWorkbookMetadata(station,source=null)'), ctx);
  assert.equal(ctx.prezziBenzinaUrl({ name: 'Arno Ovest', dir: 'GN' }), 'https://www.prezzibenzina.it/distributori/8600');
  assert.equal(ctx.prezziBenzinaUrl({ name: 'San Nicola Ovest', dir: 'GN' }), 'https://www.prezzibenzina.it/distributori/11027');
  assert.equal(ctx.prezziBenzinaUrl({ name: 'Area non mappata', dir: 'GN' }), 'https://www.prezzibenzina.it/');
  assert.match(ctx.prezziBenzinaLinkHtml({ name: 'Area non mappata', dir: 'GN' }), /Cerca su Prezzi Benzina/);
});

test('tutte le aree preimpostate delle due tratte hanno un ID Prezzi Benzina diretto', () => {
  const ctx = context();
  const seedStart = app.indexOf('const SEED=');
  const seedEnd = app.indexOf('\nconst ROUTE_PROGRESS_MIGRATION=', seedStart);
  const mapStart = app.indexOf('const PREZZI_BENZINA_IDS=');
  const mapEnd = app.indexOf('\nlet S=load();', mapStart);
  assert.ok(seedStart >= 0 && seedEnd > seedStart, 'aree preimpostate presenti');
  assert.ok(mapStart >= 0 && mapEnd > mapStart, 'mappa PB presente');
  vm.runInContext(app.slice(seedStart, seedEnd), ctx);
  vm.runInContext(app.slice(mapStart, mapEnd), ctx);
  vm.runInContext(section('function workbookAreaKey(x)', 'function applyWorkbookMetadata(station,source=null)'), ctx);
  const seeded = vm.runInContext('SEED', ctx);
  const missing = seeded
    .filter(([dir, name]) => !/^https:\/\/www\.prezzibenzina\.it\/distributori\/\d+$/.test(ctx.prezziBenzinaUrl({ dir, name })))
    .map(([dir, name]) => `${dir}:${name}`);
  assert.equal(missing.length, 0, `ID PB mancanti: ${missing.join(', ')}`);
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


test('il pulsante Prezzi Benzina compare su lista tratta, anomalie e aree in attesa', () => {
  const start = app.indexOf("$('#list').innerHTML=a.map(x=>");
  const end = app.indexOf('const flagged=S.st.filter', start);
  assert.ok(start >= 0 && end > start, 'lista aree della tratta presente');
  const listTemplate = app.slice(start, end);
  assert.match(listTemplate, /prezziBenzinaLinkHtml\(x,'pb-link route-pb-link'\)/);
  const issueTemplate = app.slice(end, app.indexOf("$('#ign').innerHTML=", end));
  assert.match(issueTemplate, /actions.push\(prezziBenzinaLinkHtml\(x\)\)/);
  assert.match(issueTemplate, /\$\{prezziBenzinaLinkHtml\(x\)\}/);
  assert.match(app, /Cerca su Prezzi Benzina/);
  assert.doesNotMatch(listTemplate, /Collegamento Prezzi Benzina non disponibile/);
});

test('la stima benzina parte da un serbatoio da 50 L al 50% senza confonderla con il GPL', () => {
  const ctx = context({
    S: { set: { tankB: 50, levelB: 50, consB: 5.7, bRes: 80 }, trip: { bAuto: true, b: '' } },
    optNum: value => String(value ?? '').trim() === '' ? NaN : Number(String(value).replace(',', '.'))
  });
  vm.runInContext(section('const DEF=', '// ID Prezzi Benzina'), ctx);
  vm.runInContext(section('function estimatePetrolTank(', '/* ---------- scelta della prima sosta'), ctx);
  const estimate = ctx.estimatePetrolTank(ctx.S.set);
  assert.equal(estimate.tank, 50);
  assert.equal(estimate.levelPct, 50);
  assert.equal(estimate.litres, 25);
  assert.ok(Math.abs(estimate.rangeKm - 438.5964912) < 0.001);
  assert.equal(estimate.reserveKm, 80);
  const resolved = ctx.resolvePetrolRange('', { bAuto: true, b: '' }, ctx.S.set);
  const backup = ctx.petrolBackupSummary(resolved);
  assert.ok(Math.abs(backup.usableKm - 358.5964912) < 0.001);
});

test('un’autonomia benzina inserita manualmente prevale sulla stima del livello serbatoio', () => {
  const settings = { tankB: 50, levelB: 50, consB: 5.7, bRes: 80 };
  const ctx = context({
    S: { set: settings, trip: { bAuto: true, b: '' } },
    optNum: value => String(value ?? '').trim() === '' ? NaN : Number(String(value).replace(',', '.'))
  });
  vm.runInContext(section('const DEF=', '// ID Prezzi Benzina'), ctx);
  vm.runInContext(section('function estimatePetrolTank(', '/* ---------- scelta della prima sosta'), ctx);
  const resolved = ctx.resolvePetrolRange('180', { bAuto: true, b: '' }, settings);
  assert.equal(resolved.auto, false);
  assert.equal(resolved.km, 180);
  assert.ok(Math.abs(resolved.litres - 10.26) < 0.001);
  assert.equal(resolved.reserveKm, 80);
});

test('la stima automatica mantiene l’autonomia corrente finché il profilo non cambia', () => {
  const settings = { tankB: 50, levelB: 50, consB: 5.7, bRes: 80 };
  const ctx = context({
    S: { set: settings, trip: { bAuto: true, b: '300', bLevelPct: 50, bTankL: 50, bConsB: 5.7 } },
    optNum: value => String(value ?? '').trim() === '' ? NaN : Number(String(value).replace(',', '.'))
  });
  vm.runInContext(section('const DEF=', '// ID Prezzi Benzina'), ctx);
  vm.runInContext(section('function estimatePetrolTank(', '/* ---------- scelta della prima sosta'), ctx);
  const same = ctx.resolvePetrolRange('', ctx.S.trip, settings);
  assert.equal(same.auto, true);
  assert.equal(same.km, 300);
  const changed = ctx.resolvePetrolRange('', ctx.S.trip, { ...settings, levelB: 40 });
  assert.ok(Math.abs(changed.km - (20 * 100 / 5.7)) < 0.001);
});

test('le impostazioni fuori scala vengono riportate ai valori sicuri senza alterare quelle valide', () => {
  const ctx = context();
  vm.runInContext(section('const DEF=', '// ID Prezzi Benzina'), ctx);
  const safe = ctx.normalizeSettings({ cap: 47, cons: 100, res: -1, tankB: 120, levelB: 42, bRes: 80 });
  assert.equal(safe.cap, 47);
  assert.equal(safe.cons, 7.2);
  assert.equal(safe.res, 80);
  assert.equal(safe.tankB, 50);
  assert.equal(safe.levelB, 42);
  assert.equal(safe.bRes, 80);
});

test('la schermata Piano distingue la riserva GPL dal supporto benzina e segnala lo stato di sicurezza', () => {
  assert.match(app, /FINESTRA DI MARCIA PRIMA DELLA RISERVA GPL/);
  assert.match(app, /STATO GPL/);
  assert.match(app, /BENZINA DI SUPPORTO/);
  assert.match(app, /riserva benzina protetta/);
  assert.match(app, /La benzina è disponibile come supporto di emergenza/);
});

test('l’app espone backup completo, controllo integrità e modalità offline', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(app, /function exportFullBackup\(\)/);
  assert.match(app, /function runDataIntegrityCheck\(\)/);
  assert.match(html, /Esporta backup completo/);
  assert.match(html, /Controlla integrità dei dati/);
  assert.match(app, /OFFLINE · Prezzi e aree già salvati restano consultabili/);
});

test('il tema azzurro chiaro è coerente tra pagina, manifest e versione service worker', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(html, /--bg:#eaf5fb/);
  assert.match(html, /body\{font-size:16px/);
  assert.match(html, /fuel-gpl-label/);
  assert.match(html, /fuel-petrol-label/);
  assert.equal(manifest.background_color, '#eaf5fb');
  assert.equal(manifest.theme_color, '#dff2fc');
  const version = app.match(/APP_VERSION='([^']+)'/)?.[1];
  assert.ok(version);
  assert.match(sw, new RegExp(`gpl-v${version.replaceAll('.', '-')}`));
});

test('il pianificatore può usare la benzina come ponte verso una pompa GPL oltre la finestra GPL prudenziale', () => {
  const ctx = context({
    S: {
      set: { cons: 7.2, res: 80, cap: 49, pB: 1.9, consB: 5.7, bRes: 80, pen: 3, v: 100, pD: 0 },
      st: [{ id: 700, dir: 'GN', d: 300, gpl: 0.8, unavailable: false }]
    },
    routeTotal: () => 702.6,
    priceEligibleForPlanning: () => true,
    stationEtaWindow: () => false,
    depT: () => 0,
    avg: items => items.length ? items.reduce((sum, item) => sum + Number(item.gpl || 0), 0) / items.length : 0
  });
  vm.runInContext('const STEP=.5;', ctx);
  vm.runInContext(section('const CLOSURE_NOTICE_HOURS=', 'function conciseIssues'), ctx);
  vm.runInContext(section('function plan(o){', 'function median(values)'), ctx);
  const plan = ctx.plan({ dir: 'GN', pos: 0, g: 100, b: 500, m: 0.2, dep: 0 });
  assert.equal(plan.impossible, undefined);
  assert.equal(plan.stops[0].s.id, 700);
  assert.ok(plan.br > 0, 'il piano deve quantificare il supporto benzina necessario');
  assert.ok(plan.stops[0].arr >= 80, 'l’autonomia prevista all’arrivo deve includere la riserva GPL protetta');
  assert.ok(plan.stops[0].s.d > 100, 'la prima area può essere oltre l’autonomia GPL prudenziale solo con supporto benzina');
  assert.match(app, /PIANO ALTERNATIVO · SUPPORTO BENZINA/);
});

test('la proiezione del viaggio usa la benzina prima di consumare la riserva GPL protetta', () => {
  const ctx = context();
  vm.runInContext(section('function projectAfterRefuel(', '/* ---------- ottimizzatore'), ctx);
  const projected = ctx.projectAfterRefuel(
    { pos: 0, g: 390, b: 439 },
    { fuel: 'GPL', L: 0, inTrip: true, station: { d: 300 }, cons: 7.2, consB: 5.7, c: 1, m: 0.2, reserveG: 80 }
  );
  assert.equal(projected.g, 80);
  assert.equal(projected.b, 389);
  assert.equal(projected.travel, 300);
});

test('Arno Ovest ed Est vengono posizionate automaticamente sulle rispettive tratte', () => {
  const ctx = context({
    S: {
      st: [{ id: 'old-est', dir: 'NG', name: 'Arno Est', ramo: 'A1', km: 330.8, d: null, gpl: 0.815, ts: 100, src: 'MIMIT Osservaprezzi', priceOwner: 'imported', sourceTag: 'PB', pbId: '24615' }],
      ign: [{ id: 'old-ovest', dir: 'GN', name: 'IP - Arno (Reggello) Ovest', ramo: 'A1', km: 321.5, d: null, gpl: 0.929, ts: 200, src: 'inserito da te', priceOwner: 'user', sourceTag: 'PB', pbId: '8600', priceHistory: [{ price: 0.929, ts: 200, owner: 'user' }], requiresManualProgress: true }]
    }
  });
  vm.runInContext(section('function routeAreaNorm(', 'const OLD_TS='), ctx);
  vm.runInContext(section('function ensureArnoStations(', 'function init(){'), ctx);
  const changed = vm.runInContext('ensureArnoStations()', ctx);
  assert.equal(changed, true);
  const state = ctx.S;
  assert.equal(state.st.filter(x => /arno/i.test(x.name)).length, 2);
  assert.equal(state.ign.some(x => /arno/i.test(x.name)), false);
  const ovest = state.st.find(x => x.name === 'Arno Ovest');
  const est = state.st.find(x => x.name === 'Arno Est');
  assert.equal(ovest.dir, 'GN');
  assert.equal(ovest.km, 321.5);
  assert.equal(ovest.d, 261.1);
  assert.equal(ovest.pbId, '8600');
  assert.equal(ovest.gpl, 0.929);
  assert.equal(ovest.priceOwner, 'user');
  assert.equal(ovest.requiresManualProgress, false);
  assert.equal(est.dir, 'NG');
  assert.equal(est.km, 330.8);
  assert.equal(est.d, 431.2);
  assert.equal(est.pbId, '24615');
  assert.equal(est.gpl, 0.815);
  assert.equal(est.requiresManualProgress, false);
});

test('Arno è presente nei dati base con progressive coerenti e link PB diretti', () => {
  const seedStart = app.indexOf('const SEED=');
  const seedEnd = app.indexOf('const ROUTE_PROGRESS_MIGRATION=', seedStart);
  const seedBlock = app.slice(seedStart, seedEnd);
  assert.match(seedBlock, /\['GN','Arno Ovest','A1',321\.5,261\.1/);
  assert.match(seedBlock, /\['NG','Arno Est','A1',330\.8,431\.2/);
  assert.match(app, /'GN\|arnoovest':'8600'/);
  assert.match(app, /'NG\|arnoest':'24615'/);
  assert.match(app, /ensureArnoStations\(mergedState\)/);
});

test('Aree da verificare ignora stati personali e importazioni ormai coincidenti, ma conserva problemi reali', () => {
  const ctx = context({
    priceTooOldForPlanning: () => false,
    lastImportedPriceLabel: station => station.lastImported && !station.lastImported.same ? 'differenza' : ''
  });
  vm.runInContext(section('const CLOSURE_NOTICE_HOURS=', 'function conciseIssues'), ctx);
  vm.runInContext(section('function actionableImportIssues(', 'function mimitSnapshotAgeDays'), ctx);
  const samePersonal = { priceOwner: 'user', reviewStatus: 'manual', gpl: 0.989, ev: [], importIssues: ['Prezzo importato 0,989 €/L non applicato perché il tuo prezzo personale ha priorità.'], lastImported: { gpl: 0.989, same: true } };
  assert.equal(ctx.stationNeedsAttention ? ctx.stationNeedsAttention(samePersonal) : vm.runInContext('stationNeedsAttention(s)', Object.assign(ctx, { s: samePersonal })), false);
  assert.equal(ctx.actionableImportIssues(samePersonal).length, 0);
  const userOnly = { priceOwner: 'user', reviewStatus: 'confirmed', gpl: 0.899, ev: [], importIssues: [] };
  assert.equal(ctx.actionableImportIssues(userOnly).length, 0);
  const protectedDifference = { priceOwner: 'user', gpl: 0.948, ev: [], importIssues: ['Prezzo importato 0,959 €/L non applicato perché il tuo prezzo personale ha priorità.'], lastImported: { same: false, gpl: 0.959 } };
  assert.equal(ctx.actionableImportIssues(protectedDifference).length, 1);
  assert.equal(ctx.stationNeedsAttention ? ctx.stationNeedsAttention(protectedDifference) : true, true);
  const closureStart = new Date(Date.now() + 60 * 60 * 1000);
  const closureEnd = new Date(closureStart.getTime() + 12 * 60 * 60 * 1000);
  const localDay = value => `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
  const closure = { priceOwner: 'user', gpl: 0.899, closureUpdatedAt: Date.now(), ev: [[21, 0, 6, 0, localDay(closureStart), localDay(closureEnd)]], importIssues: ['CHIUSURA DIURNA PROGRAMMATA: chiusura futura di prova'] };
  assert.equal(ctx.actionableImportIssues(closure).length, 0);
  assert.equal(ctx.stationHasPriceIssue(closure), false);
  assert.equal(ctx.stationNeedsAttention(closure), true);
  assert.equal(ctx.stationHasPriceIssue(protectedDifference), true);
  const missingMimit = { priceOwner: 'user', gpl: 0.948, ev: [], importIssues: ['La lista attuale non riporta un prezzo GPL: mantenuto il tuo prezzo personale inserito o confermato.'] };
  assert.equal(ctx.actionableImportIssues(missingMimit).length, 1);
  assert.match(app, /function stationHasPriceIssue\(station\)/);
  assert.match(app, /if\(priceReview&&priceOK\(x\.gpl\)&&x\.priceOwner!=='user'\)actions\.push/);
});

test('l’importazione di Arno riconosce il nome con località tra parentesi e assegna la progressiva nota', () => {
  assert.match(app, /const arno=ARNO_ROUTE_POSITIONS\[`\$\{dir\}\|\$\{routeAreaNorm\(x\.name\)\}`\]/);
  assert.match(app, /const exact=pool\.filter\(t=>routeAreaNorm\(t\.name\)===routeAreaNorm\(x\.name\)\)/);
});
