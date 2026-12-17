import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDelimited,
  parseMimitDocument,
  parseItalianTimestamp,
  parseSnapshotTimestamp,
  dateInRome,
  buildMimitPrices,
  collapseDuplicatePhysicalStations,
  validateDatasetForPublication,
  hasMaterialDatasetChanges
} from '../scripts/prezzi.mjs';

const registry = `Estrazione del 2026-12-10
idImpianto|Gestore|Bandiera|Tipo Impianto|Nome Impianto|Indirizzo|Comune|Provincia|Latitudine|Longitudine
1001|Gestore Uno|Q8|Autostradale|Arno Ovest|"A1 Km 321,5 ""Area|Ovest"""|Firenze|FI|43.2|11.2
1002|Gestore Due|ENI|Strada Statale|Arno Ovest SS|SS 67|Firenze|FI|43.3|11.3
`;

const prices = `Estrazione del 2026-12-10
idImpianto|descCarburante|prezzo|isSelf|dtComu
1001|GPL|0.920|0|09/12/2026 10:00:00
1001|GPL|0.890|1|08/12/2026 12:00:00
1001|GPL|0.900|1|09/12/2026 11:00:00
1001|Benzina|1.899|1|09/12/2026 11:00:00
1002|GPL|0.700|0|09/12/2026 10:00:00
`;


test('accetta un giorno di disallineamento anagrafica/prezzi usando la data del file prezzi', () => {
  const newerRegistry = registry.replace('2026-12-10', '2026-12-11');
  const data = buildMimitPrices(newerRegistry, prices, '2026-12-11T09:00:00+01:00');
  assert.equal(data.estrazione, '2026-12-10');
  assert.equal(data.anagraficaEstrazione, '2026-12-11');
  assert.equal(data.disallineamentoAnagraficaGiorni, 1);
});

test('rifiuta un disallineamento MIMIT superiore a un giorno', () => {
  const oldRegistry = registry.replace('2026-12-10', '2026-12-12');
  assert.throws(() => buildMimitPrices(oldRegistry, prices), /scarto 2 giorni/);
});

test('parser delimitato gestisce separatori e virgolette dentro i campi', () => {
  const rows = parseDelimited('a|b|c\n1|"campo con | separatore"|"virgolette ""doppie"""', '|');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['1', 'campo con | separatore', 'virgolette "doppie"']]);
});

test('parser MIMIT legge la data di estrazione e le intestazioni', () => {
  const doc = parseMimitDocument(registry);
  assert.equal(doc.extraction, '2026-12-10');
  assert.equal(doc.col('Nome Impianto'), 4);
  assert.equal(doc.records.length, 2);
});

test('timestamp MIMIT usa il fuso Europe/Rome con ora solare e legale', () => {
  const winter = parseItalianTimestamp('10/12/2026 08:00:00');
  const summer = parseItalianTimestamp('10/07/2026 08:00:00');
  assert.equal(new Date(winter).toISOString(), '2026-12-10T07:00:00.000Z');
  assert.equal(new Date(summer).toISOString(), '2026-07-10T06:00:00.000Z');
  assert.equal(new Date(parseSnapshotTimestamp('2026-12-10')).toISOString(), '2026-12-10T07:00:00.000Z');
});

test('data corrente del workflow viene determinata nel fuso Europe/Rome', () => {
  assert.equal(dateInRome('2026-12-10T23:30:00.000Z'), '2026-12-11');
  assert.equal(dateInRome('2026-07-10T21:30:00.000Z'), '2026-07-10');
});

test('genera un solo impianto autostradale e conserva separatamente self e servito', () => {
  const data = buildMimitPrices(registry, prices, '2026-12-10T09:25:00.000+01:00');
  assert.equal(data.estrazione, '2026-12-10');
  assert.equal(data.impianti.length, 1, 'l’impianto su strada statale non deve entrare');
  const item = data.impianti[0];
  assert.equal(item.id, '1001');
  assert.equal(item.nome, 'Arno Ovest');
  assert.equal(item.gpl, 0.9, 'seleziona il prezzo più conveniente tra le modalità aggiornate');
  assert.equal(item.mode, 'self');
  assert.equal(item.prices.self.gpl, 0.9, 'per modalità conserva la comunicazione più recente');
  assert.equal(item.prices.servito.gpl, 0.92);
  assert.equal(item.ts, parseSnapshotTimestamp('2026-12-10'));
  assert.equal(item.comunicatoAt, undefined);
  assert.ok(item.communicatedAt > 0);
  assert.equal(data.statistiche.impiantiConGPL, 1);
});

test('non include prezzi fuori intervallo o carburanti diversi dal GPL', () => {
  const badPrices = `Estrazione del 2026-12-10\nidImpianto|descCarburante|prezzo|isSelf|dtComu\n1001|GPL|0.010|1|09/12/2026 11:00:00\n1001|Benzina|1.899|1|09/12/2026 11:00:00\n`;
  const data = buildMimitPrices(registry, badPrices);
  assert.equal(data.impianti.length, 0);
  assert.equal(data.statistiche.prezziScartati, 1);
});


