# GPL Autostrada Sandero · v2.20.7

La versione 2.20.7 limita la visualizzazione e l'effetto sul Piano delle chiusure/indisponibilità di Autostrade a una finestra di 48 ore dall'ultimo aggiornamento della lista Autostrade (un aggiornamento prezzi MIMIT/PB non rinnova tale finestra); evidenzia visivamente le aree BEST nella tratta selezionata; rende il report PRE-VIAGGIO consultabile e stampabile anche quando non sono state confermate le impostazioni del serbatoio o non è stata inserita l'autonomia GPL. Senza autonomia GPL il report mostra le tabelle informative di entrambe le tratte e non calcola soste.

## v2.20.7 — chiusure 48h, BEST evidenziate, report informativo

- Chiusure e indisponibilità valide solo entro 48 ore dall'aggiornamento Autostrade; dati più vecchi o eventi successivi alla finestra non vengono mostrati né usati per escludere l'area.
- Aree BEST evidenziate nella scheda Piano con fondo differente e badge.
- Report PRE-VIAGGIO sempre consultabile/stampabile; con autonomie mancanti mostra comunque le due tabelle tratte senza simulare consigli di sosta.

La versione 2.20.6 posiziona automaticamente Arno Ovest (261,1 km da Genova) e Arno Est (431,2 km da Napoli), elimina le false segnalazioni dovute al solo stato “INSERITO/CONFERMATO DA TE” e rende esplicito il motivo di ogni elemento mostrato in “Aree da verificare”. La migrazione conserva prezzi personali e cronologia, rimuove i duplicati pendenti e viene applicata anche durante la fusione Firebase. La versione 2.20.5 aggiunge la verifica delle date MIMIT, riduce gli avvisi di anzianità non necessari e permette di annullare o cancellare viaggi con reset dell’apprendimento e sincronizzazione delle cancellazioni. La versione 2.20.4 corregge l’impaginazione della lista «Aree e prezzi lungo il percorso» su smartphone: il prezzo resta nella propria colonna e la descrizione MIMIT viene spostata su una riga dedicata a tutta larghezza. La versione 2.20.3 aveva già corretto le schede delle anomalie e i relativi pulsanti. La versione 2.20.2 consolida la sincronizzazione MIMIT, la protezione del piano durante il viaggio, la conferma esplicita della benzina stimata e i controlli offline. Conserva i collegamenti Prezzi Benzina, il report PRE-VIAGGIO, il doppio carburante, il tema azzurro, il backup e la diagnostica.

- Serbatoio benzina configurabile (predefinito 50 L) e livello iniziale predefinito 50%. Se non viene inserita l'autonomia benzina del cruscotto, l'app propone una stima dai litri e dal consumo configurato/appreso; richiede conferma esplicita prima di usarla nel piano.
- La benzina resta supporto di continuità: la riserva GPL protetta continua a guidare la scelta delle soste. La stima benzina non è una garanzia di autonomia reale.
- Aggiunto un indicatore semaforico che confronta la sosta GPL più vicina con la finestra prudenziale.
- Tema azzurro chiaro con caratteri leggermente più grandi e colori semantici per GPL, benzina, prezzi e avvisi.
- Avviso offline più visibile; le funzioni locali e i dati salvati restano consultabili senza rete, mentre aggiornamento MIMIT e sincronizzazione richiedono connessione.
- Aggiunta esportazione di backup completo JSON e controllo diagnostico non distruttivo.
- Firebase, regole Firestore e file `prezzi.json` non sono modificati.
- Import prezzi MIMIT nell'app solo su richiesta, dal pulsante **Aggiorna prezzi**; lo snapshot automatico GitHub viene preparato alle 06:20 e alle 10:00 Europe/Rome.
- Durante un viaggio l'import MIMIT conserva il piano mostrato; i nuovi prezzi vengono salvati localmente e diventano la base dei successivi ricalcoli. Anche la sincronizzazione cloud viene differita mentre il viaggio è attivo e riprende dopo la chiusura.
- L'anagrafica MIMIT può avere uno scarto massimo di un giorno rispetto al file prezzi; la data del file prezzi determina lo snapshot. Scarti maggiori bloccano la pubblicazione.
- La stima benzina (non una lettura reale) richiede conferma prima di essere usata nel piano. Ogni modifica a serbatoio, livello o consumo invalida la conferma.
- Limite di sicurezza Firestore: ogni documento esportato è controllato prima della scrittura e non supera la soglia prudenziale interna di 850 KB. Il backup JSON completo resta consigliato; lo storico non viene cancellato automaticamente.
- I test app e i test del parser prezzi sono in job separati: una regressione dell’interfaccia non blocca la pubblicazione del listino.
- Verifica tecnica del rilascio: **75 test automatici superati nella v2.20.6**, controlli `node --check` su app, parser, service worker e modulo di normalizzazione; test di regressione per MIMIT, piano, benzina, cloud e fallback offline. La prova finale su telefono reale resta necessaria dopo la pubblicazione.

