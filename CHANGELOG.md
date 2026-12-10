# CHANGELOG — GPL Autostrada Sandero

## v2.14.1 — Installazione semplificata (10 dicembre 2026)
- Il programma che genera `prezzi.json` è ora incluso nel file `.github/workflows/prezzi.yml`: basta creare un solo file su GitHub (cartella `scripts` eliminata).
- Nessuna modifica al funzionamento dell'app. Cache Service Worker `gpl-v2-14-1`.

## v2.14.0 — Prezzi automatici MIMIT (10 dicembre 2026)
- Nuovo pulsante «Aggiorna prezzi» nella scheda Prezzi e aggiornamento automatico all'apertura (se l'ultimo ha più di 12 ore).
- Lavoro giornaliero GitHub Actions (`.github/workflows/prezzi.yml`) che genera `prezzi.json` dai dati aperti del Ministero: impianti autostradali con prezzo GPL.
- Abbinamento delle aree per nome (con ramo autostradale come criterio di scelta e id ricordato); duplicati risolti con il prezzo comunicato più di recente.
- Prezzi inseriti da te e prezzi già più recenti non vengono sovrascritti; aree senza corrispondenza elencate.
- Cache Service Worker `gpl-v2-14-0`.

## v2.13.1 — Versione consolidata (9 dicembre 2026)
- Fusione della 2.13.0 (progressive e distanze totali per direzione) con il confronto in costo netto della 2.12.1.
- Migrazione estesa alla posizione del viaggio in corso (locale e cloud): un'area già superata non torna davanti dopo l'aggiornamento delle progressive.
- Un solo calcolo del piano quando la prima sosta ottimizzata coincide con il miglior prezzo.
- Differenze di costo sotto 1 € dichiarate come equivalenti (incertezza dell'arrotondamento prudenziale del calcolo); sopra 1 € indicate come stima ±1 €.
- README completo ripristinato. Cache Service Worker `gpl-v2-13-1`.

## v2.13.0 — Progressivi stradali aggiornati (9 dicembre 2026)
- Ricalcolate le progressive di tutte le aree in entrambe le direzioni usando le coordinate di partenza e arrivo indicate dall'utente e il percorso stradale con le aree ordinate come nel foglio Excel.
- Genova → Napoli: arrivo 702,6 km; Napoli → Genova: arrivo 710,7 km.
- Aggiornati i progressivi seed e introdotta una migrazione prudente dei dati già salvati localmente e su Firebase: aggiorna soltanto le aree note che conservano ancora i vecchi valori di base, preservando posizioni manuali differenti.
- Il calcolo del piano, la benzina di supporto, il riepilogo, le aree manuali e la chiusura del viaggio ora usano la distanza totale specifica della direzione.
- La colonna del km autostradale (riferimento del cartello/area) resta distinta dalla distanza progressiva dalla partenza.
- Cache Service Worker versionata `gpl-v2-13-0`.

## v2.12.1 — Confronto strategie in costo netto (9 dicembre 2026)
- Le due strategie del Piano mostrano ora il costo comparativo netto (rifornimenti meno valore del GPL residuo all’arrivo più penalità soste), con il dettaglio. La differenza indicata coincide con la differenza fra le due cifre. Le cifre sono confrontabili e coerenti con la differenza indicata.
- Preventivo iniziale e consuntivo di viaggio invariati (spesa lorda).
- Cache Service Worker `gpl-v2-12-1`.

## v2.12.0 — Correzioni e ottimizzazione Piano (9 dicembre 2026)
- Casilina Est (Napoli → Genova): progressiva corretta da 109 a 101 km su autorizzazione dell’utente. Migrazione del dato nei salvataggi locali e nei documenti cloud esistenti, solo quando è ancora presente il vecchio valore di 109 km.
- I campi del Piano (autonomia GPL, benzina, posizione, margine e odometro) sono trattati come bozze: un render o una sincronizzazione non li sovrascrive mentre l’utente li sta modificando; Calcola applica la bozza. Il cambio di direzione azzera la bozza di posizione del percorso precedente.
- Margine 0% selezionabile e distinto da un valore vuoto/non valido.
- Orario automatico aggiornato al ritorno dell’app in primo piano; l’orario impostato manualmente viene rispettato.
- DP ottimizzata: la benzina di supporto è conteggiata cumulativamente in blocchi prudenziali da 5 km; il piano prezzo-immediato resta vincolato alla finestra GPL prudenziale, mentre il piano di spesa complessiva può valutare l'uso di benzina prima della prima pompa e lo segnala.
- Il Piano presenta due criteri confrontabili: prezzo GPL più basso raggiungibile subito e piano con indice economico migliore sull’intero viaggio. La prima sosta del secondo piano viene segnalata se supera la finestra GPL prudenziale; il pulsante di selezione appare solo per alternative entro tale finestra. L’azione di registrazione usa la strategia scelta.
- Service Worker network-first per risorse same-origin con fallback cache offline; cache versionata `gpl-v2-12-0`.
- Manifest: icone `any` e `maskable` separate.
- ZIP di rilascio senza file test.

## v2.11.1 — BEST dinamico
- BEST dinamico per prezzo GPL minimo di direzione, incluse aree PB e parità.
- RIF. pari o inferiore alla media GPL direzionale.
- PB mantiene la provenienza Prezzi Benzina.
- Riepilogo dinamico su 50 L, intervalli lunghi e andamento prezzi.

