## v2.21.3 — correzione avvio per inizializzazione road (17 dicembre 2026)

- Risolto l'errore bloccante `Cannot access 'road' before initialization`: `road()` è ora una function declaration disponibile durante `load()` e le migrazioni iniziali.
- Nessuna modifica allo schema o alle chiavi di archiviazione e nessuna operazione di cancellazione. Al primo avvio può completarsi la migrazione già prevista delle progressive delle aree Arno e, se corrispondente, della posizione del viaggio attivo; prezzi, impostazioni, rifornimenti e storico vengono conservati.
- Aggiornati cache-busting e Service Worker a `gpl-v2-21-3`; aggiunto un test di regressione per l'ordine di inizializzazione.

# CHANGELOG

## v2.21.2 — hotfix avvio e navigazione (17 dicembre 2026)

- Aggiunta una navigazione di emergenza inline: le cinque schede restano selezionabili anche se `app.js` non viene caricato o l’inizializzazione si interrompe.
- Gli errori di caricamento e gli errori JavaScript di avvio vengono mostrati in un avviso leggibile; la versione applicativa compare solo dopo l’avvio effettivo del motore.
- Collegamento anticipato dei gestori di navigazione prima delle operazioni che possono fallire; errori di rendering di una scheda non bloccano le altre.
- La normalizzazione iniziale delle aree è protetta: un errore in `ensureArnoStations()` non impedisce l’avvio della UI.
- Cache-busting di `app.js` e `area-name-normalization.js` con versione 2.21.2 e nuova cache Service Worker `gpl-v2-21-2`.
- Verificati avvio normale, errore forzato in inizializzazione, errore nella normalizzazione iniziale, navigazione d’emergenza e archivio locale in modalità recupero.
- **129/129 test automatici superati**. Firebase config e regole Firestore invariati; `prezzi.json` escluso.

## 2.21.2 – Hotfix avvio e navigazione
- Bootstrap di navigazione sempre attivo prima dell'inizializzazione applicativa.
- Diagnostica visibile per errori di caricamento o avvio JavaScript; versione mostrata solo dopo l'avvio effettivo del motore.
- Cache-busting esplicito di app.js e area-name-normalization.js e nuovo cache name Service Worker.
- Inizializzazione delle aree protetta da errori: non deve più impedire l'avvio della UI.


## v2.21.1 — protezione dati locali e separazione account (17 dicembre 2026)

- Aggiunta `schemaVersion` esplicita allo stato locale e alle sezioni sincronizzate con Firestore; le migrazioni locali creano una copia preventiva prima di trasformare lo schema.
- Il caricamento dei dati locali non riparte più silenziosamente da zero in caso di JSON illeggibile o schema futuro: tenta le copie di sicurezza, conserva il contenuto originale, blocca salvataggi/sincronizzazione e mostra un avviso persistente con esportazione del contenuto raw.
- Introdotti archivi locali separati per UID Google. Al primo accesso l’archivio legacy viene associato al primo account esplicitamente autenticato; i successivi cambi account salvano il vecchio archivio e caricano quello del nuovo UID senza fondere i dati.
- Le risposte Firebase avviate da un account precedente non possono essere applicate dopo un cambio account; le sincronizzazioni del nuovo account vengono accodate.
- Le scritture Firestore vengono omesse quando i documenti non hanno modifiche sostanziali (il solo `updatedAt` non conta), riducendo scritture e conflitti inutili.
- Corretta l’etichetta della provenienza prezzo: distingue fonte dell’area e origine del prezzo attivo, dando priorità alla provenienza esplicita del prezzo invece di dedurla dalla presenza dell’area su PB.
- Aggiunti test di protezione dati, cambio account, race di autenticazione, provenienza prezzi e modalità di recupero; il workflow applicativo include anche la nuova suite. Verifica finale locale: **125/125 test automatici superati**.
- Firebase config e regole Firestore non modificati. `prezzi.json` escluso dal pacchetto. Cache Service Worker aggiornata a `gpl-v2-21-1`.

## v2.21.0 — controllo workflow MIMIT e data prezzo nelle aree (17 dicembre 2026)

