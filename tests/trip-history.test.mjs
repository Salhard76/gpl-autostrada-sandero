import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = app.indexOf(start);
  assert.notEqual(a, -1, `sezione non trovata: ${start}`);
  const b = app.indexOf(end, a);
  assert.notEqual(b, -1, `fine sezione non trovata: ${end}`);
  return app.slice(a, b);
}
const emptyLearn = () => ({
  samples: { GPL: [], Benzina: [] }, fullAnchors: { GPL: null, Benzina: null },
  fuelSinceFull: { GPL: 0, Benzina: 0 }, dashboardSamples: [],
  manualOverride: { cons: false, consB: false, c: false }, comparisons: [], distanceChecks: []
});
function baseContext(extra = {}) {
  const calls = { save: 0, invalidate: 0, render: 0, removed: [] };
  const state = {
    trips: [
      { id: 'trip-one', date: '12/12/2026', dir: 'GN', actualKm: 700, actualSpend: 90, archivedAt: 100 },
      { id: 'trip-two', date: '13/12/2026', dir: 'NG', actualKm: 710, actualSpend: 95, archivedAt: 200 }
    ],
    deletedTripIds: [], log: [{ t: 10, k: 'r' }], rd: [{ t: 11 }],
    learn: { ...emptyLearn(), samples: { GPL: [{ t: 20, cons: 7.5 }], Benzina: [{ t: 21, cons: 5.8 }] }, manualOverride: { cons: true, consB: false, c: false } },
    set: { cons: 7.8, consB: 6.1, c: 1.08 },
    trip: { dir: 'GN', pos: 100, g: 250, b: 200, m: .2, bAuto: false, initialEstimate: { at: 1 }, lastPlan: { at: 2 } }
  };
  const actualState = extra.S || state;
  const ctx = vm.createContext({
    S: actualState, DEF: { cons: 7.2, consB: 5.7, c: 1 }, EMPTY_LEARN: emptyLearn,
    KEY: 'test-key', Date, Math, Number, String, Array, Set, JSON,
    localStorage: { removeItem: key => calls.removed.push(key) },
    confirm: () => true, alert: () => {},
    save: () => { calls.save++; }, invalidatePlan: () => { calls.invalidate++; }, render: () => { calls.render++; },
    isJourneyInProgress: () => false, clearPlanDrafts: () => {},
    $: () => ({ value: '' }), tab: () => {},
    ...extra
  });
  return { ctx, state: actualState, calls };
}

test('eliminare un viaggio rimuove il singolo archivio, crea tombstone cloud e azzera apprendimento automatico', () => {
  const { ctx, state, calls } = baseContext();
  vm.runInContext(section('function tripArchiveId(', 'function persistLocal('), ctx);
  assert.equal(vm.runInContext('deleteArchivedTrip(0)', ctx), true);
  assert.equal(state.trips.length, 1);
  assert.equal(state.trips[0].id, 'trip-two');
  assert.ok(state.deletedTripIds.includes('trip-one'));
  assert.equal(state.deletedTripIds.length, 2, 'salva anche la chiave canonica per bloccare copie cloud migrate');
  assert.equal(state.learn.samples.GPL.length, 0);
  assert.equal(state.learn.samples.Benzina.length, 0);
  assert.equal(state.set.cons, 7.8, 'l’override GPL manuale deve restare');
  assert.equal(state.set.consB, 5.7, 'il consumo benzina appreso viene riportato al default');
  assert.equal(state.set.c, 1, 'il fattore cruscotto appreso viene riportato al default');
  assert.ok(state.learningResetAt > 0);
  assert.equal(calls.save, 1);
  assert.equal(calls.invalidate, 1);
  assert.ok(calls.removed.includes('test-key.backup-before-cloud'));
});


