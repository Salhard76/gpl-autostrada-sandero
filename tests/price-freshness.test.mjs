import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
function section(start,end){const a=app.indexOf(start);assert.notEqual(a,-1);const b=app.indexOf(end,a);assert.notEqual(b,-1);return app.slice(a,b)}
function context(){return vm.createContext({Date,Intl,Math,Number,String,Array,Map,Set,JSON,DAY:86400000,MIMIT_SOURCE:'MIMIT Osservaprezzi',priceOK:v=>Number.isFinite(+v)&&+v>=.3&&+v<=3,esc:v=>String(v).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]))})}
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


test('la data accanto al nome usa la comunicazione MIMIT e mostra solo i giorni nel fuso italiano',()=>{
 const ctx=context();
 vm.runInContext(section('function romeCalendarDayNumber(', 'function priceFreshnessNote('),ctx);
 const now=Date.parse('2026-12-17T12:00:00+01:00');
 const make=days=>({gpl:.899,src:'MIMIT Osservaprezzi',priceOwner:'imported',mimitCommunicatedAt:Date.parse(`2026-12-${String(17-days).padStart(2,'0')}T10:00:00+01:00`)});
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.priceAgeInfo(make(1),now))),{days:1,label:'1 giorno',tone:'fresh'});
 assert.equal(ctx.priceAgeInfo(make(4),now).tone,'aging');
 assert.equal(ctx.priceAgeInfo(make(16),now).tone,'old');
 const html=ctx.priceAgeInlineHtml(make(1),now);
 assert.match(html,/price-age-fresh/);
 assert.match(html,/\(1 giorno\)/);
 assert.doesNotMatch(html,/10:00|2026/);
});

test('i prezzi personali mostrano la data di ultima modifica o conferma, non la vecchia data MIMIT',()=>{
 const ctx=context();vm.runInContext(section('function romeCalendarDayNumber(', 'function priceFreshnessNote('),ctx);
 const now=Date.parse('2026-12-17T12:00:00+01:00');
 const manual={gpl:.948,src:'inserito da te',priceOwner:'user',priceManualAt:Date.parse('2026-12-16T18:00:00+01:00'),mimitCommunicatedAt:Date.parse('2026-11-01T10:00:00+01:00')};
 assert.equal(ctx.priceAgeInfo(manual,now).label,'1 giorno');
 assert.equal(ctx.priceAgeInfo(manual,now).tone,'fresh');
 const confirmed={...manual,priceManualAt:0,priceConfirmedAt:Date.parse('2026-12-10T10:00:00+01:00')};
 assert.equal(ctx.priceAgeInfo(confirmed,now).days,7);
});

test('le date delle fonti importate usano il timestamp e le date non disponibili restano neutre',()=>{
 const ctx=context();vm.runInContext(section('function romeCalendarDayNumber(', 'function priceFreshnessNote('),ctx);
 const now=Date.parse('2026-12-17T12:00:00+01:00');
 const imported={gpl:.899,src:'Autostrade.it',priceOwner:'imported',ts:Date.parse('2026-12-14T09:00:00+01:00')};
 assert.equal(ctx.priceAgeInfo(imported,now).label,'3 giorni');
 assert.equal(ctx.priceAgeInfo(imported,now).tone,'aging');
 const noDate={gpl:.899,src:'fonte importata',priceOwner:'imported'};
 assert.equal(ctx.priceAgeInfo(noDate,now).label,'data n/d');
 assert.equal(ctx.priceAgeInfo(noDate,now).tone,'unknown');
});


test('la data viene calcolata per giorno Europe/Rome anche vicino alla mezzanotte UTC e usa lo snapshot come ripiego MIMIT',()=>{
 const ctx=context();vm.runInContext(section('function romeCalendarDayNumber(', 'function priceFreshnessNote('),ctx);
 const now=Date.parse('2026-12-17T00:30:00+01:00');
 const nearMidnight={gpl:.899,src:'Autostrade.it',priceOwner:'imported',ts:Date.parse('2026-12-16T23:30:00Z')};
 assert.equal(ctx.priceAgeInfo(nearMidnight,now).label,'oggi');
 const snapshotOnly={gpl:.899,src:'MIMIT Osservaprezzi',priceOwner:'imported',mimitSnapshotDate:'2026-12-16'};
 assert.equal(ctx.priceAgeInfo(snapshotOnly,Date.parse('2026-12-17T12:00:00+01:00')).label,'1 giorno');
});