- Aggiornato il workflow GitHub attivo `.github/workflows/prezzi.yml`: due esecuzioni giornaliere alle 06:20 e 10:00 Europe/Rome, avvio manuale, Node 24 e azioni aggiornate. Il job MIMIT è separato dalla validazione dell’app, così i test dell’interfaccia non bloccano la pubblicazione del listino.
- Rafforzato il parser MIMIT: download con timeout e retry, download ripetuto della coppia CSV in caso di disallineamento, validazione della data snapshot, soglia minima impianti GPL, controllo della copertura rispetto al precedente `prezzi.json`, blocco dei rollback e nessun commit se cambia soltanto `generatedAt`.
- Verificato il parser con i due CSV MIMIT caricati dall’utente: estrazione 16/12/2026, anagrafica 16/12/2026, 284 impianti autostradali con GPL, 291 righe GPL, 0 prezzi scartati e 6 duplicati fisici accorpati.
- Aggiunta accanto al nome di ogni area nella scheda Piano e nel report PRE-VIAGGIO l’età del prezzo tra parentesi, senza orario: verde 0–2 giorni, arancione 3–14 giorni, rosso oltre 14 giorni, grigio se non disponibile. MIMIT usa la comunicazione del gestore (se assente, la data snapshot); prezzo personale l’ultima modifica/conferma; altre fonti il timestamp importato.
- Rimossa dalla riga del Piano la vecchia dicitura con data/ora estesa per evitare duplicazioni e mantenere una visualizzazione compatta.
- Versione interfaccia, `APP_VERSION`, cache Service Worker e documentazione allineate a 2.21.0.
- Verifica locale: **111/111 test automatici superati**; sintassi app/parser/service worker, parsing YAML dei due workflow, 115 ID HTML univoci e 106 riferimenti statici JS presenti. Parser provato anche sui CSV MIMIT reali caricati dall’utente.
- Firebase, regole Firestore, dati personali e `prezzi.json` non modificati/inclusi nel pacchetto.

## v2.20.9 — preparazione del piano separata dall’avvio del viaggio (16 dicembre 2026)

- **Calcola / aggiorna il piano** prepara o ricalcola una simulazione senza avviare la sessione. Il risultato viene conservato come anteprima (`planPreview`).
- Aggiunto **Avvia il viaggio**, con conferma esplicita: soltanto dopo il comando vengono registrati orario effettivo, baseline delle autonomie e previsione iniziale.
- Introdotto uno stato visibile e persistente `planned` / `active` nella scheda Piano e nella scheda Rifornimenti.
- I rifornimenti **Prima della partenza** sono registrati separatamente, non attivano la sessione e non entrano nei riepiloghi di consumo/spesa del viaggio. Restano consultabili come rifornimenti pre-partenza.
- Se vengono modificati autonomia, posizione, margine o contachilometri dopo il calcolo, il comando di avvio resta disabilitato finché il Piano non viene ricalcolato.
- Il comando di chiusura/archiviazione è disponibile soltanto quando il viaggio è attivo. Al termine la sessione torna allo stato `planned`.
- Ricalcolare il Piano durante il viaggio non cambia la baseline iniziale.
- Migrazione compatibile: le vecchie sessioni con posizione o registrazioni di viaggio vengono mantenute attive; un vecchio piano senza evidenze di viaggio viene conservato come anteprima da avviare esplicitamente.
- Aggiunti test specifici per separazione piano/sessione, avvio esplicito, rifornimenti pre-partenza, modifica dei parametri, chiusura e migrazione legacy.
- Verifica locale: **103/103 test automatici superati**; `node --check` su app, parser MIMIT, service worker e normalizzatore. HTML: 115 ID univoci, 106 riferimenti statici JS presenti e asset locali verificati.
- Nessuna modifica a Firebase, regole Firestore o prezzi personali; `prezzi.json` escluso. Cache Service Worker aggiornata a `gpl-v2-20-9`.

## v2.20.9 — preparazione del piano separata dall’avvio del viaggio (16 dicembre 2026)

- **Calcola / aggiorna il piano** prepara o ricalcola una simulazione senza avviare la sessione di viaggio. Il piano resta memorizzato come anteprima (`planPreview`).
- Aggiunto il comando esplicito **Avvia il viaggio**: richiede un piano valido e conferma dell’utente; solo allora registra partenza effettiva, baseline delle autonomie e previsione iniziale.
- Stato di viaggio esplicito (`planned` / `active`) con indicatore visibile nella scheda Piano e nella scheda Rifornimenti.
- I rifornimenti registrati come **Prima della partenza** sono marcati separatamente, non avviano il viaggio e non entrano nei riepiloghi di consumo/spesa della sessione. Restano consultabili come rifornimenti pre-partenza.
- I rifornimenti selezionati come “in viaggio” prima dell’avvio vengono comunque registrati come pre-partenza; non possono attivare accidentalmente la sessione.
- Il comando di chiusura/archiviazione è disponibile soltanto quando il viaggio è effettivamente attivo. Al termine la sessione torna allo stato `planned`.
- Durante un viaggio attivo, ricalcolare il Piano non cambia la baseline iniziale; continua invece ad aggiornare i dati operativi e i campioni previsti.
- Migrazione compatibile: le vecchie sessioni con posizione o registrazioni di viaggio vengono mantenute attive; un vecchio piano senza evidenze di viaggio diventa un’anteprima da avviare esplicitamente.
- Aggiunti test specifici per separazione piano/sessione, avvio esplicito, rifornimenti pre-partenza, chiusura e migrazione legacy.
- Nessuna modifica a Firebase, regole Firestore o prezzi personali; `prezzi.json` escluso. Cache Service Worker aggiornata a `gpl-v2-20-9`.

