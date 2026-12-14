import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
function section(start,end){const a=app.indexOf(start);assert.notEqual(a,-1);const b=app.indexOf(end,a);assert.notEqual(b,-1);return app.slice(a,b)}
function context(){return vm.createContext({Date,Math,Number,String,Array,Map,Set,JSON,DAY:86400000,MIMIT_SOURCE:'MIMIT Osservaprezzi',priceOK:v=>Number.isFinite(+v)&&+v>=.3&&+v<=3})}
test('una comunicazione MIMIT fino a 14 giorni non genera avviso automatico di anzianità',()=>{
 const ctx=context();vm.runInContext(section('function mimitPriceAgeDays(', 'function emptyMimitCounters()'),ctx);
 const now=Date.parse('2026-12-14T12:00:00Z');
 const at=days=>({gpl:.899,src:'MIMIT Osservaprezzi',priceOwner:'imported',mimitCommunicatedAt:now-days*86400000});
 assert.equal(ctx.priceFreshnessNote(at(9),now),'');
 assert.equal(ctx.priceFreshnessNote(at(14),now),'');
 assert.match(ctx.priceFreshnessNote(at(15),now),/verifica consigliata/);
 assert.equal(ctx.priceTooOldForPlanning(at(30),now),false);
 assert.equal(ctx.priceTooOldForPlanning(at(31),now),true);
});
test('i prezzi personali restano utilizzabili anche quando la comunicazione MIMIT è vecchia',()=>{
 const ctx=context();vm.runInContext(section('function mimitPriceAgeDays(', 'function emptyMimitCounters()'),ctx);
 const now=Date.parse('2026-12-14T12:00:00Z');
 const manual={gpl:.948,src:'inserito da te',priceOwner:'user',mimitCommunicatedAt:now-90*86400000};
 assert.equal(ctx.priceTooOldForPlanning(manual,now),false);
 assert.equal(ctx.priceEligibleForPlanning(manual,now),true);
});
test('la spiegazione distingue il giorno dello snapshot dall’ora di generazione del file',()=>{
 const ctx=context();vm.runInContext(section('function mimitSnapshotAgeDays(', 'function emptyMimitCounters()'),ctx);
 const explanation=ctx.mimitSnapshotExplanation({estrazione:'2026-12-12'},'2026-12-14T00:56:00');
 assert.match(explanation,/fotografia dei prezzi/);
 assert.match(explanation,/12\/12\/2026/);
 assert.match(explanation,/non quando i prezzi sono stati rilevati/);
});