## v2.20.6 — progressive automatiche Arno e segnalazioni pertinenti

- Aggiunte Arno Ovest (A1 km 321,5) alla tratta Genova → Napoli con progressiva 261,1 km e Arno Est (A1 km 330,8) alla tratta Napoli → Genova con progressiva 431,2 km. Progressive derivate dagli ancoraggi stradali già presenti: Badia Al Pino Ovest/Est e differenza dei km autostradali sulla stessa carreggiata.
- Rimosse entrambe le aree Arno dalle aree pendenti: non richiedono più il pulsante “Completa / posiziona”. La migrazione sposta i record pendenti nel Piano, corregge direzione e posizione, conserva prezzi personali, conferme e cronologia ed elimina eventuali duplicati.
- La stessa normalizzazione viene applicata anche durante la fusione Firebase, evitando che un vecchio record cloud ripristini Arno tra le aree da posizionare.
- La lista “Aree da verificare” non include più una stazione soltanto perché ha lo stato “INSERITO DA TE” o “CONFERMATO DA TE”: restano visibili problemi reali, differenze di prezzo protetto, prezzi automatici non utilizzabili e chiusure/disponibilità.
- Ogni scheda segnalata indica il motivo (prezzo/abbinamento, differenza protetta o chiusura/disponibilità), così una chiusura programmata non viene confusa con un errore di prezzo.
- Il confronto dei nomi area ignora anche località tra parentesi (es. “IP - Arno (Reggello) Ovest”) per associare correttamente i record importati.
- Aggiornata la cache Service Worker a `gpl-v2-20-6`; `prezzi.json`, Firebase e le sue regole non sono modificati.

## v2.20.6 — progressive Arno e segnalazioni pertinenti

Arno Ovest ed Est sono posizionate automaticamente sulle rispettive tratte, con progressive calcolate dagli ancoraggi già calibrati e senza pulsante manuale di posizionamento. Le aree da verificare mostrano solo problemi reali: uno stato personale o un messaggio di importazione ormai coincidente non genera una falsa anomalia. Le chiusure restano evidenziate separatamente e non propongono la conferma del prezzo quando il prezzo non è il problema. I pulsanti di conferma compaiono solo in presenza di una criticità sul dato prezzo.

**Verifica locale: 75 test automatici superati.**

## v2.20.5 — verifiche prezzi e gestione viaggi