## v2.20.8 — questionario viaggio differito, recuperabile e modificabile (16 dicembre 2026)

- Il questionario viene compilato dallo Storico anche dopo la chiusura del viaggio; i dati inseriti sono salvati progressivamente in locale e sincronizzati con Firebase quando chiudi la schermata e ripristinati se la schermata viene chiusa per errore.
- Una bozza non aggiorna l'apprendimento: soltanto il salvataggio esplicito del questionario aggiorna i dati del viaggio, senza creare un nuovo viaggio o duplicare il campione.
- Aggiunta la modifica successiva di clima, occupanti, bagagli, numero/tempo delle soste, orari effettivi, durata prevista Waze/Google Maps e cause di ritardo.
- Migliorata la valutazione del ritardo: confronto tra tempo di marcia reale (durata meno soste) e previsione del navigatore; per tratte lunghe resta il controllo porta-a-porta di 8 ore.
- La selezione “Nessun imprevisto / previsione non realistica” è esclusiva rispetto alle altre cause.
- La compilazione successiva conserva un tempo di guida già inserito al termine del viaggio se non viene specificata la durata delle soste; quando le soste sono note, ricalcola il tempo di marcia.
- Le icone funzionali sono presenti nelle schede principali per rendere più immediata la navigazione.
- L’apprendimento descrittivo distingue climatizzatore (acceso/spento/parziale), fasce di occupanti (1–2, 3, 4–5) e bagagli (leggeri/normali/pieni), senza modificare automaticamente i consumi di riferimento.
- La bozza resta marcata come non salvata in caso di errore di scrittura locale, così l’utente può ritentare senza perdere i campi già presenti in memoria.
- Verifica locale: **93 test automatici superati**; sintassi JavaScript, parsing HTML/CSS e workflow YAML controllati.
- Migliorato il merge cloud: le bozze più recenti sono riconosciute tramite `surveyDraftUpdatedAt`.
- Nessuna modifica a Firebase, regole Firestore, listini o prezzi manuali; `prezzi.json` escluso dal pacchetto.

## v2.20.7 — chiusure entro 48 ore, BEST evidenziate e report informativo sempre stampabile (14 dicembre 2026)

- Le chiusure/indisponibilità Autostrade vengono mostrate e considerate dal Piano solo se aggiornate da non oltre 48 ore (un aggiornamento MIMIT/PB non rinnova la data delle chiusure) e se l'evento è in corso o ricade entro le 48 ore successive all'aggiornamento. Gli avvisi senza orario restano visibili per la stessa finestra temporale.
- La scheda Piano evidenzia con fondo verde tenue e badge le aree BEST (prezzo minimo dinamico della direzione selezionata); l'evidenziazione è soltanto visiva e non modifica il consiglio di sosta.
- Il report PRE-VIAGGIO può essere aperto e stampato anche senza conferma della stima benzina e senza autonomia GPL inserita. In assenza dei km GPL diventa un report informativo delle aree, progressivi, distanze e prezzi; non inventa consigli di sosta.
- Aggiunti test di regressione per finestra chiusure 48h, evidenziazione BEST e report senza dati serbatoio/autonomia.
- Cache Service Worker aggiornata a `gpl-v2-20-7`. Firebase e regole Firestore invariati; `prezzi.json` escluso.


## v2.20.6 — progressive automatiche Arno e segnalazioni pertinenti (14 dicembre 2026)
- Inserite Arno Ovest (A1 km 321,5) nella tratta Genova → Napoli a 261,1 km dalla partenza e Arno Est (A1 km 330,8) nella tratta Napoli → Genova a 431,2 km dalla partenza. Le progressive sono derivate dagli ancoraggi già calibrati di Badia Al Pino Ovest/Est e dalla differenza dei km autostradali sulla stessa carreggiata.
- Rimosse Arno Est e Arno Ovest dalle aree da completare/posizionare; la migrazione conserva prezzi personali, conferme, cronologia e dati importati, corregge direzione e progressiva e rimuove duplicati pendenti.
- Applicata la stessa normalizzazione durante la fusione Firebase: vecchi record cloud non possono riportare Arno tra le aree pendenti.
- Corretto il filtro “Aree da verificare”: la sola etichetta INSERITO DA TE / CONFERMATO DA TE non genera più una falsa anomalia. Restano visibili problemi effettivi, differenze con prezzi personali protetti, prezzi automatici non utilizzabili e chiusure/disponibilità.
- Esplicitato il motivo di ogni segnalazione; normalizzazione dei nomi area compatibile con località tra parentesi.
- Aggiornata cache Service Worker a `gpl-v2-20-6`. `prezzi.json`, configurazione Firebase e regole Firestore non modificati.
- Verifica locale: **75/75 test automatici superati**; sintassi JavaScript controllata per app, parser e service worker.
- Aggiunti test di regressione per progressiva, migrazione, conservazione del prezzo personale, cloud merge e filtro delle segnalazioni.

