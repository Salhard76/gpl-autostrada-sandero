import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function extract(start, end) {
  const a = app.indexOf(start);
  assert.notEqual(a, -1, `inizio sezione non trovato: ${start}`);
  const b = app.indexOf(end, a);
  assert.notEqual(b, -1, `fine sezione non trovata: ${end}`);
  return app.slice(a, b);
}
function surveyContext() {
  const ctx = vm.createContext({
    Date, Math, Number, String, Array, Object, Set, JSON,
    S: { set: { v: 100 }, trips: [] }, DEF: { v: 100 },
    routeTotal: dir => dir === 'GN' ? 702.6 : 710.7,
    median: values => { const a = [...values].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; }
  });
  vm.runInContext(extract('function parseDuration(', 'function summarizeTrip('), ctx);
  return ctx;
}

test('la previsione Waze/Maps viene confrontata con il tempo di marcia, separando le soste', () => {
  const ctx = surveyContext();
  const start = Date.UTC(2026, 11, 12, 6, 0);
  const noDelay = vm.runInContext(`assessTripDelay({dir:'GN',actualKm:300},{departureAt:${start},arrivalAt:${start + 360 * 60000},stopMinutes:60,expectedDriveMinutes:300})`, ctx);
  assert.equal(noDelay.actualDriveMinutes, 300);
  assert.equal(noDelay.overMinutes, 0);
  assert.equal(noDelay.delayed, false);
  const delayed = vm.runInContext(`assessTripDelay({dir:'GN',actualKm:300},{departureAt:${start},arrivalAt:${start + 420 * 60000},stopMinutes:60,expectedDriveMinutes:300})`, ctx);
  assert.equal(delayed.actualDriveMinutes, 360);
  assert.equal(delayed.overMinutes, 60);
  assert.equal(delayed.delayed, true);
});

test('la revisione degli orari non riutilizza partenza/arrivo obsoleti quando il questionario li svuota', () => {
  const ctx = surveyContext();
  const start = Date.UTC(2026, 11, 12, 6, 0);
  const result = vm.runInContext(`assessTripDelay({dir:'GN',actualKm:300,departureAt:${start},arrivalAt:${start + 300 * 60000},elapsedMinutes:500},{departureAt:null,arrivalAt:null,stopMinutes:null,expectedDriveMinutes:null})`, ctx);
  assert.equal(result.elapsedMinutes, 500, 'usa il tempo totale archiviato, non gli orari precedenti');
});

test('una tratta lunga oltre 8 ore richiede una verifica anche senza previsione Waze', () => {
  const ctx = surveyContext();
  const result = vm.runInContext(`assessTripDelay({dir:'NG',actualKm:710,elapsedMinutes:490},{departureAt:null,arrivalAt:null,stopMinutes:null,expectedDriveMinutes:null})`, ctx);
  assert.equal(result.longRouteReview, true);
  assert.equal(result.delayed, true);
});

test('le condizioni abituali possono essere riprese, ma imprevisti e previsione del navigatore non passano al viaggio successivo', () => {
  const ctx = surveyContext();
  ctx.S.trips = [{ survey: { climate:'yes', occupants:4, luggage:'full', stops:2, stopMinutes:45, expectedDriveMinutes:430, delayCauses:['traffic'], delayNote:'coda', departureAt:1, arrivalAt:2, savedAt:3 } }];
  vm.runInContext(`function surveyIsComplete(s){return !!s&&['yes','no','partial'].includes(s.climate)&&Number.isInteger(Number(s.occupants))&&Number(s.occupants)>=1&&Number(s.occupants)<=5&&['light','normal','full'].includes(s.luggage)&&Number.isInteger(Number(s.stops))&&Number(s.stops)>=0&&s.stopMinutes!==null&&s.stopMinutes!==undefined&&Number.isFinite(Number(s.stopMinutes))&&Number(s.stopMinutes)>=0&&Number(s.departureAt)>0&&Number(s.arrivalAt)>Number(s.departureAt)};` + extract('function lastTripSurveyDefaults(', 'function surveyFormValues('), ctx);
  const defaults = vm.runInContext('lastTripSurveyDefaults()', ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(defaults)), { climate:'yes', occupants:4, luggage:'full', stops:2, stopMinutes:45 });
  assert.equal('delayCauses' in defaults, false);
  assert.equal('expectedDriveMinutes' in defaults, false);
});