- **Snapshot MIMIT:** indica la data alle 08:00 cui si riferiscono i prezzi. Il timestamp “File elaborato” indica soltanto quando il JSON è stato generato. Sono due momenti distinti; il dato MIMIT non equivale a una lettura in tempo reale del display della pompa.
- **Anzianità:** fino a 14 giorni non viene mostrato un avviso automatico; da 15 a 30 giorni compare una nota di verifica; oltre 30 giorni i prezzi automatici sono esclusi da BEST e Piano. I prezzi personali protetti mantengono priorità.
- **Segnalazioni:** un abbinamento MIMIT riuscito rimuove le vecchie note generiche di mancata corrispondenza/prezzo mancante; le differenze reali con un prezzo personale restano visibili.
- **Arno Est:** aggiunta come area da completare sulla tratta Napoli → Genova, con link Prezzi Benzina ID 24615 e km autostradale A1 330,8. La progressiva di percorso non viene dedotta dal km autostradale: viene richiesta all’utente prima di inserirla nel piano. Una progressiva precedente non confermata viene rimossa dal percorso.
- **Viaggio attivo:** il comando “Annulla viaggio e riparti da zero” chiude la sessione senza creare uno storico e azzera i dati raccolti nel viaggio e i campioni automatici non separabili per singolo viaggio; conserva prezzi manuali, aree, viaggi archiviati e override manuali.
- **Storico:** ogni viaggio archiviato ha il comando “Elimina”. È disponibile anche “Elimina tutto lo storico e l’apprendimento”. Prima dell’eliminazione viene spiegato che l’apprendimento è globale e viene azzerato per intero, non soltanto per il viaggio selezionato. Le cancellazioni sono propagate a Firebase con marcatori anti-ripristino.
- Gli ID dei viaggi precedenti sono migrati a identificativi deterministici. Il merge cloud filtra log, campioni e viaggi cancellati anche quando i marcatori di reset coincidono tra dispositivi.
- Workflow app-validation aggiornato per includere test di layout, prezzi, storico e cloud; il job MIMIT continua ad eseguire separatamente i test del parser.
- Verifica locale: **75 test automatici superati nella v2.20.6**. La sincronizzazione Firebase reale e la prova finale su telefono devono essere controllate dopo la pubblicazione.


## v2.20.4 — Correzione lista aree smartphone

- Separata la colonna del prezzo dalla descrizione MIMIT: il testo lungo di provenienza/aggiornamento ora occupa una riga dedicata a tutta larghezza e non può più comprimere la colonna con il nome dell’area.
- Nome, ramo autostradale, chilometraggio e pulsante Prezzi Benzina restano nel blocco informativo; il prezzo resta allineato a destra.
- Aggiunti test di regressione per la struttura HTML e per il layout responsive della lista delle aree.
- Nessuna modifica a prezzi, calcolo del piano, dati personali o sincronizzazione Firebase. Cache Service Worker `gpl-v2-20-4`.
- Verifica tecnica: **61 test automatici superati**.

## v2.20.1 — Collegamenti Prezzi Benzina completi
- ID diretti verificati per le aree della mappa; pulsante disponibile in tutte le schede area.
- Ricerca Prezzi Benzina come fallback quando manca un ID verificato.

## v2.20.0 — Doppio carburante e nuova interfaccia
- Stima benzina configurabile, riserva GPL protetta, indicatore semaforico, tema azzurro e backup.

## v2.19.2 — Link Prezzi Benzina su tutte le aree
- Pulsante diretto nella lista di ogni area della tratta quando è disponibile un ID verificato.
- Nessun ID inventato per le aree senza corrispondenza certa.

## v2.19.1 — Report mobile e link Prezzi Benzina

- Report PRE-VIAGGIO visualizzato nella pagina corrente dell'app, senza popup del browser; da lì si può stampare o salvare in PDF.
- Link diretti a Prezzi Benzina nelle segnalazioni delle aree per cui è stato verificato l'ID del distributore.
- Le aree senza corrispondenza certa non ricevono un link. I codici sono abbinati a direzione, nome, ramo e chilometraggio, evitando schede omonime non pertinenti.
- Nessuna modifica alle regole di priorità dei prezzi manuali o alla sincronizzazione Firebase.

## Cronologia delle versioni precedenti

## v2.16.0 — Identità grafica e scheda Informazioni

