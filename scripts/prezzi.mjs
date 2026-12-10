// Genera prezzi.json dai dati aperti MIMIT (Osservaprezzi carburanti, IODL 2.0).
// Conserva soltanto impianti autostradali con GPL. Node 20+, nessuna dipendenza esterna.
import { writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const BASE = process.env.MIMIT_BASE || 'https://www.mimit.gov.it/images/exportCSV/';
const OUT = process.env.PREZZI_OUT || 'prezzi.json';
const MIN_STATIONS = Number(process.env.MIMIT_MIN_STATIONS || 30);

export function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
      continue;
    }
    if (ch === '"' && field.trim() === '') { field = ''; quoted = true; }
    else if (ch === delimiter) { row.push(field.trim()); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '').trim()); field = ''; if (row.some(v => v !== '')) rows.push(row); row = []; }
    else field += ch;
  }
  row.push(field.replace(/\r$/, '').trim());
  if (row.some(v => v !== '')) rows.push(row);
  if (quoted) throw new Error('CSV non valido: virgolette non chiuse.');
  return rows;
}

function headerKey(value) {
  return String(value || '').replace(/^\uFEFF/, '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
}

export function parseMimitDocument(text) {
  const normalized = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '');
  const lines = normalized.split('\n');
  let extraction = null;
  if (/^\s*Estrazione del\s+/i.test(lines[0] || '')) {
    extraction = (lines.shift().match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  if (!lines.length) throw new Error('CSV MIMIT vuoto o senza intestazione.');
  const headerLine = lines[0];
  const delimiter = (headerLine.match(/\|/g) || []).length >= (headerLine.match(/;/g) || []).length ? '|' : ';';
  const rows = parseDelimited(lines.join('\n'), delimiter);
  if (rows.length < 2) throw new Error('CSV MIMIT senza righe dati.');
  const columns = rows.shift().map(headerKey);
  const indexes = new Map(columns.map((name, index) => [name, index]));
  const col = name => {
    const index = indexes.get(headerKey(name));
    if (index === undefined) throw new Error(`Colonna MIMIT mancante: ${name}`);
    return index;
  };
  const records = [], malformed = [];
  rows.forEach((values, i) => {
    if (values.length !== columns.length) { malformed.push(i + 2); return; }
    records.push(values);
  });
  if (malformed.length > Math.max(10, Math.ceil(rows.length * 0.02))) {
    throw new Error(`CSV MIMIT non affidabile: ${malformed.length}/${rows.length} righe con colonne incoerenti.`);
  }
  return { extraction, columns, col, records, malformedRows: malformed, delimiter };
}

function romeOffsetMinutes(utcGuess) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome', timeZoneName: 'shortOffset', hour: '2-digit'
  }).formatToParts(new Date(utcGuess));
  const label = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+00:00';
  const match = label.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/i);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
  return match[1] === '-' ? -minutes : minutes;
}

// Le date MIMIT sono ora locale italiana: convertiamo in epoch corretto per CET/CEST.
export function parseItalianTimestamp(value) {
  const match = String(value || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return 0;
  const [, dd, mm, yyyy, hh, mi, ss = '00'] = match;
  const utcGuess = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(mi), Number(ss));
  return utcGuess - romeOffsetMinutes(utcGuess) * 60_000;
}

export function parseSnapshotTimestamp(date) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return 0;
  const [, yyyy, mm, dd] = match;
  const utcGuess = Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd), 8, 0, 0);
  return utcGuess - romeOffsetMinutes(utcGuess) * 60_000;
}