## v2.20.5 — verifica prezzi, aree e cancellazione viaggi (14 dicembre 2026)
- Chiarita nell’interfaccia la differenza tra **snapshot MIMIT** (fotografia dei prezzi in vigore alle 08:00 della data di estrazione) e **file elaborato** (data/ora in cui l’archivio è stato generato). Il timestamp di generazione non viene più presentato come se fosse la data dei prezzi.
- Ridotto il rumore degli avvisi di anzianità: una comunicazione MIMIT fino a 14 giorni non genera un richiamo automatico; tra 15 e 30 giorni appare un avviso informativo; oltre 30 giorni il prezzo automatico resta escluso da BEST e Piano. I prezzi personali protetti restano utilizzabili.
- Corretto il caso dei prezzi coincidenti con MIMIT/PB che risultavano ancora “da verificare” dopo un abbinamento riuscito; le segnalazioni risolte vengono rimosse, senza cancellare differenze reali sui prezzi personali.
- Confermate le direzioni: San Nicola Est e Arno Est sulla tratta Napoli → Genova; San Nicola Ovest e Arno Ovest sulla tratta Genova → Napoli. Arno Est è aggiunta alle aree da completare con ID Prezzi Benzina 24615 e km autostradale A1 330,8; non viene inventata la progressiva da Napoli, che va confermata manualmente.
- Aggiunto **Annulla viaggio e riparti da zero**: elimina la sessione attiva senza archiviarla e azzera i campioni automatici non attribuibili con certezza a un singolo viaggio, conservando i viaggi archiviati, i prezzi manuali, le aree e gli override manuali.
- Aggiunta l’eliminazione del singolo viaggio dallo Storico e il comando per eliminare tutto lo storico. L’operazione dichiara che l’apprendimento automatico globale viene azzerato perché oggi i campioni non sono separati per viaggio; i dati personali non correlati restano.
- Aggiunti tombstone e timestamp di reset nella sincronizzazione Firebase: le cancellazioni di viaggi, log e apprendimento non vengono ripristinate da copie cloud più vecchie. Gli ID dei viaggi legacy sono deterministici anche in caso di riordino dello storico; le cancellazioni conservano sia l’ID precedente sia la chiave canonica, impedendo il ripristino di vecchie copie cloud.
- Migliorata la migrazione di Arno Est: un’eventuale progressiva non confermata viene spostata tra le aree da completare; l’area entra nel Piano solo dopo inserimento esplicito dei km progressivi dal punto di partenza.
- Aggiunti test di regressione per cancellazione, annullamento, sincronizzazione Firebase, migrazione Arno Est, snapshot e anzianità dei prezzi.
- Aggiornata la cache Service Worker a `gpl-v2-20-5`. `firebase-config.js` e `firestore.rules` sono inclusi come copie invariate; `prezzi.json` è escluso dal pacchetto e non viene modificato.
- Verifica locale: **72/72 test automatici superati**; `node --check` su `app.js`, parser MIMIT e service worker.

## Versioni precedenti

## v2.20.4 — Correzione colonna MIMIT nella lista aree (11 dicembre 2026)
- Corretta la causa del collasso della colonna nome nell'elenco «Aree e prezzi lungo il percorso»: il testo esteso MIMIT non è più contenuto nella colonna del prezzo.
- La descrizione di provenienza/aggiornamento è resa su una riga dedicata a tutta larghezza, con ritorno a capo naturale; prezzo e nome restano su colonne separate.
- Aggiunti test di regressione specifici per struttura HTML e regole CSS responsive della lista aree.
- Nessuna modifica a logica prezzi, calcolo del piano, dati personali, Firebase, regole Firestore o collegamenti Prezzi Benzina.
- Verifica tecnica: **61/61 test superati**. Cache Service Worker `gpl-v2-20-4`.

## v2.20.3 — Correzione layout smartphone (11 dicembre 2026)