- Nuova icona personalizzata ispirata all’identità geometrica Dacia, con goccia GPL e strada; generate versioni 192, 512, maskable e Apple Touch 180.
- Icona visibile anche nell’intestazione dell’app; favicon e manifest PWA aggiornati.
- Aggiunto il pulsante circolare **ⓘ** in alto a destra, che apre una finestra compatta di sola consultazione.
- La scheda Informazioni mostra versione, dati Sandero e serbatoio STAKO, consumi configurati, riserva, progressive delle tratte, fonti/prezzi presenti e stato Firebase. I dati dinamici sono letti dallo stato corrente dell’app.
- Dialog responsive per smartphone, con chiusura tramite pulsante, tocco sullo sfondo o tasto Esc.
- Cache Service Worker aggiornata a `gpl-v2-16-0`.


## v2.15.4 — Resoconto MIMIT per direzione
Dopo un aggiornamento MIMIT, il messaggio di esito mostra due sezioni distinte — Genova → Napoli e Napoli → Genova — e un totale generale. Per ciascuna direzione separa prezzi GPL aggiornati, prezzi personali sovrascritti con autorizzazione, prezzi personali diversi conservati, prezzi personali coincidenti, importazioni più recenti mantenute e aree senza corrispondenza certa. Le eventuali aree per cui non è possibile determinare la direzione sono elencate a parte e restano incluse nel totale generale, senza attribuzione arbitraria. La modifica riguarda esclusivamente la visualizzazione del resoconto: non cambia gli abbinamenti MIMIT, le priorità dei prezzi o la sincronizzazione.

## v2.15.3 — Sovrascrittura consapevole, conferma prezzi e chiusure compatte

- Quando premi **Aggiorna prezzi** o importi manualmente una lista Autostrade/Prezzi Benzina, l'app conta i soli prezzi in arrivo che differiscono da quelli inseriti o confermati personalmente. Se ci sono conflitti chiede se sostituirli, senza considerare quale dei due dati sia più recente. Prezzi uguali non richiedono conferma e restano di proprietà dell'utente.
- Se scegli di mantenere il prezzo personale, la nuova rilevazione resta visibile come proposta non applicata, con fonte e data; se autorizzi la sostituzione, il valore personale precedente viene conservato nello storico.
- La stessa protezione e la stessa richiesta di conferma si applicano alle aree ancora da posizionare. Anche l'aggiornamento MIMIT può valorizzare queste aree senza perdere eventuali prezzi personali.
- In **Aree da verificare** le etichette distinguono `INSERITO DA TE`, `CONFERMATO DA TE`, `AUTOMATICO · MIMIT`, `AUTOSTRADE`, `PB · PREZZI BENZINA` e `SOVRASCRITTO`. Le aree base modificate manualmente compaiono anch'esse nell'elenco; il badge conserva la provenienza quando è riconoscibile.
- Il pulsante **Conferma prezzo** promuove il prezzo importato corrente a prezzo personale protetto. L'azione è disponibile anche per le aree in attesa di posizionamento.
- Le chiusure con la stessa fascia oraria vengono raggruppate per data, ad esempio `10–11, 14–15/12 · 21–06`; le fasce differenti restano separate.
- Il trend di un prezzo personale confronta soltanto osservazioni della stessa origine, evitando di mescolare listini confermati e prezzi effettivamente pagati.
- Aggiunti test specifici per sovrascrittura, protezione dei prezzi personali, aree pendenti e compattezza delle chiusure. Cache Service Worker `gpl-v2-15-3`.

## v2.15.2 — Gestione dei prezzi personali e verifiche

Quando premi **Aggiorna prezzi** o importi manualmente una lista Autostrade.it/Prezzi Benzina, se un prezzo in arrivo è diverso da un prezzo inserito o confermato personalmente, l'app chiede se vuoi sovrascriverlo. Se mantieni il tuo dato, resta prioritario; se autorizzi la sostituzione, il valore precedente viene conservato nello storico. Dalla v2.20.2 l'importazione MIMIT nell'app non parte più in background: viene avviata soltanto dal pulsante manuale.

