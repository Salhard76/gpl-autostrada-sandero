# GPL Autostrada · Dacia Sandero Stepway Eco-G 120 (v2.14.1)

PWA compatta e ottimizzata per smartphone per pianificare le soste GPL sulla tratta Genova ⇄ Napoli. Mantiene Firebase/Google Sign-In e la sincronizzazione privata PC ↔ telefono.

## Importazione essenziale Autostrade.it

Quando incolli una lista Autostrade, l'app conserva soltanto:
- nome area, autostrada/ramo, direzione e km: servono al posizionamento sul percorso;
- prezzo GPL (e soltanto GPL);
- chiusure dell'intera area/distributore che si sovrappongono alla fascia 07:00–22:00.

Sono ignorati benzina, gasolio, metano, HVO, AdBlue, prezzi di altri carburanti, ricariche elettriche, marchi di distributori/ristoro, servizi igienici, camper service e note non pertinenti al rifornimento. Una chiusura notturna interamente esterna alla fascia 07:00–22:00 (ad es. 22:00–06:00) non viene importata. Un evento notturno che tocca anche la fascia di utilizzo (es. 21:00–06:00) viene conservato per sicurezza perché può interessare un arrivo alle 21:30. Una chiusura totale senza orari leggibili viene segnalata e l'area non viene proposta finché non viene verificata manualmente.

Se il prezzo GPL manca o non è leggibile, l'area viene mostrata in “Aree da verificare” e non viene usata per consigliare una sosta. I prezzi confermati manualmente o registrati da un rifornimento hanno sempre priorità rispetto alle nuove importazioni. Quando arriva una lista Autostrade più recente, questa sostituisce le vecchie chiusure e gli avvisi importati risolti: una chiusura non rimane attiva se non è più presente nella nuova lista.

## Layout smartphone

Interfaccia compatta a cinque schede: Piano, Aree, Rifornimento, Auto e Riepilogo. La schermata Piano mostra in primo piano autonomia, posizione, finestra prudenziale e una sola sosta consigliata. Le alternative e la spesa complessiva sono raccolte in un pannello chiudibile. I parametri secondari, l’apprendimento, la chiusura viaggio e l’inserimento manuale sono richiudibili; comandi e campi sono dimensionati per il tocco su smartphone.

## Profilo auto

- Dacia Sandero Stepway Extreme MY25 Eco-G 120.
- Consumi di riferimento: 7,2 L/100 km GPL e 5,7 L/100 km benzina (valori base, personalizzabili e appresi dai rifornimenti).
- Serbatoio STAKO T65006212: 62 L lordi e 49 L caricabili di riferimento, da targhetta fornita dall'utente.
- Riserva GPL predefinita 40 km; margine autostradale +20%.

## Sincronizzazione Firebase

Il pacchetto contiene la configurazione pubblica dell'app Web Firebase. Non contiene credenziali amministrative. Authentication Google deve essere abilitato, `salhard76.github.io` deve essere autorizzato e Firestore deve usare regole private basate su `request.auth.uid == userId`.

Regole attese:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

I dati locali vengono salvati in `localStorage` e copiati in un backup locale prima della prima unione cloud. I documenti Firestore sono divisi in `base`, `areas`, `records` e `learning`. La serializzazione ricorsiva codifica gli array annidati con un marcatore reversibile: Firestore non accetta array direttamente contenuti in altri array, anche se questi compaiono in oggetti di viaggio o piani memorizzati. Al download i valori vengono ripristinati nella struttura originale.

## v2.14.0 — Prezzi automatici (MIMIT)

Il prezzo GPL delle aree autostradali si aggiorna senza incollare liste, dai dati aperti del Ministero (MIMIT, Osservaprezzi carburanti, licenza IODL 2.0). I valori sono quelli in vigore alle 8 del giorno prima. Un lavoro giornaliero di GitHub Actions (definito interamente in `.github/workflows/prezzi.yml`) scarica i file del ministero e pubblica `prezzi.json` (solo impianti autostradali con GPL, circa 10 KB); l'app lo legge dallo stesso sito.