- Risolto il restringimento anomalo delle schede “Aree da verificare” su schermi stretti: nome, stato e descrizioni non vengono più compressi in colonne di pochi pixel.
- Badge di stato e metadati MIMIT possono andare a capo in modo ordinato e non si sovrappongono al nome dell’area.
- Pulsanti di modifica, conferma e Prezzi Benzina mantengono larghezza leggibile; sui display più stretti si dispongono in colonna.
- Reso responsive anche l’elenco “Aree e prezzi lungo il percorso”.
- Nessuna modifica alla logica di piano, ai prezzi, alla mappatura Prezzi Benzina o a Firebase. Cache Service Worker aggiornata a `gpl-v2-20-3`.
- Aggiunti test di regressione per intestazioni, testi e pulsanti responsive; verifica finale: **60/60 test superati**.

## v2.20.2 — Affidabilità sincronizzazione e controllo autonomia (11 dicembre 2026)
- La sincronizzazione MIMIT distingue prezzi effettivamente cambiati da metadati: una variazione del solo `generatedAt` non invalida il piano e non genera salvataggi/sincronizzazioni superflui.
- Se il viaggio è in corso (posizione oltre zero, rifornimenti/log presenti o preventivo iniziale attivo), l'import manuale conserva il piano corrente e salva i dati localmente; il nuovo listino sarà disponibile ai successivi ricalcoli. Anche la sincronizzazione cloud viene differita durante il viaggio e riprende alla chiusura, per non sovrascrivere il piano in uso.
- L'importazione MIMIT dall'app è ora manuale tramite **Aggiorna prezzi**. GitHub continua a preparare `prezzi.json` alle 06:20 e alle 10:00 Europe/Rome e con avvio manuale da Actions.
- Il livello benzina predefinito (50% di 50 L) è mostrato come stima non misurata e richiede conferma esplicita prima di entrare nel piano. L'autonomia letta dal cruscotto, se inserita, prevale; la conferma viene azzerata quando cambiano livello, capacità o consumo benzina e a ogni nuovo viaggio.
- L'anagrafica e il file prezzi MIMIT possono differire al massimo di un giorno; la data del file prezzi resta la data dello snapshot e il disallineamento viene registrato. Oltre un giorno l'import viene bloccato.
- I test della app sono separati dai test del parser MIMIT: un errore UI non blocca la generazione dei prezzi. Aggiunti test per piano in viaggio, conferma benzina e disallineamento MIMIT.
- Service Worker: fallback offline alla shell soltanto per richieste di navigazione; richieste di JS/JSON/CSS non ricevono più index.html come risposta di ripiego.
- Workflow GitHub: rebase prima del push per riallinearsi a commit concorrenti. Normalizzazione dei nomi MIMIT condivisa tra app e parser.
- Sincronizzazione cloud ulteriormente protetta: gli aggiornamenti pianificati vengono accodati senza timer durante il viaggio; se il viaggio inizia mentre una transazione è già in corso, la risposta remota non viene applicata al dispositivo. La sincronizzazione riprende al salvataggio di chiusura.
- Documentazione allineata al conteggio test e ai limiti esistenti di sincronizzazione Firestore (soglia prudenziale 850 KB per documento); nessuna modifica alle regole o alla configurazione Firebase.
- Verifica finale: **56/56 test superati**; sintassi JavaScript verificata per app, parser MIMIT, service worker e normalizzatore condiviso.
- Cache Service Worker aggiornata a `gpl-v2-20-2`.

## v2.20.1 — Collegamenti Prezzi Benzina completi


- Aggiunti gli ID verificati di Arno Ovest (8600) e San Nicola Ovest (11027), mancanti nella mappa della versione precedente.
- Il pulsante Prezzi Benzina compare ora in tutte le schede area, incluse le anomalie e le aree in attesa di posizionamento.
- Per le aree con ID verificato apre direttamente la scheda del distributore; per quelle senza ID propone l'apertura della ricerca generale Prezzi Benzina, senza inventare identificativi.
- Aggiornata la cache Service Worker a `gpl-v2-20-1`.