test('accorpa duplicati della stessa pompa fisica e conserva tutti gli ID', () => {
  const snapshot = parseSnapshotTimestamp('2026-12-09');
  const plants = [
    { id: '3574', nome: 'ARNO EST', indirizzo: 'Autostrada A1, Km. 331, dir. nord', autostrada: 'A1', latitudine: 43.5834743, longitudine: 11.5215334, gpl: 0.886, mode: 'servito', communicatedAt: parseItalianTimestamp('28/11/2026 21:39:49'), prices: { servito: { gpl: 0.886, communicatedAt: parseItalianTimestamp('28/11/2026 21:39:49'), communicatedAtText: '28/11/2026 21:39:49' } } },
    { id: '63945', nome: 'ARNO EST', indirizzo: 'Autostrada A1, direzione nord', autostrada: 'A1', latitudine: 43.583515, longitudine: 11.521482, gpl: 0.840, mode: 'servito', communicatedAt: parseItalianTimestamp('07/12/2026 21:43:27'), prices: { servito: { gpl: 0.840, communicatedAt: parseItalianTimestamp('07/12/2026 21:43:27'), communicatedAtText: '07/12/2026 21:43:27' } } }
  ];
  const merged = collapseDuplicatePhysicalStations(plants, snapshot);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].ids.sort(), ['3574', '63945']);
  assert.equal(merged[0].duplicateCount, 2);
  assert.equal(merged[0].gpl, 0.840);
});

test('non accorpa impianti con lo stesso nome ma in posizioni diverse', () => {
  const snapshot = parseSnapshotTimestamp('2026-12-09');
  const base = { nome: 'AREA EST', autostrada: 'A1', indirizzo: 'Autostrada A1 Km. 100', gpl: 0.899, mode: 'servito', communicatedAt: snapshot, prices: { servito: { gpl: 0.899, communicatedAt: snapshot } } };
  const merged = collapseDuplicatePhysicalStations([
    { ...base, id: '1', latitudine: 44.1, longitudine: 10.1 },
    { ...base, id: '2', latitudine: 44.8, longitudine: 10.8 }
  ], snapshot);
  assert.equal(merged.length, 2);
});

test('una modalità molto vecchia non prevale su una modalità recente anche se costa meno', () => {
  const data = `Estrazione del 2026-12-09\nidImpianto|descCarburante|prezzo|isSelf|dtComu\n1001|GPL|0.799|1|01/11/2026 08:00:00\n1001|GPL|0.899|0|08/12/2026 08:00:00\n`;
  const result = buildMimitPrices(registry.replace('2026-12-10','2026-12-09'), data, '2026-12-10T09:00:00+01:00');
  assert.equal(result.impianti.length, 1);
  assert.equal(result.impianti[0].gpl, 0.899);
  assert.equal(result.impianti[0].mode, 'servito');
  assert.equal(result.impianti[0].prices.self.gpl, 0.799, 'il dato vecchio resta visibile per tracciabilità');
});

test('il report MIMIT conserva esempi delle righe anagrafiche anomale', () => {
  const registryWithBadRow = registry + '9999|riga|incompleta\n';
  const data = buildMimitPrices(registryWithBadRow, prices, '2026-12-10T09:25:00+01:00');
  assert.equal(data.statistiche.righeCSVAnomaleAnagrafica, 1);
  assert.deepEqual(data.statistiche.righeCSVAnomaleAnagraficaEsempi, [4]);
});







test('la pubblicazione accetta il nuovo snapshot recente e con copertura valida',()=>{
 const dataset={estrazione:'2026-12-16',impianti:Array.from({length:200},(_,i)=>({id:String(i),gpl:.899})),generatedAt:'2026-12-17T06:20:00+01:00'};
 const result=validateDatasetForPublication(dataset,dataset.generatedAt,null);
 assert.equal(result.snapshotAgeDays,1);
 assert.equal(result.stationCount,200);
});

test('la pubblicazione blocca uno snapshot più vecchio di quello già pubblicato',()=>{
 const previous={estrazione:'2026-12-16',impianti:Array.from({length:200},(_,i)=>({id:String(i)}))};
 const next={estrazione:'2026-12-15',impianti:Array.from({length:200},(_,i)=>({id:String(i)}))};
 assert.throws(()=>validateDatasetForPublication(next,'2026-12-17T10:00:00+01:00',previous),/più vecchio/);
});

test('la pubblicazione blocca una copertura GPL improvvisamente incompleta',()=>{
 const previous={estrazione:'2026-12-16',impianti:Array.from({length:250},(_,i)=>({id:String(i)}))};
 const next={estrazione:'2026-12-17',impianti:Array.from({length:170},(_,i)=>({id:String(i)}))};
 assert.throws(()=>validateDatasetForPublication(next,'2026-12-17T10:00:00+01:00',previous,100),/Copertura GPL sospetta/);
});

test('un aggiornamento che cambia soltanto generatedAt non modifica il dataset pubblicato',()=>{
 const previous={estrazione:'2026-12-16',impianti:[{id:'1',gpl:.899}],generatedAt:'2026-12-17T06:20:00+01:00'};
 const next={...previous,generatedAt:'2026-12-17T10:00:00+01:00'};
 assert.equal(hasMaterialDatasetChanges(next,previous),false);
 assert.equal(hasMaterialDatasetChanges({...next,impianti:[{id:'1',gpl:.909}]},previous),true);
});