Attivazione, una sola volta, con un solo file (il programma è già dentro il workflow):
1. Su GitHub: **Add file → Create new file**, nome `.github/workflows/prezzi.yml` (digitando le barre GitHub crea le cartelle), incolla il contenuto del file `prezzi.yml` incluso nel pacchetto e premi **Commit changes**. Il caricamento da browser salta spesso le cartelle che iniziano con il punto, per questo conviene crearlo così.
2. Carica anche `prezzi.json` nella cartella principale (è già nel pacchetto).
3. Apri **Actions → Aggiorna prezzi GPL → Run workflow**. Da quel momento gira da solo ogni giorno (circa 09:25 in inverno, 10:25 in estate). Se la pubblicazione fallisce per permessi, in Settings → Actions → General imposta Workflow permissions su Read and write.
4. Nell'app, scheda **Prezzi → Aggiorna prezzi**. All'apertura l'aggiornamento parte da solo se l'ultimo ha più di 12 ore.

Regole: le aree si abbinano per nome (l'abbinamento si ricorda); se un'area ha più impianti con lo stesso nome vince il prezzo comunicato più di recente. I prezzi inseriti da te non vengono mai sovrascritti, né quelli già più recenti di quello del ministero. Le aree senza corrispondenza sono elencate sotto il pulsante. La lista incollata da Autostrade resta disponibile come alternativa.

## v2.13.1 — Versione consolidata

Unisce le progressive ricalcolate della 2.13.0 (Genova → Napoli 702,6 km; Napoli → Genova 710,7 km, distanza totale specifica per direzione) con il confronto in costo netto della 2.12.1.

- La migrazione delle progressive sposta anche la posizione del viaggio in corso, se coincideva con la vecchia progressiva di un'area migrata: così un'area già superata non ricompare “davanti” (a nord lo scarto arriva a circa 10 km). Vale sia per i dati locali sia per la fusione con Firebase.
- Se la prima sosta del piano ottimizzato coincide con il miglior prezzo raggiungibile, il piano viene calcolato una volta sola.
- Il calcolo arrotonda per difetto il carburante a ogni area attraversata (scelta prudenziale), quindi i costi dei piani sono precisi entro circa ±1 €: sotto 1 € di differenza l'app dichiara le due strategie equivalenti.

## v2.12.1 — Confronto strategie in costo netto

Nel confronto fra “prezzo migliore subito” e “spesa complessiva ottimizzata” le due cifre sono ora costi comparativi netti omogenei: rifornimenti, meno valore del GPL residuo all’arrivo, più penalità soste, con il dettaglio sotto (la differenza mostrata coincide con la differenza fra le due cifre). Prima erano rifornimenti lordi e non confrontabili. Il preventivo iniziale e il consuntivo di viaggio restano basati sulla spesa lorda.

## v2.12.0 — Ottimizzazione e correzioni
- Corretto il progressivo di Casilina Est (Napoli → Genova) da 109 a 101 km, con migrazione anche dei dati locali/cloud che avevano ancora il valore precedente.
- Il Piano conserva i campi digitati anche durante cambio scheda e aggiornamento Firebase; li applica solo premendo Calcola.
- Margine di sicurezza 0% selezionabile e gestito senza fallback involontario al 20%.
- Al ritorno in primo piano, l’orario di partenza automatico viene aggiornato; un orario modificato manualmente resta invariato.
- Ottimizzatore con benzina di supporto conteggiata cumulativamente in blocchi prudenziali da 5 km. Il piano principale propone una prima pompa entro la finestra GPL prudenziale; il piano economico complessivo può valutare anche l'uso di benzina prima della prima pompa e lo segnala esplicitamente quando supera quella finestra.
- Il Piano confronta “miglior prezzo raggiungibile subito” e “piano ottimizzato per l’intero viaggio”, mostrando prima sosta, rifornimenti stimati e differenza dell’indice economico. Il primo è vincolato alla finestra GPL prudenziale; l'alternativa economica può usare benzina prima della prima pompa e viene segnalata come scelta non equivalente alla sosta GPL sicura. Il comando per selezionare la prima sosta alternativa è mostrato soltanto quando questa rientra nella finestra prudenziale.
- Service Worker network-first per le risorse dello stesso dominio, con fallback cache offline e cache versionata v2.14.1.
- Manifest con icone separate per uso normale e maskable.
- Rilascio ripulito: test automatici esclusi dallo ZIP utente.

## Aggiornamento GitHub Pages

1. Estrai lo ZIP.
2. Nel repository GitHub usa **Code → Add file → Upload files**.
3. Carica i file contenuti nella cartella, sostituendo quelli esistenti nella radice.
4. Fai **Commit changes**.
5. Apri il sito e aggiorna; il Service Worker usa una cache nuova `gpl-v2-14-1`.

Non cancellare i dati del browser e non cambiare repository/indirizzo: il primo dispositivo conserva il backup locale prima della sincronizzazione.

## Riepilogo dinamico (v2.11.1)

La scheda Riepilogo è di sola visualizzazione e usa le aree e i prezzi attualmente presenti nell'app (`S.st`), non valori statici dell'Excel. Si aggiorna dopo importazioni, inserimenti manuali, registrazioni di rifornimenti e sincronizzazioni Firebase.

Per direzione mostra media GPL e relativo costo comparativo su 50 L, prezzo minimo corrente (separato dalla scelta BEST), aree BEST calcolate dinamicamente, selezione RIF., aree PB, tratti lunghi, distanze, chiusure, prezzi mancanti e andamento dei prezzi. La media della tratta viene confrontata fra importazioni sufficientemente complete; il trend della singola area confronta solo rilevazioni dello stesso tipo.

- **BEST**: migliore area dove rifornire secondo il prospetto dell’utente. Nel foglio fornito sono Flaminia Ovest (Genova → Napoli) e Flaminia Est (Napoli → Genova). È una scelta distinta dal prezzo minimo corrente e non viene riassegnata automaticamente.
- **RIF.**: selezione dei prezzi più convenienti. Nel prospetto originale le marcature corrispondono ai prezzi pari o inferiori alla media GPL della rispettiva direzione; il riepilogo ricalcola il criterio sui prezzi correnti disponibili.
- **PB**: area aggiunta manualmente da Prezzi Benzina perché non acquisita dalla lista Autostrade.it. Il contrassegno identifica la provenienza dell’area, non il prezzo più conveniente.
- **50 L**: base comparativa economica richiesta dall'utente; non rappresenta la capacità effettiva del serbatoio, che resta 49 L caricabili secondo la targhetta STAKO.
- **Tratto lungo**: intervallo superiore a 60 km, incluso il tratto dalla partenza alla prima area e dall'ultima area alla destinazione.
- **Andamento prezzo della singola area**: confronto fra rilevazioni successive dello stesso tipo (prezzi importati con importati; prezzi inseriti/pagati dall’utente con prezzi utente), salvate nello storico locale e sincronizzate con Firebase. Non mescola un prezzo pagato con un listino importato.
- **Andamento della media di tratta**: confronta le medie di due importazioni GPL con copertura di almeno il 75% delle aree posizionate. Una singola correzione manuale o un’importazione troppo parziale non viene spacciata per una variazione della media di tutta la tratta.

Il riepilogo resta una vista compatta. La scheda Piano continua a determinare le soste effettivamente consigliabili in base ad autonomia, margine di sicurezza e chiusure all'orario di arrivo.

Nota prestazioni: la benzina di supporto è contabilizzata cumulativamente in blocchi da 5 km; ogni tratta che richiede benzina viene arrotondata per eccesso nello stato del calcolo. È prudenziale e può richiedere qualche km di autonomia disponibile in più rispetto al consumo teorico. In un benchmark locale su Node desktop, con 40 aree e 300 km di autonomia benzina, una singola esecuzione del DP è passata da circa 3,45 s (v2.11.1) a circa 0,90 s (v2.12.0). Il confronto completo delle due strategie esegue due calcoli; i tempi effettivi dipendono dal dispositivo e dal numero di aree.