test('una bozza questionario viene salvata sullo stesso viaggio e può essere recuperata senza creare duplicati', () => {
  const values = {
    surveyTripId:{value:'trip-1'}, surveyClimate:{value:'partial'}, surveyOccupants:{value:'4'}, surveyLuggage:{value:'full'},
    surveyStops:{value:'2'}, surveyStopMinutes:{value:'45'}, surveyExpectedDrive:{value:'07:15'},
    surveyDeparture:{value:'2026-12-12T06:00'}, surveyArrival:{value:'2026-12-12T14:00'}, surveyDelayNote:{value:'coda in A1'}
  };
  const checked = [{value:'traffic'}];
  const trip = { id:'trip-1', dir:'GN' };
  let persisted = 0;
  const ctx = vm.createContext({
    Date, Math, Number, String, Array, Object, JSON,
    S:{trips:[trip]}, surveyDraftDirty:true,
    $:selector => values[selector.replace(/^#/, '')] || null,
    $$:selector => selector === '[data-delay-cause]:checked' ? checked : [],
    optNum:value => String(value ?? '').trim()==='' ? NaN : Number(value),
    parseDuration:value => { const m=String(value??'').match(/^(\d{1,3}):([0-5]\d)$/); return m ? Number(m[1])*60+Number(m[2]) : (String(value??'').trim()?NaN:null); },
    parseLocalDateTime:value => value ? new Date(value).getTime() : null,
    tripArchiveId:()=>'trip-1', persistLocal:(modified,cloud)=>{persisted++;assert.equal(modified,true);assert.equal(cloud,false);return true;}
  });
  vm.runInContext(extract('function surveyFormValues(', 'function updateTripSurveyPreview('), ctx);
  assert.equal(vm.runInContext('saveTripSurveyDraft()', ctx), true);
  assert.equal(persisted, 1);
  assert.equal(trip.surveyDraft.climate, 'partial');
  assert.equal(trip.surveyDraft.expectedDriveMinutes, 435);
  assert.deepEqual(JSON.parse(JSON.stringify(trip.surveyDraft.delayCauses)), ['traffic']);
  assert.ok(trip.surveyDraftUpdatedAt > 0);
  assert.equal(ctx.surveyDraftDirty, false);
  assert.equal(ctx.S.trips.length, 1, 'la bozza non crea un secondo viaggio');
});

test('la bozza più recente prevale nel merge cloud, ma non diventa questionario definitivo', () => {
  const section = extract('function cloudFreshness(', 'function cloudUnion(');
  const ctx = vm.createContext({ Number });
  vm.runInContext(section, ctx);
  assert.equal(vm.runInContext('cloudFreshness({surveyDraftUpdatedAt:200,surveyUpdatedAt:150})', ctx), 200);
  assert.equal(vm.runInContext('cloudFreshness({surveyUpdatedAt:250,surveyDraftUpdatedAt:200})', ctx), 250);
});

test('il modulo consente di riprendere la bozza, salvarla esplicitamente e chiuderlo senza perdere i campi', () => {
  assert.match(app, /const survey=hasDraft\?trip\.surveyDraft:hasSavedSurvey\?trip\.survey:defaults/);
  assert.match(app, /trip\.surveyDraftUpdatedAt=trip\.surveyDraft\.savedAt/);
  assert.match(app, /if\(trip\?\.surveyDraft\)scheduleCloudSync\(400\)/);
  assert.match(app, /trip\.surveyDraft=null;trip\.surveyDraftUpdatedAt=0;trip\.surveyDraftClearedAt=survey\.savedAt/);
  assert.match(app, /tripSurveyCancelBottom.*closeSurvey/);
  assert.match(app, /const status=x\.surveyDraft\?'Bozza salvata/);
  assert.match(html, /id="tripSurveyCancelBottom"/);
  assert.match(html, /Chiudi e continua dopo/);
});

test('i ritardi senza anomalia vengono esclusi dalle cause registrate', () => {
  assert.match(app, /if\(!delayAssessment\.delayed\)\{survey\.delayCauses=\[\];survey\.delayNote=''\}/);
  assert.match(app, /if\(el\.checked&&el\.value==='none'\)[\s\S]*?other\.checked=false/);
});

test('le cinque schede principali mostrano un’icona funzionale', () => {
  const nav = html.match(/<nav[^>]*>[\s\S]*?<\/nav>/)?.[0] || '';
  for (const emoji of ['🧭','⛽','🧾','🚗','📊']) assert.ok(nav.includes(emoji), `icona mancante: ${emoji}`);
});


test('una bozza questionario viene cancellata in modo esplicito quando il modulo è salvato', () => {
  const save = extract('function saveTripSurvey(){', 'function regView(){');
  assert.match(save, /trip\.surveyDraft=null;trip\.surveyDraftUpdatedAt=0;trip\.surveyDraftClearedAt=survey\.savedAt/);
  const merge = extract('function cloudFreshness(', 'function cloudStationKey(');
  const ctx = vm.createContext({ Number, Math, String, Array, Map, Set, JSON, cloudArray:v=>Array.isArray(v)?v:[], cloudClone:v=>v==null?v:JSON.parse(JSON.stringify(v)) });
  vm.runInContext(merge, ctx);
  const joined = vm.runInContext(`cloudUnion(
    [{id:'trip-1',surveyDraft:{climate:'yes'},surveyDraftUpdatedAt:100,surveyUpdatedAt:90}],
    [{id:'trip-1',survey:{climate:'no'},surveyUpdatedAt:120,surveyDraft:null,surveyDraftUpdatedAt:0,surveyDraftClearedAt:120}],
    x=>x.id
  )[0]`, ctx);
  assert.equal(joined.survey.climate, 'no');
  assert.equal(joined.surveyDraft, null, 'una vecchia bozza cloud non deve riapparire dopo il salvataggio definitivo');
});

test('l’apprendimento descrittivo distingue fasce di occupanti e bagagli', () => {
  const ctx = surveyContext();
  const surveyFn = extract('function tripConditionInsights(', 'function surveyIsComplete(');
  vm.runInContext(surveyFn, ctx);
  const sample = [
    {gplConsumption:8.1,survey:{climate:'yes',occupants:4,luggage:'full'}},
    {gplConsumption:8.3,survey:{climate:'yes',occupants:5,luggage:'full'}},
    {gplConsumption:8.2,survey:{climate:'yes',occupants:4,luggage:'full'}},
    {gplConsumption:7.7,survey:{climate:'no',occupants:2,luggage:'light'}}
  ];
  sample[0].survey.stops=2;sample[0].survey.stopMinutes=45;
  sample[1].survey.stops=1;sample[1].survey.stopMinutes=20;
  sample[2].survey.stops=2;sample[2].survey.stopMinutes=55;
  sample[3].survey.stops=0;sample[3].survey.stopMinutes=0;
  const groups = vm.runInContext(`tripConditionInsights(${JSON.stringify(sample)})`, ctx).map(x=>x.key);
  assert.ok(groups.includes('clima-si'));
  assert.ok(groups.includes('4plus'));
  assert.ok(groups.includes('bagagli-pieni'));
  assert.ok(groups.includes('1-2'));
  assert.ok(groups.includes('soste-2'));
  assert.ok(groups.includes('soste-min-31-60'));
});

test('le cause dei ritardi vengono conteggiate solo per viaggi confermati oltre previsione', () => {
  const ctx=vm.createContext({Array,Object});
  vm.runInContext(extract('function tripDelayInsights(', 'function surveyIsComplete('),ctx);
  const sample=[
    {survey:{delayCauses:['traffic','works']},delayAssessment:{delayed:true}},
    {survey:{delayCauses:['traffic']},delayAssessment:{delayed:true}},
    {survey:{delayCauses:['vehicle']},delayAssessment:{delayed:false}},
    {survey:{delayCauses:['none']},delayAssessment:{delayed:true}}
  ];
  const result=vm.runInContext(`tripDelayInsights(${JSON.stringify(sample)})`,ctx);
  assert.equal(result.delayedTrips,3);
  assert.deepEqual(JSON.parse(JSON.stringify(result.causes)),[
    {key:'traffic',label:'Traffico / code',count:2},
    {key:'works',label:'Lavori / chiusure',count:1}
  ]);
});


test('il riepilogo mostra conteggi dei ritardi senza confonderli con consumi o diagnosi', () => {
  assert.match(app, /const contextual=tripConditionInsights\(trips\),delayInsights=tripDelayInsights\(trips\)/);
  assert.match(app, /Viaggi oltre previsione:/);
  assert.match(app, /Le cause sono dichiarazioni dell’utente, non diagnosi automatiche/);
});

test('una bozza resta marcata come non salvata se la memoria locale è piena', () => {
  const values = {
    surveyTripId:{value:'trip-1'}, surveyClimate:{value:'yes'}, surveyOccupants:{value:'4'}, surveyLuggage:{value:'normal'},
    surveyStops:{value:'2'}, surveyStopMinutes:{value:'40'}, surveyExpectedDrive:{value:''},
    surveyDeparture:{value:''}, surveyArrival:{value:''}, surveyDelayNote:{value:''}
  };
  const ctx = vm.createContext({
    Date, Math, Number, String, Array, Object, JSON,
    S:{trips:[{id:'trip-1'}]}, surveyDraftDirty:true,
    $:selector=>values[selector.replace(/^#/,'')]||null, $$:()=>[],
    optNum:value=>String(value??'').trim()===''?NaN:Number(value),
    parseDuration:value=>String(value??'').trim()===''?null:NaN,
    parseLocalDateTime:value=>value?new Date(value).getTime():null,
    tripArchiveId:()=>'trip-1',persistLocal:()=>false
  });
  vm.runInContext(extract('function surveyFormValues(', 'function updateTripSurveyPreview('), ctx);
  assert.equal(vm.runInContext('saveTripSurveyDraft()', ctx), false);
  assert.equal(ctx.surveyDraftDirty, true, 'la bozza deve poter essere ritentata quando la memoria torna disponibile');
});


test('una risposta senza numero di soste non viene classificata come questionario completo', () => {
  const fn = extract('function surveyIsComplete(', 'function summarizeTrip(');
  const ctx = vm.createContext({ Number });
  vm.runInContext(fn, ctx);
  const survey = { climate:'yes',occupants:4,luggage:'normal',stops:null,stopMinutes:30,departureAt:1000,arrivalAt:2000 };
  assert.equal(vm.runInContext(`surveyIsComplete(${JSON.stringify(survey)})`, ctx), false);
  assert.match(app, /survey\.stops!==null&&survey\.stops!==undefined/);
});


test('la compilazione del questionario non cancella un tempo di guida già inserito alla chiusura del viaggio', () => {
  const save = extract('function saveTripSurvey(){', 'function regView(){');
  assert.match(save, /const keepManualDrivingMinutes=trip\.drivingMinutesSource==='end-form'/);
  assert.match(save, /else if\(keepManualDrivingMinutes\)\{trip\.drivingMinutes=previousDrivingMinutes/);
  assert.match(app, /summary\.drivingMinutesSource=drivingMinutes!==null\?'end-form':''/);
});