Nella sezione **Aree da verificare** ogni prezzo mostra la propria provenienza: automatico MIMIT, Autostrade, PB, inserito manualmente o confermato da te. Per un prezzo importato che ritieni corretto puoi premere **Conferma prezzo**: da quel momento viene trattato come tuo prezzo personale e le successive importazioni non lo sostituiscono senza una nuova autorizzazione. Le aree senza prezzo mantengono l'azione per inserirlo manualmente. Le chiusure sono riassunte con data e fascia oraria, mentre le segnalazioni non interpretabili restano evidenziate.


PWA compatta e ottimizzata per smartphone per pianificare le soste GPL sulla tratta Genova ⇄ Napoli. Mantiene Firebase/Google Sign-In e la sincronizzazione privata PC ↔ telefono.

## v2.15.0 — Prezzi MIMIT più robusti e partenze mattutine

- Import MIMIT reso più robusto: parser CSV con gestione di campi quotati, separatori interni e righe anomale; se il file è incoerente, troppo vecchio o contiene troppo pochi impianti, `prezzi.json` non viene sostituito.
- Abbinamento MIMIT prudente: nome normalizzato esatto e autostrada compatibile; niente corrispondenze per sottostringa. In caso di dubbio l'area resta da verificare e il prezzo non viene assegnato.
- Self e servito sono conservati separatamente. Per ogni modalità si prende la comunicazione più recente; il prezzo esposto è il più basso tra le modalità presenti nello snapshot, con modalità e ultima comunicazione visibili.
- La data dello snapshot (ore 08:00 della data `Estrazione`) è distinta dalla data/ora di comunicazione del gestore e dall'ora in cui GitHub ha elaborato il file. I prezzi personali mantengono sempre la priorità.
- La media di tratta e lo storico prezzi includono anche MIMIT, ma ogni fonte viene confrontata soltanto con rilevazioni della stessa fonte.
- Comportamento storico della v2.15: l'app controllava i prezzi all'apertura/ritorno in primo piano e al ripristino della connessione. Dalla v2.20.2 questi avvii automatici sono stati rimossi: l'import MIMIT nell'app è solo manuale.
- GitHub Actions tenta l'aggiornamento alle **06:20** (pre-partenza) e alle **10:00** (secondo tentativo), ora italiana `Europe/Rome`, più l'avvio manuale da GitHub Actions.

### Partenze alle 07:00–08:00: cosa aspettarsi

Il tentativo delle 06:20 pubblica nell'app **l'ultimo file MIMIT già disponibile in quel momento**. Non può anticipare la pubblicazione ministeriale. Il MIMIT specifica che il dataset quotidiano contiene i prezzi in vigore alle 08:00 del giorno indicato in `Estrazione` e che la pubblicazione giornaliera riporta i dati del giorno precedente alla pubblicazione. Di conseguenza, prima del nuovo rilascio mattutino lo snapshot disponibile può essere più vecchio di un solo giorno di calendario: l'app mostra sempre la data esatta e segnala gli snapshot datati. La seconda esecuzione delle 10:00 prova a prendere il rilascio più recente, se è già stato pubblicato. Orari e pubblicazione non sono garantiti al minuto; GitHub può ritardare o saltare un evento pianificato in periodi di carico elevato.

Per una partenza mattutina, apri l'app con connessione prima di partire e controlla la data visualizzata nella scheda Prezzi. Se il dato non è abbastanza recente per te, puoi integrare/confermare manualmente il prezzo da Autostrade.it o Prezzi Benzina: il prezzo personale resta prioritario.