## v2.20.0 — Doppio carburante, sicurezza e leggibilità
- Aggiunta stima automatica della benzina quando il campo autonomia benzina viene lasciato vuoto: capacità iniziale configurata a 50 L e livello predefinito al 50% (circa 25 L), con autonomia derivata dal consumo benzina configurato/appreso. Un valore inserito dal cruscotto continua ad avere precedenza.
- Conservato il tracciamento del valore stimato durante il piano; dopo un rifornimento effettivo il valore viene aggiornato dal modello e non viene riportato automaticamente alla metà del serbatoio.
- La benzina è mostrata come supporto di continuità; la riserva GPL protetta di 80 km e la finestra prudenziale continuano a guidare la raccomandazione della prima sosta. Il piano indica se prevede consumo benzina e quanto supporto stima.
- Aggiunto un indicatore semaforico basato sulla distanza della più vicina area GPL valida rispetto alla finestra prudenziale.
- Tema azzurro chiaro, palette semantica per GPL/benzina/prezzi/avvisi e caratteri leggermente più grandi, mantenendo un'interfaccia mobile compatta.
- Avviso offline in primo piano e stato rete aggiornato agli eventi online/offline.
- Aggiunti esportazione backup completo in JSON e controllo diagnostico non distruttivo di duplicati, prezzi anomali, progressive fuori tratta e prezzi datati.
- Aggiunti test di regressione per stima benzina, override manuale, persistenza dell'autonomia calcolata e nuova interfaccia.
- Aggiornata cache Service Worker a `gpl-v2-20-0`.
- Nessuna modifica a Firebase, regole Firestore o `prezzi.json`.
- Verifica del rilascio: 44/44 test automatici superati; `node --check` su app, parser e service worker; HTML senza ID duplicati né riferimenti locali mancanti; CSS e manifest validati. La prova su Samsung reale resta da eseguire dopo il deploy.


## 2.19.1
- Corretto l'ordine di inizializzazione della tabella degli ID Prezzi Benzina: ora è disponibile prima del caricamento dei dati salvati, evitando l'interruzione dello script all'avvio.
- Nessuna modifica ai dati utente, a Firebase o al flusso di sincronizzazione.
- Aggiornata la cache del service worker per forzare il caricamento della versione corretta.

- Il report PRE-VIAGGIO non apre più una finestra popup: viene visualizzato in una schermata interna all'app, con comandi **Stampa / Salva PDF** e **Chiudi report**, pensata anche per browser Android/PWA.
- Conservata l'impaginazione A4 orizzontale, le tabelle e i consigli del report precedente.
- Aggiunti i collegamenti diretti alle schede Prezzi Benzina nelle segnalazioni di verifica, quando l'ID del distributore è stato verificato.
- Inseriti 28 abbinamenti ID per aree delle due tratte; le corrispondenze non certe (ad esempio Serravalle Sud) restano senza link, per evitare di aprire distributori sbagliati.
- Gli ID sono salvati come metadato dell'area; prezzi manuali, protezioni, Firebase e `prezzi.json` non vengono modificati.
- Cache Service Worker aggiornata a `gpl-v2-19-0`.

## v2.18.0 — Report PRE-VIAGGIO e riserva GPL (10 dicembre 2026)
- Aggiunto **Report PRE-VIAGGIO** nella scheda Piano, stampabile o salvabile in PDF, con impaginazione A4 orizzontale e struttura semplice sul modello del foglio Excel.
- Incluse entrambe le tratte con km autostradali, progressive, distanze tra aree, prezzi GPL, BEST/RIF./PB, confronto su 50 L e arrivo.
- Evidenziate visivamente le due aree più economiche per ciascuna direzione, senza alterare i consigli dell’algoritmo. La classifica include prezzi manuali/confermati validi.
- Per la direzione selezionata il report riporta autonomia iniziale, riserva protetta, finestra prudenziale e soste del piano ottimizzato; l’altra direzione resta una tabella di confronto.
- Esclusi data, ora, budget e dati post-viaggio.
- Riserva GPL predefinita portata a 80 km; migrazione del precedente default di 40 km.
- Cache Service Worker `gpl-v2-18-0`.

## v2.17.2 — Consolidamento tecnico e coerenza versione (10 dicembre 2026)
- Corretta la versione interna mostrata nella scheda Informazioni: ora coincide con quella dell'interfaccia (`2.17.2`).
- Ottimizzato il raggruppamento dei duplicati fisici MIMIT tramite bucket per nome canonico. Restano invariati alias, controllo autostrada, coordinate e progressiva chilometrica.
- Rifatto in un'unica scansione il calcolo del trend medio per fonte. Preservata la soglia di copertura precedente, che conta anche stazioni con prezzo valido ma timestamp non utilizzabile.
- Confermati `actions/checkout@v7`, `actions/setup-node@v7` e Node.js 24.
- Nessuna modifica a Firebase, alle regole Firestore o ai dati prezzi personali; `prezzi.json` non è incluso nel pacchetto.
- Cache Service Worker aggiornata a `gpl-v2-17-2`.

