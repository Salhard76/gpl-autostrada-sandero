import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDelimited,
  parseMimitDocument,
  parseItalianTimestamp,
  parseSnapshotTimestamp,
  dateInRome,
  buildMimitPrices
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