Fonti: [pagina ufficiale MIMIT del dataset](https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti) e [metadati ufficiali](https://www.mimit.gov.it/images/stories/documenti/Metadati_prezzi_carburanti_20260128.pdf).

### Prima attivazione dell'automazione

Dopo aver caricato il pacchetto sul ramo predefinito (`main`):
1. Apri **GitHub → Actions → Aggiorna prezzi GPL**.
2. Premi **Esegui workflow** e conferma l'esecuzione sul ramo `main`.
3. Attendi che il lavoro termini con esito verde. Se tutto è valido, viene creato/aggiornato `prezzi.json`.
4. Apri la scheda Prezzi dell'app: controlla la data `Estrazione`, la data di elaborazione e il numero di aree aggiornate/non abbinate.

Il file `prezzi.json` viene creato o aggiornato dal workflow. Nei pacchetti di aggiornamento successivi non viene incluso, così il caricamento dei file dell'app non può cancellare l'ultimo archivio MIMIT già pubblicato. Il workflow richiede che GitHub Actions sia attivo e che le autorizzazioni del repository consentano `contents: write` al `GITHUB_TOKEN`.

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
- Riserva GPL predefinita 80 km, coerente con la soglia sotto la quale il cruscotto non mostra più i km residui; margine autostradale +20%.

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

## v2.14.0 — Prima automazione MIMIT (storico)

Prima versione dell'importazione automatica dei prezzi GPL MIMIT. La v2.15.0 ne consolida parser, abbinamenti, modalità self/servito, timestamp, storico e pianificazione mattutina. Per il funzionamento corrente fare riferimento alla sezione v2.15.0.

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
- Service Worker network-first per le risorse dello stesso dominio, con fallback cache offline e cache versionata v2.14.0.
- Manifest con icone separate per uso normale e maskable.
- Rilascio ripulito: test automatici esclusi dallo ZIP utente.

## Aggiornamento GitHub Pages

1. Estrai lo ZIP.
2. Nel repository GitHub usa **Code → Add file → Upload files**.
3. Carica i file contenuti nella cartella, sostituendo quelli esistenti nella radice.
4. Fai **Commit changes**.
5. Apri il sito e aggiorna; il Service Worker usa una cache nuova `gpl-v2-15-0`.

Non cancellare i dati del browser e non cambiare repository/indirizzo: il primo dispositivo conserva il backup locale prima della sincronizzazione.

## Riepilogo dinamico (v2.11.1)

La scheda Riepilogo è di sola visualizzazione e usa le aree e i prezzi attualmente presenti nell'app (`S.st`), non valori statici dell'Excel. Si aggiorna dopo importazioni, inserimenti manuali, registrazioni di rifornimenti e sincronizzazioni Firebase.

Per direzione mostra media GPL e relativo costo comparativo su 50 L, prezzo minimo corrente (separato dalla scelta BEST), aree BEST calcolate dinamicamente, selezione RIF., aree PB, tratti lunghi, distanze, chiusure, prezzi mancanti e andamento dei prezzi. La media della tratta viene confrontata fra importazioni sufficientemente complete; il trend della singola area confronta solo rilevazioni dello stesso tipo.

- **BEST**: area/e con il prezzo GPL minimo corrente dell'intera direzione. È calcolata automaticamente su tutti i prezzi validi, incluse le aree PB, e si aggiorna quando cambiano prezzi o aree; in caso di parità tutte le aree al minimo sono BEST.
- **RIF.**: selezione dei prezzi più convenienti. Nel prospetto originale le marcature corrispondono ai prezzi pari o inferiori alla media GPL della rispettiva direzione; il riepilogo ricalcola il criterio sui prezzi correnti disponibili.
- **PB**: area aggiunta manualmente da Prezzi Benzina perché non acquisita dalla lista Autostrade.it. Il contrassegno identifica la provenienza dell’area, non il prezzo più conveniente.
- **50 L**: base comparativa economica richiesta dall'utente; non rappresenta la capacità effettiva del serbatoio, che resta 49 L caricabili secondo la targhetta STAKO.
- **Tratto lungo**: intervallo superiore a 60 km, incluso il tratto dalla partenza alla prima area e dall'ultima area alla destinazione.
- **Andamento prezzo della singola area**: confronto fra rilevazioni successive dello stesso tipo (prezzi importati con importati; prezzi inseriti/pagati dall’utente con prezzi utente), salvate nello storico locale e sincronizzate con Firebase. Non mescola un prezzo pagato con un listino importato.
- **Andamento della media di tratta**: confronta le medie di due importazioni GPL con copertura di almeno il 75% delle aree posizionate. Una singola correzione manuale o un’importazione troppo parziale non viene spacciata per una variazione della media di tutta la tratta.

Il riepilogo resta una vista compatta. La scheda Piano continua a determinare le soste effettivamente consigliabili in base ad autonomia, margine di sicurezza e chiusure all'orario di arrivo.

Nota prestazioni: la benzina di supporto è contabilizzata cumulativamente in blocchi da 5 km; ogni tratta che richiede benzina viene arrotondata per eccesso nello stato del calcolo. È prudenziale e può richiedere qualche km di autonomia disponibile in più rispetto al consumo teorico. In un benchmark locale su Node desktop, con 40 aree e 300 km di autonomia benzina, una singola esecuzione del DP è passata da circa 3,45 s (v2.11.1) a circa 0,90 s (v2.12.0). Il confronto completo delle due strategie esegue due calcoli; i tempi effettivi dipendono dal dispositivo e dal numero di aree.


## Segnalazioni MIMIT pertinenti (v2.17.1)

- Le righe CSV malformate non generano più un avviso generico nell'app: non essendo interpretabili, non è possibile attribuirle con affidabilità a una delle aree preimpostate.
- Conteggi ed esempi restano conservati in `prezzi.json` per diagnostica; i controlli di qualità del parser e il blocco delle estrazioni non affidabili restano attivi.
- Il resoconto MIMIT continua a segnalare le aree effettive delle due tratte che non trovano una corrispondenza certa.

## Prezzi MIMIT: abbinamenti e conferma manuale (v2.17.0)

- Gli abbinamenti automatici richiedono nome normalizzato e autostrada coincidente; se sono presenti più record vengono verificati anche progressiva chilometrica e posizione. Varianti note come `S.NICOLA` e `MONTE DI QUIESA` sono normalizzate.
- Duplicati fisici MIMIT vengono raggruppati solo se nome, autostrada, coordinate e km descrivono lo stesso impianto; si conservano tutti gli ID originari e la comunicazione più recente per ciascuna modalità.
- Quando è disponibile almeno un prezzo GPL comunicato negli ultimi 30 giorni, le modalità più vecchie non determinano il prezzo selezionato. Se tutte le modalità sono datate, resta visibile la più recente ma viene segnalata.
- Una comunicazione MIMIT oltre 7 giorni è segnalata; oltre 30 giorni il prezzo automatico è escluso da BEST e Piano finché non viene confermato o aggiornato personalmente.
- In **Aree da verificare** i comandi **Conferma prezzo** e **Modifica manualmente** sono disponibili anche per le aree ancora da posizionare: la conferma manuale evita che la stessa mancata corrispondenza MIMIT venga riproposta ad ogni aggiornamento.
- I prezzi personali mantengono la priorità e lo storico; un successivo aggiornamento importato può sostituirli solo dopo esplicita autorizzazione.
- Il parser MIMIT conserva esempi delle righe anagrafiche anomale nel report tecnico; le righe non interpretabili non vengono abbinate per supposizione.
- Workflow aggiornato a Node.js 24 e secondo tentativo pianificato alle 10:00 (Europe/Rome).


**Nota per gli aggiornamenti GitHub:** il pacchetto ZIP non contiene `prezzi.json` intenzionalmente. Quando carichi i file, non eliminare né sostituire il `prezzi.json` già presente nel repository: è l’archivio aggiornato creato dal workflow MIMIT.


## Revisione tecnica consolidata (v2.17.2)
- Allineata la versione mostrata nell'app alla versione effettiva del codice.
- Ottimizzato il raggruppamento dei duplicati MIMIT: i confronti geometrici avvengono solo tra impianti con lo stesso nome canonico; alias e criteri di sicurezza restano invariati.
- Semplificato il calcolo del trend medio per fonte in un'unica scansione, mantenendo la regola di copertura: anche le stazioni con prezzo valido ma timestamp assente concorrono al denominatore.
- Workflow GitHub Actions mantenuto su `checkout@v7`, `setup-node@v7` e Node.js 24.