## v2.16.0 — Identità grafica e scheda Informazioni (10 dicembre 2026)
- Nuova icona applicativa personalizzata: emblema geometrico metallico ispirato all’identità Dacia, goccia GPL e strada su fondo verde. Versioni 192 px, 512 px e maskable distinte.
- L’icona è utilizzata nel manifest PWA, come icona browser, icona Apple Touch e nell’intestazione compatta.
- Aggiunto il pulsante Informazioni (ⓘ) nell’angolo superiore destro. Apre una scheda modale di sola lettura con versione, profilo Sandero, serbatoio STAKO, consumi e riserva attualmente configurati, distanze delle tratte, fonti prezzi, copertura e stato della sincronizzazione Firebase.
- Informazioni dinamiche: valori di consumo/capacità letti dalle impostazioni correnti, contatori aree/prezzi e stato cloud aggiornati all’apertura della scheda.
- Dialog accessibile e responsive, chiudibile dal pulsante, cliccando fuori o con Esc.
- Cache Service Worker aggiornata a `gpl-v2-16-0`.

## v2.17.1 — Segnalazioni MIMIT pertinenti (10 dicembre 2026)
- Rimossa dal messaggio di aggiornamento la segnalazione generica sul numero di righe CSV anomale: il parser non può stabilire a quale area preimpostata appartengano righe che non riesce a interpretare.
- I contatori e gli esempi delle righe anomale restano nel file tecnico `prezzi.json`; le protezioni sulla qualità dei CSV e il blocco delle estrazioni non affidabili non cambiano.
- Il resoconto continua a mostrare le aree effettivamente previste nelle tratte che non trovano una corrispondenza MIMIT certa, senza abbinamenti per supposizione.
- Cache Service Worker aggiornata a `gpl-v2-17-1`.


## v2.17.0 — Verifica MIMIT e gestione prezzi manuali (10 dicembre 2026)
- Abbinamento MIMIT più prudente: nome normalizzato, autostrada obbligatoriamente coincidente e controllo delle progressive quando disponibili; introdotti alias limitati per San Nicola e Monte di Quiesa.
- Duplicati della stessa pompa fisica raggruppati solo quando nome, ramo, coordinate e km sono coerenti; gli ID originari restano disponibili per abbinamenti futuri.
- Scelta del prezzo GPL: se esiste una modalità comunicata negli ultimi 30 giorni, le modalità più vecchie non vengono preferite; quando tutte sono datate si mostra la più recente con avviso.
- Prezzi MIMIT oltre 7 giorni segnalati; oltre 30 giorni esclusi da BEST e Piano fino a conferma o modifica personale.
- In Aree da verificare, i pulsanti Conferma prezzo e Modifica manualmente funzionano anche per le aree non posizionate. La modifica apre un editor dedicato, salva il prezzo come personale e lo protegge dalle importazioni successive; la conferma riduce le segnalazioni ripetute di aree MIMIT non abbinate.
- Corretti i riferimenti `dataset` dei pulsanti Modifica manualmente: il click apriva il dialogo senza passare l’ID/chiave corretti. Collegato anche il pulsante Annulla in fondo al dialog.
- Il report MIMIT conteggia separatamente le aree senza abbinamento già verificate manualmente; il parser conserva esempi delle righe anagrafiche/prezzi anomale.
- Secondo aggiornamento automatico spostato alle 10:00 Europe/Rome; GitHub Actions aggiornate a runtime Node.js 24.
- Cache Service Worker aggiornata a `gpl-v2-17-0`.

## v2.15.4 — Resoconto MIMIT per direzione (10 dicembre 2026)
- Il risultato dell'aggiornamento MIMIT è suddiviso in Genova → Napoli e Napoli → Genova, con contatori separati per prezzi aggiornati, prezzi personali sovrascritti su autorizzazione, prezzi personali diversi conservati, prezzi personali coincidenti, importazioni più recenti mantenute e aree senza corrispondenza certa.
- Aggiunto il totale generale delle due tratte; eventuali aree prive di direzione determinabile sono mostrate in una sezione separata e incluse nel totale, senza attribuzioni arbitrarie.
- Le aree senza corrispondenza sono deduplicate per direzione e nome nel riepilogo; la logica di abbinamento e aggiornamento dei prezzi non è stata modificata.
- Resoconto MIMIT impaginato in riquadri compatti e responsive, senza aumentare il numero di schede dell'app. Cache Service Worker `gpl-v2-15-4`.

## v2.15.3 — Sovrascrittura consapevole e conferma prezzi (10 dicembre 2026)
- Il comando manuale di aggiornamento MIMIT e l'importazione Autostrade/Prezzi Benzina chiedono conferma solo se il nuovo prezzo GPL differisce da un prezzo inserito o confermato dall'utente; la decisione prevale sulla data dei due dati.
- Prezzi identici non fanno perdere la proprietà personale e non generano una richiesta inutile. Se il prezzo personale viene mantenuto, la rilevazione in arrivo è conservata e mostrata come proposta non applicata; se la sostituzione viene autorizzata, il valore personale precedente resta nello storico.
- Protezione, richiesta di conferma e possibilità di sovrascrittura estese anche alle aree non ancora posizionate; MIMIT può aggiornare i prezzi delle aree pendenti.
- In “Aree da verificare” compaiono anche le aree base modificate manualmente; le etichette distinguono inserito da te, confermato da te, MIMIT, Autostrade, PB e prezzo sovrascritto.
- Chiusure raggruppate per fascia oraria e mese, in formato compatto. Il trend personale non mescola più prezzi pagati e prezzi di listino confermati.
- Aggiunti test per prezzi uguali/diversi, sovrascrittura autorizzata, protezione delle aree pendenti e raggruppamento delle chiusure. Cache Service Worker `gpl-v2-15-3`.

