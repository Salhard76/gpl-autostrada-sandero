// Genera prezzi.json dai dati aperti MIMIT (Osservaprezzi carburanti, IODL 2.0).
// Conserva soltanto impianti autostradali con GPL. Node 20+, nessuna dipendenza esterna.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { normalizeMimitName } = require('../area-name-normalization.js');

const BASE = process.env.MIMIT_BASE || 'https://www.mimit.gov.it/images/exportCSV/';
const OUT = process.env.PREZZI_OUT || 'prezzi.json';
const MIN_STATIONS = Number(process.env.MIMIT_MIN_STATIONS || 180);
const MAX_SNAPSHOT_AGE_DAYS = 3;
const MIN_PREVIOUS_COVERAGE = 0.70;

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

const DAY_MS = 86_400_000;

function canonicalPlantName(value) {
  return normalizeMimitName(value);
}

function addressKm(address) {
  const match = String(address || '').match(/\bkm\.?\s*(\d{1,4})(?:[.,](\d{1,3}))?(?:\s*\+\s*(\d{1,3}))?/i);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  if (match[3]) return base + Number(match[3]) / 1000;
  if (match[2]) return base + Number(`0.${match[2]}`);
  return base;
}

function geoDistanceKm(a, b) {
  const values = [a?.latitudine, a?.longitudine, b?.latitudine, b?.longitudine];
  if (!values.every(value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)))) return Infinity;
  const rad = value => value * Math.PI / 180;
  const [lat1, lon1, lat2, lon2] = values.map(Number);
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const q = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(q)));
}

function samePhysicalPlant(a, b) {
  if (canonicalPlantName(a?.nome) !== canonicalPlantName(b?.nome)) return false;
  const roadA = roadFrom(a?.indirizzo), roadB = roadFrom(b?.indirizzo);
  if (!roadA || !roadB || roadA !== roadB) return false;
  const distance = geoDistanceKm(a, b);
  if (distance > 0.65) return false;
  const kmA = addressKm(a?.indirizzo), kmB = addressKm(b?.indirizzo);
  return kmA === null || kmB === null || Math.abs(kmA - kmB) <= 1.5;
}

function choosePublishedMode(prices, snapshotTs) {
  const all = Object.entries(prices || {}).map(([mode, value]) => ({ mode, ...value }));
  if (!all.length) return null;
  const fresh = all.filter(item => Number(item.communicatedAt) > 0 && Number(item.communicatedAt) <= snapshotTs && snapshotTs - Number(item.communicatedAt) <= 30 * DAY_MS);
  const pool = fresh.length ? fresh : all;
  pool.sort((a, b) => fresh.length
    ? (Number(a.gpl) - Number(b.gpl)) || (Number(b.communicatedAt) - Number(a.communicatedAt))
    : (Number(b.communicatedAt) - Number(a.communicatedAt)) || (Number(a.gpl) - Number(b.gpl)));
  return pool[0];
}

