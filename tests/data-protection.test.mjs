import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
function section(start, end) {
  const a = app.indexOf(start);
  assert.notEqual(a, -1, `inizio sezione non trovato: ${start}`);
  const b = app.indexOf(end, a);
  assert.notEqual(b, -1, `fine sezione non trovata: ${end}`);
  return app.slice(a, b);
}

class MemoryStorage {
  constructor(entries = {}) { this.values = new Map(Object.entries(entries)); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

test('lo stato locale ha versione esplicita e conserva un backup prima della migrazione', () => {
  assert.match(app, /const STATE_SCHEMA_VERSION=2/);
  assert.match(app, /schemaVersion:STATE_SCHEMA_VERSION/);
  assert.match(app, /backup\.schema\.v\$\{schemaFrom\}/);
  assert.match(app, /localStorage\.setItem\(activeSchemaStorageKey,String\(STATE_SCHEMA_VERSION\)\)/);
  assert.match(app, /schemaFrom>STATE_SCHEMA_VERSION/);
});

test('un localStorage corrotto viene recuperato da una copia valida senza perdere l’originale', () => {
  const storage = new MemoryStorage({
    'gplapp.account.A.state.v2': '{corrotto',
    'gplapp.account.A.state.v2.backup-before-cloud': JSON.stringify({ schemaVersion: 2, st: [{ name: 'Riviera Sud' }] })
  });
  const ctx = vm.createContext({
    JSON, Date,
    activeStateStorageKey: 'gplapp.account.A.state.v2',
    localStorage: storage,
    localStateRecoveryBlocked: false,
    localStateWarning: '',
    localStateCorruptRaw: ''
  });
  vm.runInContext(section('function readLocalStateRecord()', 'function load()'), ctx);
  const result = vm.runInContext('readLocalStateRecord()', ctx);
  assert.equal(result.recovered, true);
  assert.equal(result.state.st[0].name, 'Riviera Sud');
  assert.equal(storage.getItem('gplapp.account.A.state.v2'), '{corrotto');
  assert.equal(ctx.localStateRecoveryBlocked, false);
  assert.ok([...storage.values.keys()].some(key => key.includes('.corrupt-')));
});

test('se non esiste un backup leggibile i dati originali restano intatti e il salvataggio viene bloccato', () => {
  const raw = '{json incompleto';
  const storage = new MemoryStorage({ 'gplapp.v1': raw });
  const ctx = vm.createContext({
    JSON, Date,
    activeStateStorageKey: 'gplapp.v1',
    localStorage: storage,
    localStateRecoveryBlocked: false,
    localStateWarning: '',
    localStateCorruptRaw: ''
  });
  vm.runInContext(section('function readLocalStateRecord()', 'function load()'), ctx);
  const result = vm.runInContext('readLocalStateRecord()', ctx);
  assert.equal(result.blocked, true);
  assert.equal(ctx.localStateRecoveryBlocked, true);
  assert.equal(ctx.localStateCorruptRaw, raw);
  assert.equal(storage.getItem('gplapp.v1'), raw);
});

test('le chiavi locali dei diversi account Google sono distinte', () => {
  const ctx = vm.createContext({ ACCOUNT_STATE_PREFIX: 'gplapp.account.', STATE_SCHEMA_VERSION: 2, encodeURIComponent, String });
  vm.runInContext(section('function accountStateKey(', 'function safeLocalGet('), ctx);
  assert.notEqual(ctx.accountStateKey('uid-A'), ctx.accountStateKey('uid-B'));
  assert.match(ctx.accountStateKey('uid-A'), /uid-A/);
});

test('il cambio account carica il proprio archivio locale e non miscela i dati', () => {
  const storage = new MemoryStorage({
    'gplapp.account.uid-A.state.v2': JSON.stringify({ account: 'A', trips: ['viaggio A'], schemaVersion: 2 }),
    'gplapp.account.uid-B.state.v2': JSON.stringify({ account: 'B', trips: ['viaggio B'], schemaVersion: 2 }),
    'gplapp.account.uid-A.cloudModifiedAt.v1': '100',
    'gplapp.account.uid-B.cloudModifiedAt.v1': '200'
  });
  const ctx = vm.createContext({ localStorage: storage, JSON, Number, String, Date, STATE_SCHEMA_VERSION: 2, ACCOUNT_STATE_PREFIX: 'gplapp.account.', KEY: 'gplapp.v1', LOCAL_OWNER_UID_KEY: 'gplapp.localOwnerUid.v1',
    localStateRecoveryBlocked: false, localStateWarning: '', cloud: { localUpdatedAt: 0, lastSync: 0, dirty: false, accountReady: true },
    S: { account: 'A', trips: ['viaggio A'], schemaVersion: 2 }, activeLocalUid: 'uid-A', activeStateStorageKey: 'gplapp.account.uid-A.state.v2', activeCloudLocalTsKey: 'gplapp.account.uid-A.cloudModifiedAt.v1', activeSchemaStorageKey: 'gplapp.account.uid-A.schemaVersion.v1',
    safeLocalGet: key => storage.getItem(key),
    persistLocal: (markModified = true) => { storage.setItem(ctx.activeStateStorageKey, JSON.stringify(ctx.S)); if(markModified){const stamp=Date.now();storage.setItem(ctx.activeCloudLocalTsKey,String(stamp));ctx.cloud.localUpdatedAt=stamp;} return true; },
    load: () => JSON.parse(storage.getItem(ctx.activeStateStorageKey) || '{"account":"fresh","trips":[]}'),
    createDefaultState: () => ({ account: 'fresh', trips: [], schemaVersion: 2 })
  });
  const helpers = section('function accountStateKey(', 'function safeLocalGet(') + section('function activateLocalAccount(', 'function exportLocalRecoveryData(');
  vm.runInContext(helpers, ctx);
  assert.equal(vm.runInContext("activateLocalAccount('uid-B')", ctx), true);
  assert.equal(vm.runInContext('S.account', ctx), 'B');
  assert.deepEqual(JSON.parse(storage.getItem('gplapp.account.uid-A.state.v2')).trips, ['viaggio A']);
  assert.ok(Number(storage.getItem('gplapp.account.uid-A.cloudModifiedAt.v1')) > 100, 'le modifiche locali dell’account precedente devono avere un timestamp che le renda sincronizzabili al prossimo accesso');
  assert.equal(storage.getItem('gplapp.localOwnerUid.v1'), 'uid-B');
  assert.equal(vm.runInContext("activateLocalAccount('uid-A')", ctx), true);
  assert.equal(vm.runInContext('S.account', ctx), 'A');
});

test('il primo accesso Google associa l’archivio legacy al primo account e poi usa lo spazio separato', () => {
  const storage = new MemoryStorage();
  const ctx = vm.createContext({ localStorage: storage, JSON, Number, String, Date, STATE_SCHEMA_VERSION: 2, ACCOUNT_STATE_PREFIX: 'gplapp.account.', KEY: 'gplapp.v1', LOCAL_OWNER_UID_KEY: 'gplapp.localOwnerUid.v1',
    localStateRecoveryBlocked: false, localStateWarning: '', cloud: { localUpdatedAt: 123, lastSync: 0, dirty: false, accountReady: true },
    S: { trips: ['archivio legacy'], schemaVersion: 2 }, activeLocalUid: '', activeStateStorageKey: 'gplapp.v1', activeCloudLocalTsKey: 'gplapp.cloud.localModifiedAt.v1', activeSchemaStorageKey: 'gplapp.schemaVersion.v1',
    safeLocalGet: key => storage.getItem(key),
    persistLocal: () => { storage.setItem(ctx.activeStateStorageKey, JSON.stringify(ctx.S)); return true; },
    load: () => JSON.parse(storage.getItem(ctx.activeStateStorageKey) || '{"trips":[]}'),
    createDefaultState: () => ({ trips: [], schemaVersion: 2 })
  });
  const helpers = section('function accountStateKey(', 'function safeLocalGet(') + section('function activateLocalAccount(', 'function exportLocalRecoveryData(');
  vm.runInContext(helpers, ctx);
  assert.equal(vm.runInContext("activateLocalAccount('uid-A')", ctx), true);
  assert.deepEqual(JSON.parse(storage.getItem('gplapp.account.uid-A.state.v2')).trips, ['archivio legacy']);
  assert.equal(storage.getItem('gplapp.localOwnerUid.v1'), 'uid-A');
});

test('una modifica al solo updatedAt non richiede una riscrittura Firestore', () => {
  const ctx = vm.createContext({ JSON, Array, Object });
  vm.runInContext(section('function stableCloudValue(', 'function activateLocalAccount('), ctx);
  const a = { schemaVersion: 2, updatedAt: 100, base: { a: 1, b: 2 } };
  const b = { base: { b: 2, a: 1 }, updatedAt: 200, schemaVersion: 2 };
  assert.equal(ctx.cloudDocumentsEqual(a, b), true);
  assert.equal(ctx.cloudDocumentsEqual(a, { ...b, base: { a: 9 } }), false);
});

test('le sincronizzazioni in corso non possono applicare dati dopo un cambio account', () => {
  assert.match(app, /const startState=cloudClone\(S\).*syncUid=cloud\.user\.uid,syncEpoch=cloud\.authEpoch/);
  assert.match(app, /if\(cloud\.authEpoch!==syncEpoch\|\|cloud\.user\?\.uid!==syncUid\)\{return;\}/);
  assert.match(app, /activateLocalAccount\(user\.uid\)/);
  assert.match(app, /if\(cloud\.syncing\)\{cloud\.pendingUserSync=true/);
});

test('la provenienza del prezzo non viene dedotta dal solo fatto che l’area esista su PB', () => {
  const ctx = vm.createContext({ String, isPrezziBenzinaArea: x => x?.sourceTag === 'PB' });
  vm.runInContext(section('function priceOriginLabel(', 'function priceSourceLabel('), ctx);
  assert.equal(ctx.priceOriginLabel({ src: 'MIMIT Osservaprezzi', sourceTag: 'PB', priceOwner: 'imported' }), 'MIMIT');
  assert.equal(ctx.priceOriginLabel({ src: 'Autostrade.it', sourceTag: 'PB', priceOwner: 'imported' }), 'AUTOSTRADE');
  assert.equal(ctx.priceOriginLabel({ src: 'inserito da te', sourceTag: 'PB', priceOwner: 'user', priceManualSource: 'modifica manuale', previousPriceSource: 'MIMIT Osservaprezzi' }), '');
  assert.equal(ctx.priceOriginLabel({ src: 'inserito da te', priceOwner: 'user', priceConfirmed: true, priceConfirmedSource: 'Prezzi Benzina' }), 'PB');
  assert.equal(ctx.priceOriginLabel({ sourceTag: 'PB', priceOwner: 'imported' }), 'PB');
});

test('i dati Firestore restano protetti per UID e gli account non condividono documenti', () => {
  assert.match(rules, /request\.auth\.uid\s*==\s*userId/);
  assert.match(app, /collection\('users'\)\.doc\(uid\)\.collection\('appData'\)/);
});

test('in caso di dati locali illeggibili il pulsante esporta copia raw è presente e il cloud è bloccato', () => {
  assert.match(html, /id="localRecoveryExport"/);
  assert.match(app, /function exportLocalRecoveryData\(/);
  assert.match(app, /if\(localStateRecoveryBlocked\).*return false/s);
  assert.match(app, /!cloud\.accountReady\|\|localStateRecoveryBlocked/);
});


test('la modalità recupero blocca le modifiche ma mantiene visibile l’avviso e l’esportazione raw', () => {
  assert.match(html, /id="localRecoveryBanner"[^>]*role="alert"/);
  assert.match(html, /id="localRecoveryBannerText"/);
  assert.match(html, /body\.local-state-readonly main \.tab input/);
  assert.match(html, /body\.local-state-readonly main \.tab button:not\(#localRecoveryExport\)/);
  assert.match(html, /body\.local-state-readonly #localRecoveryExport/);
  assert.match(app, /function updateRecoveryModeUI\(\)/);
  assert.match(app, /document\.body\?\.classList\.toggle\('local-state-readonly',blocked\)/);
  assert.match(app, /function init\(\)\{\s*\/\/ La navigazione viene collegata per prima[\s\S]*?bindNavigationSafely\(\);\s*updateRecoveryModeUI\(\);/);
});


test('la modalità recupero impedisce interazioni anche da click sintetico e tastiera', () => {
  assert.match(app, /document\.addEventListener\('click',event=>\{\s*if\(!localStateRecoveryBlocked\)return;\s*const button=event\.target\?\.closest\?\.\('main \.tab button'\)/);
  assert.match(app, /document\.addEventListener\('beforeinput',event=>\{/);
  assert.match(app, /document\.addEventListener\('keydown',event=>\{/);
  assert.match(app, /if\(exportButton\)exportButton\.hidden=!blocked\|\|!hasRaw/);
  assert.match(app, /const recoveryExport=\$\('#localRecoveryExport'\);if\(recoveryExport\)recoveryExport\.hidden=!localStateRecoveryBlocked\|\|!localStateCorruptRaw/);
  assert.match(html, /id="localRecoveryBannerHint"/);
});

test('se un cambio account non riesce, il contesto locale precedente viene ripristinato e il cloud resta bloccato', () => {
  const storage = new MemoryStorage({
    'gplapp.account.uid-A.state.v2': JSON.stringify({ account: 'A', trips: ['viaggio A'], schemaVersion: 2 }),
    'gplapp.localOwnerUid.v1': 'uid-A'
  });
  const originalSet = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === 'gplapp.account.uid-B.state.v2') throw new Error('quota superata');
    return originalSet(key, value);
  };
  const ctx = vm.createContext({ localStorage: storage, JSON, Number, String, Date, STATE_SCHEMA_VERSION: 2, ACCOUNT_STATE_PREFIX: 'gplapp.account.', KEY: 'gplapp.v1', LOCAL_OWNER_UID_KEY: 'gplapp.localOwnerUid.v1',
    localStateRecoveryBlocked: false, localStateWarning: '', cloud: { localUpdatedAt: 0, lastSync: 0, dirty: false, accountReady: true },
    S: { account: 'A', trips: ['viaggio A'], schemaVersion: 2 }, activeLocalUid: 'uid-A', activeStateStorageKey: 'gplapp.account.uid-A.state.v2', activeCloudLocalTsKey: 'gplapp.account.uid-A.cloudModifiedAt.v1', activeSchemaStorageKey: 'gplapp.account.uid-A.schemaVersion.v1',
    safeLocalGet: key => storage.getItem(key),
    persistLocal: () => { storage.setItem(ctx.activeStateStorageKey, JSON.stringify(ctx.S)); return true; },
    load: () => JSON.parse(storage.getItem(ctx.activeStateStorageKey) || '{"account":"fresh","trips":[]}'),
    createDefaultState: () => ({ account: 'fresh', trips: [], schemaVersion: 2 })
  });
  vm.runInContext(section('function accountStateKey(', 'function safeLocalGet(') + section('function activateLocalAccount(', 'function exportLocalRecoveryData('), ctx);
  assert.equal(vm.runInContext("activateLocalAccount('uid-B')", ctx), false);
  assert.equal(ctx.activeLocalUid, 'uid-A');
  assert.equal(ctx.activeStateStorageKey, 'gplapp.account.uid-A.state.v2');
  assert.equal(vm.runInContext('S.account', ctx), 'A');
  assert.equal(ctx.cloud.accountReady, false);
});