export function dateInRome(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(value));
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function parsePrice(value) {
  const normalized = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function roadFrom(value) {
  const match = String(value || '').toUpperCase().match(/\bA\s*0*(\d{1,2})\b/);
  return match ? `A${Number(match[1])}` : '';
}

function betterObservation(current, candidate) {
  if (!current) return true;
  if (candidate.communicatedAt > current.communicatedAt) return true;
  return candidate.communicatedAt === current.communicatedAt && candidate.gpl < current.gpl;
}

export function buildMimitPrices(registryText, pricesText, generatedAt = new Date().toISOString()) {
  const registry = parseMimitDocument(registryText);
  const R = {
    id: registry.col('idImpianto'), type: registry.col('Tipo Impianto'), name: registry.col('Nome Impianto'),
    brand: registry.col('Bandiera'), address: registry.col('Indirizzo'), city: registry.col('Comune'),
    province: registry.col('Provincia'), lat: registry.columns.includes('latitudine') ? registry.col('Latitudine') : -1,
    lng: registry.columns.includes('longitudine') ? registry.col('Longitudine') : -1
  };
  const motorway = new Map();
  for (const row of registry.records) {
    if (String(row[R.type] || '').trim().toLowerCase() !== 'autostradale') continue;
    const id = String(row[R.id] || '').trim(), name = String(row[R.name] || '').trim();
    if (!id || !name) continue;
    motorway.set(id, {
      id, nome: name, bandiera: row[R.brand] || '', indirizzo: row[R.address] || '',
      autostrada: roadFrom(row[R.address]), comune: row[R.city] || '', provincia: row[R.province] || '',
      latitudine: R.lat >= 0 ? parsePrice(row[R.lat]) : null,
      longitudine: R.lng >= 0 ? parsePrice(row[R.lng]) : null
    });
  }

  const prices = parseMimitDocument(pricesText);
  if (registry.extraction && prices.extraction && registry.extraction !== prices.extraction) {
    throw new Error(`Estrazioni MIMIT non allineate: anagrafica ${registry.extraction}, prezzi ${prices.extraction}.`);
  }
  const extraction = prices.extraction || registry.extraction;
  if (!extraction) throw new Error('Data di estrazione MIMIT assente.');
  const P = {
    id: prices.col('idImpianto'), fuel: prices.col('descCarburante'), price: prices.col('prezzo'),
    self: prices.col('isSelf'), communicated: prices.col('dtComu')
  };
  // Per ogni impianto e modalità conserviamo l'ultima comunicazione.
  const byStation = new Map();
  let gplRows = 0, invalidPrices = 0, nonModeRows = 0;
  for (const row of prices.records) {
    if (String(row[P.fuel] || '').trim().toLowerCase() !== 'gpl') continue;
    const id = String(row[P.id] || '').trim();
    if (!motorway.has(id)) continue;
    gplRows++;
    const gpl = parsePrice(row[P.price]);
    if (!(gpl >= 0.3 && gpl <= 3)) { invalidPrices++; continue; }
    const communicatedAt = parseItalianTimestamp(row[P.communicated]);
    const rawMode = String(row[P.self] ?? '').trim();
    const mode = rawMode === '1' ? 'self' : rawMode === '0' ? 'servito' : 'non indicato';
    if (mode === 'non indicato') nonModeRows++;
    if (!byStation.has(id)) byStation.set(id, new Map());
    const modes = byStation.get(id);
    const candidate = { gpl: Number(gpl.toFixed(3)), mode, communicatedAt, communicatedAtText: row[P.communicated] || '' };
    if (betterObservation(modes.get(mode), candidate)) modes.set(mode, candidate);
  }

  const snapshotTs = parseSnapshotTimestamp(extraction);
  const impianti = [];
  for (const [id, modes] of byStation) {
    const available = [...modes.values()].sort((a, b) => a.gpl - b.gpl || b.communicatedAt - a.communicatedAt);
    if (!available.length) continue;
    const selected = available[0];
    const a = motorway.get(id);
    const pricesByMode = {};
    for (const [mode, value] of modes) pricesByMode[mode] = { gpl: value.gpl, communicatedAt: value.communicatedAt, communicatedAtText: value.communicatedAtText };
    impianti.push({
      ...a, gpl: selected.gpl, mode: selected.mode, ts: snapshotTs,
      communicatedAt: selected.communicatedAt, communicatedAtText: selected.communicatedAtText,
      prices: pricesByMode
    });
  }
  impianti.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  return {
    fonte: 'Ministero delle Imprese e del Made in Italy — Osservatorio Prezzi Carburanti',
    licenza: 'Italian Open Data License 2.0',
    estrazione: extraction,
    snapshotTs,
    snapshotDescription: `Prezzi in vigore alle ore 08:00 del ${extraction} (Europe/Rome)`,
    generatedAt,
    statistiche: {
      impiantiAutostradali: motorway.size, righeGPL: gplRows, impiantiConGPL: impianti.length,
      prezziScartati: invalidPrices, righeModalitaNonIndicata: nonModeRows,
      righeCSVAnomaleAnagrafica: registry.malformedRows.length, righeCSVAnomalePrezzi: prices.malformedRows.length
    },
    impianti
  };
}

async function download(name) {
  const response = await fetch(BASE + name, { headers: { 'User-Agent': 'Mozilla/5.0 (gpl-autostrada)' } });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.text();
}

async function downloadWithRetry(name) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await download(name); }
    catch (error) {
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 5_000 * attempt));
    }
  }
}

export async function runMimitImport({ output = OUT, generatedAt = new Date().toISOString() } = {}) {
  const [registryText, pricesText] = await Promise.all([
    downloadWithRetry('anagrafica_impianti_attivi.csv'),
    downloadWithRetry('prezzo_alle_8.csv')
  ]);
  const dataset = buildMimitPrices(registryText, pricesText, generatedAt);
  const todayInRome = dateInRome(generatedAt);
  const todayMid = Date.parse(todayInRome + 'T12:00:00Z'), snapshotMid = Date.parse(dataset.estrazione + 'T12:00:00Z');
  const snapshotAgeDays = Math.round((todayMid - snapshotMid) / 86_400_000);
  if (snapshotAgeDays < 0 || snapshotAgeDays > 3) {
    throw new Error(`Snapshot MIMIT non recente: ${dataset.estrazione} (età ${snapshotAgeDays} giorni). prezzi.json non aggiornato.`);
  }
  if (dataset.impianti.length < MIN_STATIONS) {
    throw new Error(`Solo ${dataset.impianti.length} impianti autostradali con GPL: dati sospetti, ${output} non aggiornato.`);
  }
  const tempFile = `${output}.tmp`;
  await writeFile(tempFile, JSON.stringify(dataset) + '\n', 'utf8');
  await rename(tempFile, output);
  console.log(`${output}: ${dataset.impianti.length} impianti autostradali con GPL; snapshot ${dataset.estrazione} alle 08:00 Europe/Rome; generato ${dataset.generatedAt}.`);
  console.log(`Modalità self/servito distinte; ${dataset.statistiche.prezziScartati} prezzi anomali scartati; ${dataset.statistiche.righeCSVAnomaleAnagrafica + dataset.statistiche.righeCSVAnomalePrezzi} righe CSV anomale.`);
  return dataset;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runMimitImport().catch(error => { console.error(error); process.exitCode = 1; });
}
