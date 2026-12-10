// Genera prezzi.json dai dati aperti MIMIT (Osservaprezzi carburanti, licenza IODL 2.0):
// solo impianti autostradali con prezzo GPL. Nessuna dipendenza: Node 18+.
import { writeFile } from 'node:fs/promises';

const BASE = process.env.MIMIT_BASE || 'https://www.mimit.gov.it/images/exportCSV/';
const OUT = process.env.PREZZI_OUT || 'prezzi.json';

async function scarica(nome) {
  for (let tentativo = 1; tentativo <= 3; tentativo++) {
    try {
      const r = await fetch(BASE + nome, { headers: { 'User-Agent': 'Mozilla/5.0 (gpl-autostrada)' } });
      if (!r.ok) throw new Error(`${nome}: HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      if (tentativo === 3) throw e;
      await new Promise(ok => setTimeout(ok, 5000 * tentativo));
    }
  }
}

// Prima riga "Estrazione del AAAA-MM-GG", poi intestazione; separatore "|" (riconosciuto anche ";").
function leggi(testo) {
  const righe = testo.replace(/^\uFEFF/, '').split(/\r?\n/).filter(r => r.trim());
  let estrazione = null;
  if (/^Estrazione del/i.test(righe[0])) estrazione = (righe.shift().match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
  const sep = righe[0].includes('|') ? '|' : ';';
  const colonne = righe.shift().split(sep).map(c => c.trim().toLowerCase());
  const col = n => { const i = colonne.indexOf(n); if (i < 0) throw new Error('Colonna mancante: ' + n); return i; };
  return { estrazione, col, righe: righe.map(r => r.split(sep).map(c => c.trim())) };
}

// "GG/MM/AAAA hh:mm:ss" (ora italiana) -> millisecondi; l'eventuale scarto di 1-2 ore è irrilevante.
function quando(s) {
  const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/);
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]) : 0;
}

const ana = leggi(await scarica('anagrafica_impianti_attivi.csv'));
const A = { id: ana.col('idimpianto'), tipo: ana.col('tipo impianto'), nome: ana.col('nome impianto'),
  bandiera: ana.col('bandiera'), indirizzo: ana.col('indirizzo'), comune: ana.col('comune'), prov: ana.col('provincia') };
const autostradali = new Map();
for (const r of ana.righe) if ((r[A.tipo] || '').toLowerCase() === 'autostradale') autostradali.set(r[A.id], r);

const prz = leggi(await scarica('prezzo_alle_8.csv'));
const P = { id: prz.col('idimpianto'), carb: prz.col('desccarburante'), prezzo: prz.col('prezzo'), self: prz.col('isself'), data: prz.col('dtcomu') };
const migliore = new Map(); // per impianto: prezzo GPL più recente (a pari data, il più basso)
for (const r of prz.righe) {
  if ((r[P.carb] || '').toLowerCase() !== 'gpl' || !autostradali.has(r[P.id])) continue;
  const prezzo = parseFloat(r[P.prezzo]), ts = quando(r[P.data]);
  if (!(prezzo >= 0.3 && prezzo <= 3)) continue;
  const c = migliore.get(r[P.id]);
  if (!c || ts > c.ts || (ts === c.ts && prezzo < c.gpl)) migliore.set(r[P.id], { gpl: prezzo, self: r[P.self] === '1' ? 1 : 0, ts });
}

const impianti = [...migliore].map(([id, p]) => {
  const a = autostradali.get(id);
  return { id, nome: a[A.nome], bandiera: a[A.bandiera], indirizzo: a[A.indirizzo], comune: a[A.comune], prov: a[A.prov], ...p };
}).sort((x, y) => x.nome.localeCompare(y.nome, 'it'));

if (impianti.length < 30) throw new Error(`Solo ${impianti.length} impianti autostradali con GPL: dati sospetti, prezzi.json non aggiornato.`);
await writeFile(OUT, JSON.stringify({ fonte: 'MIMIT - Osservaprezzi Carburanti (IODL 2.0)', estrazione: prz.estrazione, impianti }) + '\n');
console.log(`prezzi.json: ${impianti.length} impianti autostradali con GPL (estrazione ${prz.estrazione})`);