## v2.15.2 — Conferma e sovrascrittura controllata dei prezzi

- Quando un aggiornamento MIMIT o un'importazione Autostrade/Prezzi Benzina incontra prezzi già inseriti o confermati personalmente, l'app chiede se mantenerli oppure sovrascriverli con la nuova rilevazione, anche quando il dato personale è più recente. Gli aggiornamenti automatici programmati continuano invece a rispettare la priorità dei prezzi personali senza mostrare finestre di conferma.
- La scelta di sovrascrittura viene applicata anche alle aree da completare successivamente; lo storico conserva la precedente rilevazione personale.
- In “Aree da verificare” sono distinti i prezzi automatici, Autostrade, PB, quelli inseriti manualmente e quelli confermati esplicitamente con “Conferma prezzo”.
- Il pulsante “Conferma prezzo” blocca il valore corrente come prezzo personale; le successive importazioni lo rispettano fino a una nuova autorizzazione esplicita a sovrascriverlo.
- Le chiusure sono visualizzate in forma compatta (data e fascia oraria), senza ripetere il testo lungo dell'avviso Autostrade. Le note non interpretabili restano segnalate per verifica.
- Cache Service Worker aggiornata a `gpl-v2-15-2`.

## v2.15.1 — Pacchetto consolidato (10 dicembre 2026)
- Integrata la semplificazione di installazione della 2.14.1 senza ripristinare il vecchio parser MIMIT: resta il motore robusto e testato della 2.15.0.
- ZIP con file direttamente nella radice, senza cartella contenitore.
- Aggiunto `prezzi.yml` nella radice come modello aggiornato e identico al workflow attivo, da copiare in `.github/workflows/prezzi.yml` solo se il caricamento GitHub omette la cartella nascosta.
- Mantenuti due aggiornamenti programmati in `Europe/Rome` (06:20 e 09:25), avvio manuale, test, controlli CSV, associazione prudente e separazione self/servito.
- Service Worker cache versionata `gpl-v2-15-1`.

## v2.15.0 — Prezzi MIMIT robusti e aggiornamento mattutino (10 dicembre 2026)
- Workflow GitHub Actions con due tentativi in ora italiana: 06:20 prima delle partenze e 09:25 dopo la finestra di pubblicazione, più avvio manuale. Usa `Europe/Rome` per adeguarsi automaticamente all'ora solare/legale.
- Spiegazione chiara della latenza MIMIT: il CSV rappresenta i prezzi in vigore alle 08:00 della data `Estrazione`; il Ministero pubblica quotidianamente i dati del giorno precedente alla pubblicazione. L'app mostra la data reale dello snapshot e non lo presenta come prezzo in tempo reale.
- Parser CSV robusto per pipe, campi quotati, separatori interni, BOM e righe anomale; output atomico e protezione del precedente `prezzi.json` se i dati sono vecchi o incompleti.
- Abbinamento delle aree per nome esatto normalizzato e autostrada compatibile; i casi dubbi restano da verificare invece di ricevere prezzi potenzialmente errati.
- Self/servito distinti, ultima comunicazione del gestore e snapshot salvati separatamente; prezzo minimo tra le modalità disponibili esposto con l'indicazione della modalità.
- MIMIT incluso nello storico dei prezzi e nel trend medio direzionale, senza mescolare fonti diverse.
- Aggiornamento MIMIT all'apertura, al ritorno in primo piano e quando torna la connessione; cache Service Worker `gpl-v2-15-0`.
- README aggiornato; test automatici del parser MIMIT inclusi nel workflow.

## v2.14.0 — Prezzi automatici MIMIT (10 dicembre 2026)
- Nuovo pulsante «Aggiorna prezzi» nella scheda Prezzi e aggiornamento automatico all'apertura (se l'ultimo ha più di 12 ore).
- Lavoro giornaliero GitHub Actions (`.github/workflows/prezzi.yml`, `scripts/prezzi.mjs`) che genera `prezzi.json` dai dati aperti del Ministero: impianti autostradali con prezzo GPL.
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