test('la cancellazione di un archivio legacy resta efficace quando Firebase restituisce lo stesso viaggio con un ID migrato', () => {
  const legacyTrip = { id: 'trip-legacy-index-0', date: '12/12/2026', dir: 'GN', routeKm: 702.6, actualKm: 700, actualSpend: 90, archivedAt: 1700000000000 };
  const { ctx, state } = baseContext({ S: {
    trips: [legacyTrip], deletedTripIds: [], log: [], rd: [], learn: emptyLearn(),
    set: { cons: 7.8, consB: 6.1, c: 1.08 }, trip: { dir: 'GN', pos: 0 },
    learningResetAt: 0, travelDataResetAt: 0, clearAllTripHistoryAt: 0, st: [], ign: []
  },
  cloudArray: value => Array.isArray(value) ? value : [],
  cloudClone: value => value == null ? value : JSON.parse(JSON.stringify(value)),
  cloudUnion: (a, b, key) => { const out = [], seen = new Set(); for (const item of [...(Array.isArray(a)?a:[]), ...(Array.isArray(b)?b:[])]) { const k = key(item); if (!seen.has(k)) { seen.add(k); out.push(JSON.parse(JSON.stringify(item))); } } return out; },
  cloudMergeStations: () => [], correctKnownRoutePosition: () => {}, migrateTripPosition: () => {},
  normalizeSettings: value => value
  });
  vm.runInContext(section('function tripArchiveId(', 'function persistLocal('), ctx);
  vm.runInContext(section('function cloudMergeLearning(', 'function cloudBackupLocal('), ctx);
  assert.equal(vm.runInContext('deleteArchivedTrip(0)', ctx), true);
  const merged = vm.runInContext(`cloudMergeState(
    {vehicle:'test',set:{res:80},trip:{dir:'GN'},st:[],ign:[],trips:[],deletedTripIds:S.deletedTripIds,clearAllTripHistoryAt:0,learningResetAt:S.learningResetAt,travelDataResetAt:0,learn:EMPTY_LEARN()},
    {vehicle:'test',set:{res:80},trip:{dir:'GN'},st:[],ign:[],trips:[{...${JSON.stringify(legacyTrip)},id:tripArchiveId(${JSON.stringify(legacyTrip)})}],deletedTripIds:[],clearAllTripHistoryAt:0,learningResetAt:0,travelDataResetAt:0,learn:EMPTY_LEARN()},
    true
  )`, ctx);
  assert.equal(merged.trips.length, 0, 'la copia cloud con ID canonico non deve far riapparire il viaggio eliminato');
});

test('annullare il viaggio attivo senza archiviarlo azzera log, rifornimenti e campioni appresi', () => {
  const { ctx, state, calls } = baseContext({ isJourneyInProgress: () => true });
  vm.runInContext(section('function tripArchiveId(', 'function persistLocal('), ctx);
  assert.equal(vm.runInContext('cancelActiveTrip()', ctx), true);
  assert.equal(state.trips.length, 2, 'gli archivi precedenti restano');
  assert.equal(state.log.length, 0);
  assert.equal(state.rd.length, 0);
  assert.equal(state.trip.pos, 0);
  assert.equal(state.trip.g, '');
  assert.equal(state.trip.b, '');
  assert.equal(state.trip.initialEstimate, null);
  assert.equal(state.learn.samples.GPL.length, 0);
  assert.equal(state.learn.samples.Benzina.length, 0);
  assert.ok(state.travelDataResetAt > 0);
  assert.ok(state.learningResetAt >= state.travelDataResetAt);
  assert.equal(calls.save, 1);
});

test('l’ID di un vecchio viaggio è deterministico e non dipende dall’indice nell’array', () => {
  const { ctx } = baseContext();
  vm.runInContext(section('function tripArchiveId(', 'function persistLocal('), ctx);
  const idA = vm.runInContext("tripArchiveId({date:'12/12/2026',dir:'GN',routeKm:702.6,actualKm:700,actualSpend:90},0)", ctx);
  const idB = vm.runInContext("tripArchiveId({date:'12/12/2026',dir:'GN',routeKm:702.6,actualKm:700,actualSpend:90},7)", ctx);
  assert.equal(idA, idB);
});

test('Arno Est viene spostata tra le aree da completare e non usa il km autostradale come progressiva', () => {
  const { ctx, state } = baseContext({
    S: { st: [{ id: 33, dir: 'GN', name: 'Arno Est', ramo: 'A1', km: 330.8, d: 321.5, gpl: .815, priceOwner: 'imported' }], ign: [] },
    nk: value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
    pendingAreaKey: x => `${x.dir}|${x.name}|${x.km}`,
    routeTotal: () => 710.7, hasNum: value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value))
  });
  vm.runInContext(section('function ensureArnoEstPending()', '\nfunction init()'), ctx);
  assert.equal(vm.runInContext('ensureArnoEstPending()', ctx), true);
  const pending = vm.runInContext('S.ign[0]', ctx);
  assert.equal(state.st.length, 0);
  assert.equal(pending.dir, 'NG');
  assert.equal(pending.km, 330.8);
  assert.equal(pending.d, null);
  assert.equal(pending.pbId, '24615');
  assert.equal(pending.requiresManualProgress, true);
});

