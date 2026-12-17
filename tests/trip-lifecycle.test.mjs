import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
function extract(start, end) {
  const a = app.indexOf(start);
  assert.notEqual(a, -1, `inizio sezione non trovato: ${start}`);
  const b = app.indexOf(end, a);
  assert.notEqual(b, -1, `fine sezione non trovata: ${end}`);
  return app.slice(a, b);
}

test('la versione applicazione, motore, fallback e cache Service Worker sono allineati a 2.21.3', () => {
  assert.match(app, /const APP_VERSION='2\.21\.3'/);
  assert.match(html, /id="appVersion">Avvio…/);
  assert.match(sw, /const CACHE_NAME='gpl-v2-21-3'/);
  assert.match(html, /app\.js\?v=2\.21\.3/);
  assert.match(html, /window\.__gplBootError=showBootError/);
  assert.match(html, /document\.querySelectorAll\('nav button'\)\.forEach/);
  assert.match(app, /function bindNavigationSafely\(\)/);
});

test('calcolare o aggiornare il piano non avvia il viaggio e conserva una anteprima', () => {
  const calc = extract('function calc(){', 'function mapsDirectionsUrl(');
  const show = extract('function show(){', 'function renderTripLifecycle(){');
  assert.match(calc, /if\(!isJourneyInProgress\(\)\).*t\.planDepartureAt=/s);
  assert.doesNotMatch(calc, /activateJourneyState\(/);
  assert.match(show, /else\{S\.trip\.planPreview=snapshot;S\.trip\.initialEstimate=null;\}/);
  assert.match(html, /id="go">Calcola \/ aggiorna il piano/);
  assert.match(html, /id="startTrip"[^>]*>▶ Avvia il viaggio/);
});

test('un piano pronto passa a viaggio attivo soltanto tramite la transizione esplicita', () => {
  const lifecycle = extract('function isJourneyInProgress(', 'function shouldDeferCloudSync(');
  const activation = extract('function activateJourneyState(', 'function startJourney(');
  const ctx = vm.createContext({ Number, Math });
  vm.runInContext(lifecycle + activation, ctx);
  const trip = {
    status: 'planned', g: 390, planPreview: { routeKm: 702.6, averageSpeedKmh: 90, dir: 'GN', g: 390 },
    initialEstimate: null
  };
  assert.equal(vm.runInContext('isJourneyInProgress({trip,log:[]})', vm.createContext({ ...ctx, trip })), false);
  assert.equal(vm.runInContext('isJourneyInProgress({trip,log:[{inTrip:false}]})', vm.createContext({ ...ctx, trip })), false, 'un rifornimento pre-partenza non attiva il viaggio');
  const started = vm.runInContext('activateJourneyState(trip,{v:90},1000)', vm.createContext({ ...ctx, trip }));
  assert.equal(started, true);
  assert.equal(trip.status, 'active');
  assert.equal(trip.startedAt, 1000);
  assert.equal(trip.departureAt, 1000);
  assert.equal(trip.planPreview, null);
  assert.equal(trip.expectedDriveMinutes, 468);
  assert.equal(trip.initialEstimate.at, 1000);
  assert.equal(vm.runInContext('isJourneyInProgress({trip,log:[]})', vm.createContext({ ...ctx, trip })), true);
});

test('il comando Avvia viaggio richiede un piano pronto e una conferma esplicita', () => {
  const start = extract('function startJourney(){', 'function updateRegPrice(){');
  assert.match(start, /if\(!trip\.planPreview\|\|!\(Number\(trip\.g\)>0\)\)/);
  assert.match(start, /if\(!confirm\('Avviare il viaggio adesso\?/);
  assert.match(start, /activateJourneyState\(trip,S\.set,now\)/);
  assert.match(start, /save\(\);render\(\);tab\('piano'\);renderTripLifecycle\(\)/);
});

test('il rifornimento Prima della partenza viene registrato separatamente e non avvia il viaggio', () => {
  assert.match(app, /requestedInTrip=\$\('#rt'\)\.value==='v',inTrip=isJourneyInProgress\(\)/);
  assert.match(app, /inTrip,phase:inTrip\?'journey':'pre-departure'/);
  const refuelHandler = extract("$('#rs').onclick=()=>{", "$('#end').onclick=()=>{");
  assert.match(refuelHandler, /if\(inTrip&&arrivalG>0\)/);
  assert.match(refuelHandler, /if\(inTrip&&Number\.isFinite\(\+num\(\$\('#rg'\)\.value\)\)/);
  assert.match(app, /Rifornimento registrato prima della partenza: non avvia il viaggio/);
  assert.match(app, /const allLogs=Array\.isArray\(S\.log\)\?S\.log:\[\],L=allLogs\.filter\(x=>x\.inTrip!==false\),preDepartureLogs=allLogs\.filter\(x=>x\.inTrip===false\)/);
});

test('la chiusura del viaggio è disponibile soltanto per una sessione attiva', () => {
  const end = extract("$('#end').onclick=()=>{", "$('#csv').onclick=");
  assert.match(end, /if\(!isJourneyInProgress\(\)\)\{alert\('Non c’è un viaggio attivo/);
  assert.match(end, /activeLogs=S\.log\.filter\(x=>x\.inTrip!==false\)/);
  assert.match(end, /preDepartureLogs=S\.log\.filter\(x=>x\.inTrip===false\)/);
  assert.match(end, /S\.trip\.status='planned'/);
});

test('la migrazione conserva sessioni legacy con evidenza di viaggio e trasforma il solo piano in anteprima', () => {
  const migration = extract('const savedLog=Array.isArray(j.log)?j.log:[];', 'const learn={...EMPTY_LEARN()');
  assert.match(migration, /legacyHasTravelEvidence=Number\(trip\.pos\)>0\|\|savedLog\.some\(x=>x\?\.inTrip!==false\)/);
  assert.match(migration, /trip\.status=legacyHasTravelEvidence\?'active':'planned'/);
  assert.match(migration, /trip\.planPreview=trip\.planPreview\|\|trip\.initialEstimate\|\|null/);
  assert.match(migration, /if\(trip\.status==='planned'\)\{trip\.startedAt=null;trip\.initialEstimate=null;\}/);
});

test('dopo una modifica ai dati del Piano il pulsante Avvia resta disabilitato finché non si ricalcola', () => {
  assert.match(app, /function markPlanDraft\(id\)\{const el=\$\('#'\+id\);if\(el\)el\.dataset\.dirty='1';renderTripLifecycle\(\);\}/);
  assert.match(app, /pendingEdits=PLAN_DRAFT_IDS\.some\(id=>\$\('#'\+id\)\?\.dataset\.dirty==='1'\)/);
  const start = extract('function startJourney(){', 'function updateRegPrice(){');
  assert.match(start, /PLAN_DRAFT_IDS\.some\(id=>\$\('#'\+id\)\?\.dataset\.dirty==='1'\)/);
  assert.match(start, /Calcola \/ aggiorna il piano.*prima di avviare il viaggio/);
});