export function collapseDuplicatePhysicalStations(stations, snapshotTs) {
  // Il nome canonico è già un requisito di samePhysicalPlant: bucket per nome.
  const buckets = new Map();
  for (const station of stations || []) {
    const key = canonicalPlantName(station?.nome);
    if (!buckets.has(key)) buckets.set(key, []);
    const candidates = buckets.get(key);
    const group = candidates.find(items => samePhysicalPlant(items[0], station));
    if (group) group.push(station);
    else candidates.push([station]);
  }
  const groups = [...buckets.values()].flat();
  return groups.map(items => {
    if (items.length === 1) return items[0];
    const modes = {};
    for (const station of items) {
      for (const [mode, value] of Object.entries(station.prices || {})) {
        const candidate = { ...value };
        const current = modes[mode];
        if (!current || Number(candidate.communicatedAt) > Number(current.communicatedAt) ||
            (Number(candidate.communicatedAt) === Number(current.communicatedAt) && Number(candidate.gpl) < Number(current.gpl))) modes[mode] = candidate;
      }
    }
    const selected = choosePublishedMode(modes, snapshotTs);
    const representative = [...items].sort((a, b) => (Number(b.communicatedAt) || 0) - (Number(a.communicatedAt) || 0))[0];
    return {
      ...representative,
      ids: [...new Set(items.flatMap(item => [String(item.id), ...(Array.isArray(item.ids) ? item.ids.map(String) : [])]))],
      duplicateCount: items.length,
      prices: modes,
      gpl: selected?.gpl ?? representative.gpl,
      mode: selected?.mode ?? representative.mode,
      communicatedAt: selected?.communicatedAt ?? representative.communicatedAt,
      communicatedAtText: selected?.communicatedAtText ?? representative.communicatedAtText
    };
  });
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
  let registryOffsetDays = 0;
  if (registry.extraction && prices.extraction && registry.extraction !== prices.extraction) {
    const registryDay = Date.parse(`${registry.extraction}T00:00:00Z`);
    const pricesDay = Date.parse(`${prices.extraction}T00:00:00Z`);
    if (!Number.isFinite(registryDay) || !Number.isFinite(pricesDay)) {
      throw new Error(`Date di estrazione MIMIT non valide: anagrafica ${registry.extraction}, prezzi ${prices.extraction}.`);
    }
    registryOffsetDays = Math.round((registryDay - pricesDay) / DAY_MS);
    if (Math.abs(registryOffsetDays) > 1) {
      throw new Error(`Estrazioni MIMIT non allineate: anagrafica ${registry.extraction}, prezzi ${prices.extraction} (scarto ${registryOffsetDays} giorni).`);
    }
  }
  // Per i prezzi e lo snapshot fa fede sempre la data del file prezzi; l'anagrafica
  // può essere al massimo di un giorno diversa ed è conservata come metadato.
  const extraction = prices.extraction || registry.extraction;
  if (!extraction) throw new Error('Data di estrazione MIMIT assente.');
  const snapshotTs = parseSnapshotTimestamp(extraction);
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

  const rawImpianti = [];
  for (const [id, modes] of byStation) {
    const available = [...modes.values()];
    if (!available.length) continue;
    const modeMap = Object.fromEntries([...modes.entries()].map(([mode, value]) => [mode, { gpl: value.gpl, communicatedAt: value.communicatedAt, communicatedAtText: value.communicatedAtText }]));
    const selected = choosePublishedMode(modeMap, snapshotTs);
    const a = motorway.get(id);
    const pricesByMode = modeMap;
    rawImpianti.push({
      ...a, gpl: selected.gpl, mode: selected.mode, ts: snapshotTs,
      communicatedAt: selected.communicatedAt, communicatedAtText: selected.communicatedAtText,
      prices: pricesByMode
    });
  }
  const impianti = collapseDuplicatePhysicalStations(rawImpianti, snapshotTs).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const mergedDuplicates = rawImpianti.length - impianti.length;
  return {
    fonte: 'Ministero delle Imprese e del Made in Italy — Osservatorio Prezzi Carburanti',
    licenza: 'Italian Open Data License 2.0',
    estrazione: extraction,
    anagraficaEstrazione: registry.extraction || null,
    disallineamentoAnagraficaGiorni: registryOffsetDays,
    snapshotTs,
    snapshotDescription: `Prezzi in vigore alle ore 08:00 del ${extraction} (Europe/Rome)`,
    generatedAt,
    statistiche: {
      impiantiAutostradali: motorway.size, righeGPL: gplRows, impiantiConGPL: impianti.length,
      prezziScartati: invalidPrices, righeModalitaNonIndicata: nonModeRows,
      righeCSVAnomaleAnagrafica: registry.malformedRows.length, righeCSVAnomalePrezzi: prices.malformedRows.length,
      righeCSVAnomaleAnagraficaEsempi: registry.malformedRows.slice(0, 25),
      righeCSVAnomalePrezziEsempi: prices.malformedRows.slice(0, 25),
      impiantiDuplicatiRaggruppati: mergedDuplicates
    },
    impianti
  };
}

async function download(name) {
  const response = await fetch(BASE + name, {
    headers: { 'User-Agent': 'Mozilla/5.0 (gpl-autostrada)' },
    signal: AbortSignal.timeout(45_000)
  });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const text = await response.text();
  if (text.trim().length < 100 || /^\s*(?:<!doctype\s+html|<html)/i.test(text)) {
    throw new Error(`${name}: risposta vuota o non CSV (possibile pagina di errore MIMIT).`);
  }
  return text;
}

async function downloadWithRetry(name) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await download(name); }
    catch (error) {
      lastError = error;
      if (attempt === 3) break;
      const waitMs = 5_000 * (2 ** (attempt - 1));
      console.warn(`${name}: tentativo ${attempt}/3 non riuscito (${error.message}); nuovo tentativo tra ${waitMs / 1000}s.`);
      await new Promise(resolve => setTimeout(resolve, waitMs));
    }
  }
  throw new Error(`${name}: download fallito dopo 3 tentativi. ${lastError?.message || ''}`);
}

function dayNumber(date) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return NaN;
  const [, y, m, d] = match.map(Number);
  const value = Date.UTC(y, m - 1, d);
  const check = new Date(value);
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d
    ? Math.floor(value / DAY_MS) : NaN;
}