test('migrazione Arno Est persiste la modifica prima dell’inizializzazione della UI', () => {
  assert.match(app, /if\(ensureArnoEstPending\(\)\)persistLocal\(false,false\);\s*init\(\);/);
});

test('cloud join assegna ID stabili anche ai viaggi archiviati prima della migrazione', () => {
  assert.match(app, /trips:cloudArray\(r\.trips\)\.map\(\(x,i\)=>\(\{\.\.\.x,id:x\.id\|\|tripArchiveId\(x,i\)\}\)\)/);
  assert.match(app, /const remoteTrips=cloudArray\(r\.trips\)\.map\(\(x,i\)=>\(\{\.\.\.x,id:x\.id\|\|tripArchiveId\(x,i\)\}\)\)/);
  assert.match(app, /deletedTripIds/);
  assert.match(app, /clearAllTripHistoryAt/);
});

test('la fusione Firebase non ripristina log, campioni o viaggi già cancellati anche a reset timestamp uguali', () => {
  const ctx = vm.createContext({
    Date, Math, Number, String, Array, Set, Map, JSON,
    VEHICLE_ID: 'test-vehicle', DEF: { cons: 7.2, consB: 5.7, c: 1, res: 80 }, EMPTY_LEARN: emptyLearn,
    cloudArray: value => Array.isArray(value) ? value : [],
    cloudClone: value => value == null ? value : JSON.parse(JSON.stringify(value)),
    cloudUnion: (a, b, key) => {
      const out = [], seen = new Set();
      for (const item of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
        const k = key(item); if (!seen.has(k)) { seen.add(k); out.push(JSON.parse(JSON.stringify(item))); }
      }
      return out;
    },
    cloudMergeStations: () => [], correctKnownRoutePosition: () => {}, migrateTripPosition: () => {},
    normalizeSettings: value => value,
  });
  vm.runInContext(section('function tripArchiveId(', 'function persistLocal('), ctx);
  vm.runInContext(section('function cloudMergeLearning(', 'function cloudBackupLocal('), ctx);
  const merged = vm.runInContext(`cloudMergeState(
    { vehicle:'test', set:{res:80}, trip:{dir:'GN',pos:0}, st:[], ign:[], travelDataResetAt:100, learningResetAt:100,
      log:[{t:90,id:'old-local'},{t:120,id:'new-local'}], rd:[{t:91,key:'old-local'},{t:121,key:'new-local'}],
      learn:{...EMPTY_LEARN(),samples:{GPL:[{t:90,cons:7},{t:130,cons:8}],Benzina:[{t:131,cons:6}]},dashboardSamples:[{t:95},{t:132}],comparisons:[{t:96},{t:133}],distanceChecks:[{t:97},{t:134}]},
      trips:[{id:'deleted-trip',archivedAt:80},{id:'keep-trip',archivedAt:150}],deletedTripIds:['deleted-trip'],clearAllTripHistoryAt:0},
    { vehicle:'test', set:{res:80}, trip:{dir:'GN',pos:0}, st:[], ign:[], travelDataResetAt:100, learningResetAt:100,
      log:[{t:89,id:'old-remote'},{t:125,id:'new-remote'}], rd:[{t:92,key:'old-remote'},{t:126,key:'new-remote'}],
      learn:{...EMPTY_LEARN(),samples:{GPL:[{t:88,cons:7.1},{t:135,cons:7.9}],Benzina:[]},dashboardSamples:[{t:94},{t:136}],comparisons:[],distanceChecks:[]},
      trips:[{id:'deleted-trip',archivedAt:80},{id:'keep-trip',archivedAt:150}],deletedTripIds:[],clearAllTripHistoryAt:0},
    true
  )`, ctx);
  assert.deepEqual(merged.log.map(x => x.id).sort(), ['new-local', 'new-remote']);
  assert.deepEqual(merged.rd.map(x => x.key).sort(), ['new-local', 'new-remote']);
  assert.deepEqual(merged.learn.samples.GPL.map(x => x.t).sort((a,b)=>a-b), [130,135]);
  assert.deepEqual(merged.learn.dashboardSamples.map(x => x.t).sort((a,b)=>a-b), [132,136]);
  assert.deepEqual(merged.trips.map(x => x.id), ['keep-trip']);
});