export function validateDatasetForPublication(dataset, generatedAt, previous = null, minStations = MIN_STATIONS) {
  const today = dateInRome(generatedAt);
  const todayDay = dayNumber(today), snapshotDay = dayNumber(dataset?.estrazione);
  if (!Number.isFinite(todayDay) || !Number.isFinite(snapshotDay)) {
    throw new Error('Data di generazione o data snapshot MIMIT non valida.');
  }
  const snapshotAgeDays = todayDay - snapshotDay;
  if (snapshotAgeDays < 0 || snapshotAgeDays > MAX_SNAPSHOT_AGE_DAYS) {
    throw new Error(`Snapshot MIMIT non recente: ${dataset.estrazione} (età ${snapshotAgeDays} giorni). prezzi.json non aggiornato.`);
  }
  const stationCount = Array.isArray(dataset?.impianti) ? dataset.impianti.length : 0;
  if (stationCount < minStations) {
    throw new Error(`Solo ${stationCount} impianti autostradali con GPL: soglia minima ${minStations}; prezzi.json non aggiornato.`);
  }
  if (previous?.estrazione) {
    const previousDay = dayNumber(previous.estrazione);
    if (!Number.isFinite(previousDay)) throw new Error('Il prezzi.json precedente contiene una data snapshot non valida: aggiornamento bloccato per sicurezza.');
    if (snapshotDay < previousDay) {
      throw new Error(`Il nuovo snapshot (${dataset.estrazione}) è più vecchio di quello già pubblicato (${previous.estrazione}): aggiornamento bloccato.`);
    }
    const previousCount = Array.isArray(previous.impianti) ? previous.impianti.length : 0;
    if (previousCount >= minStations && stationCount < Math.ceil(previousCount * MIN_PREVIOUS_COVERAGE)) {
      throw new Error(`Copertura GPL sospetta: ${stationCount} impianti contro ${previousCount} precedenti. Aggiornamento bloccato per non pubblicare un archivio incompleto.`);
    }
  }
  return { snapshotAgeDays, stationCount };
}

export function hasMaterialDatasetChanges(next, previous) {
  if (!previous) return true;
  const stripGeneratedAt = value => {
    if (!value || typeof value !== 'object') return value;
    const { generatedAt, ...stable } = value;
    return stable;
  };
  return JSON.stringify(stripGeneratedAt(next)) !== JSON.stringify(stripGeneratedAt(previous));
}

async function readPreviousDataset(output) {
  try {
    const raw = await readFile(output, 'utf8');
    const previous = JSON.parse(raw);
    if (!previous || !Array.isArray(previous.impianti) || !previous.estrazione) {
      throw new Error('struttura non riconosciuta');
    }
    return previous;
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw new Error(`Il prezzi.json già pubblicato non è leggibile (${error.message}). Non lo sovrascrivo.`);
  }
}

export async function runMimitImport({ output = OUT, generatedAt = new Date().toISOString() } = {}) {
  let dataset, lastError;
  // Scarichiamo i due CSV come coppia: se le estrazioni non sono allineate,
  // rileggiamo entrambi invece di combinare silenziosamente due pubblicazioni.
  for (let pairAttempt = 1; pairAttempt <= 3; pairAttempt++) {
    try {
      const [registryText, pricesText] = await Promise.all([
        downloadWithRetry('anagrafica_impianti_attivi.csv'),
        downloadWithRetry('prezzo_alle_8.csv')
      ]);
      dataset = buildMimitPrices(registryText, pricesText, generatedAt);
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      if (pairAttempt === 3) break;
      const waitMs = 10_000 * pairAttempt;
      console.warn(`Coppia CSV MIMIT non coerente al tentativo ${pairAttempt}/3: ${error.message}. Riprovo entrambi i file tra ${waitMs / 1000}s.`);
      await new Promise(resolve => setTimeout(resolve, waitMs));
    }
  }
  if (!dataset) throw lastError || new Error('Impossibile costruire la coppia di file MIMIT.');

  const previous = await readPreviousDataset(output);
  const quality = validateDatasetForPublication(dataset, generatedAt, previous);
  if (previous && !hasMaterialDatasetChanges(dataset, previous)) {
    console.log(`Nessuna variazione sostanziale: snapshot ${dataset.estrazione}, ${quality.stationCount} impianti GPL. Mantengo il file esistente senza generare un commit inutile.`);
    return previous;
  }

  const tempFile = `${output}.tmp`;
  await writeFile(tempFile, JSON.stringify(dataset) + '\n', 'utf8');
  await rename(tempFile, output);
  console.log(`${output}: ${quality.stationCount} impianti autostradali con GPL; snapshot prezzi ${dataset.estrazione} alle 08:00 Europe/Rome; generato ${dataset.generatedAt}.`);
  if (dataset.disallineamentoAnagraficaGiorni) console.warn(`Anagrafica MIMIT ${dataset.anagraficaEstrazione} disallineata di ${dataset.disallineamentoAnagraficaGiorni} giorno/i; la data di riferimento resta quella dei prezzi.`);
  console.log(`Copertura dati: ${dataset.statistiche.righeGPL} righe GPL, ${dataset.statistiche.prezziScartati} prezzi anomali scartati, ${dataset.statistiche.righeCSVAnomaleAnagrafica + dataset.statistiche.righeCSVAnomalePrezzi} righe CSV anomale.`);
  return dataset;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runMimitImport().catch(error => { console.error(error); process.exitCode = 1; });
}
