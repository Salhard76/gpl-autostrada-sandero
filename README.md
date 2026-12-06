# GPL Autostrada · Dacia Sandero Stepway Eco-G 120 (v2.7.2)

PWA installabile per pianificare le soste GPL sulla tratta Genova ⇄ Napoli. La versione 2.7.0 aggiunge l'accesso Google e la sincronizzazione privata dei dati tramite Firebase Authentication e Cloud Firestore.

## Correzione Firebase rispetto alla 2.7.0

La versione 2.7.0 conteneva una trascrizione errata della `apiKey` Web. La versione 2.7.1 conteneva ancora un carattere aggiuntivo nella `apiKey`. La versione 2.7.2 allinea la chiave al valore leggibile nella schermata di configurazione Firebase fornita dall’utente. Se l’errore `auth/api-key-not-valid` dovesse persistere dopo l’aggiornamento e il rinnovo della cache, verificare in **Impostazioni progetto → Generale → Le tue app → Configurazione SDK** che il valore `apiKey` corrisponda esattamente.

## Configurazione Firebase già predisposta

Il pacchetto contiene `firebase-config.js` con i parametri pubblici dell'app Web Firebase `gpl-autostrada-sandero`. I parametri di configurazione Web non sono password né chiavi di servizio. La protezione dei dati dipende dall'autenticazione e dalle regole Firestore, non dal nascondere la configurazione client.

Nel progetto Firebase devono essere già stati completati:
- Provider Google abilitato in Authentication.
- Dominio autorizzato `salhard76.github.io`.
- Cloud Firestore creato in regione `europe-west8` (Milano).
- Regole pubblicate che limitano l'accesso a `users/{userId}/...` quando `request.auth.uid == userId`.

### Regole Firestore richieste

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

## Accesso e sincronizzazione

1. Aggiorna il repository GitHub Pages sostituendo i file con quelli di questo pacchetto, mantenendo lo stesso percorso e lo stesso indirizzo.
2. Apri `https://salhard76.github.io/gpl-autostrada-sandero/`.
3. Vai nella scheda **Auto** e premi **Accedi con Google**. Usa lo stesso account su PC e Samsung.
4. Al primo accesso viene creato un backup locale della chiave `gplapp.v1` (chiave `gplapp.v1.backup-before-cloud`) e i dati locali vengono uniti ai dati Firestore.
5. Dopo l'accesso le modifiche vengono sincronizzate automaticamente; il pulsante **Sincronizza ora** consente di forzare l'aggiornamento.

La sincronizzazione utilizza quattro documenti separati sotto `users/{uid}/appData/`: `base`, `areas`, `records` e `learning`. Il codice controlla la dimensione prima dell'invio per restare sotto un limite prudenziale rispetto al massimo Firestore di 1 MiB per documento. Se il dispositivo è offline, i dati restano in `localStorage` e la sincronizzazione riprende quando la connessione ritorna.

### Strategia di fusione dati

- Le aree vengono unite per direzione, nome e ramo; i prezzi con `priceOwner: user` mantengono priorità sui prezzi importati.
- Registro, rilevazioni, viaggi e campioni di apprendimento vengono uniti evitando i duplicati identificabili.
- Impostazioni e viaggio in corso scelgono la versione più recente in base alla marca temporale locale e cloud.
- Prima della fusione viene conservata una copia locale di sicurezza. Non eliminare i dati del browser durante l'aggiornamento.

**Nota:** Firebase sincronizza i dati dell'app tra dispositivi che accedono con lo stesso account Google; non modifica automaticamente il contenuto del repository GitHub. Gli SDK Firebase vengono caricati da `www.gstatic.com`, quindi il primo accesso e la sincronizzazione richiedono una connessione Internet.

---


PWA per pianificare le soste GPL sulla tratta Genova ⇄ Napoli, configurata per **Dacia Sandero Stepway Extreme MY25 Eco-G 120**. È una web app installabile; dati, prezzi, impostazioni, confronti e registro restano nel browser del telefono.

## Profilo dell'auto

- Consumi di riferimento: 7,2 L/100 km GPL e 5,7 L/100 km benzina. Sono valori di partenza, non una promessa di consumo reale autostradale.
- Serbatoio identificato dalla targhetta fotografata: STAKO, codice `T65006212YAOX2IN` (modello base `T65006212`), 62 L lordi e 49 L dichiarati alla soglia dell'80%. L'app utilizza **49 L caricabili** come valore prudenziale.
- Riserva iniziale GPL: 40 km; riserva benzina: 80 km.
- Margine iniziale autostradale: +20%, modificabile al +10% o +30%.
- I prezzi GPL sono quelli importati dall'utente o confermati con un rifornimento. Nessun prezzo precaricato viene presentato come aggiornato.

## Prima sosta: sicurezza prima, prezzo migliore dopo

1. Scegli la direzione Genova → Napoli oppure Napoli → Genova.
2. Inserisci i km GPL residui esattamente come li leggi sul display della Sandero. Inserisci anche la benzina residua per valutare l'eventuale supporto del secondo carburante.
3. Se sei già in viaggio, seleziona la tua posizione attuale. Se vuoi misurare anche i km reali percorsi, inserisci il contachilometri iniziale.
4. Premi **Calcola la sosta migliore**. L'app applica il margine di consumo e sottrae la riserva protetta: non considera la riserva come carburante disponibile.
5. Fra le aree aperte con prezzo GPL noto e raggiungibili entro la finestra sicura, propone il prezzo più basso. Le alternative sono ordinate per prezzo. La sosta può essere più vicina: non è obbligatorio arrivare al limite della finestra.
6. Le aree che risultano chiuse all'orario stimato di arrivo vengono escluse. I prezzi vecchi di oltre 7 giorni sono segnalati.

### Esempio: 390 km indicati dal cruscotto

Con margine +20% e 40 km di riserva protetta:

`390 / 1,20 - 40 = 285 km`

L'app cerca quindi il prezzo più conveniente nelle aree aperte entro circa **285 km dalla posizione attuale**. Non ti consiglia di arrivare a zero e non usa la riserva per rendere raggiungibile un distributore più lontano.

## Confermare una sosta e registrare i dati reali

Quando arrivi all'area scelta, apri **Registra qui litri e spesa**. Inserisci:

- carburante, litri erogati e totale pagato: il prezzo effettivo €/L viene calcolato automaticamente;
- area in cui hai fatto rifornimento;
- autonomia GPL e benzina **all'arrivo, prima del rifornimento**, se vuoi confrontare la previsione con il cruscotto reale;
- autonomia GPL e benzina **dopo il rifornimento**, se vuoi aggiornare il viaggio con le letture effettive;
- contachilometri al rifornimento, quando disponibile;
- spunta **Pieno fino allo scatto automatico** soltanto quando il serbatoio è stato effettivamente riempito fino all'intervento del limitatore.

Dopo il salvataggio, l'app aggiorna la posizione, le autonomie e il prezzo dell'area con il prezzo realmente pagato. L'autonomia benzina non viene scalata per tutta la tratta quando la vettura è coperta dal GPL: la benzina è considerata supporto solo per l'eventuale distanza che eccede l'autonomia GPL prudenziale; la lettura reale all'arrivo prevale comunque. Un prezzo importato successivamente non sovrascrive il prezzo da te confermato, salvo autorizzazione esplicita.

## Come impara: confronto tra previsione e realtà

L'app non si limita a fare una media dei rifornimenti: conserva confronti tra quanto aveva previsto e quanto è successo davvero.

Per ogni prima sosta pianificata e poi registrata confronta:

- **Distanza:** km previsti per raggiungere l'area rispetto ai km effettivi lungo il percorso;
- **Autonomia all'arrivo:** km GPL previsti rispetto alla lettura del cruscotto prima di fare rifornimento, se inserita;
- **Quantità:** litri stimati per la sosta rispetto ai litri realmente erogati;
- **Prezzo e spesa:** prezzo di riferimento/importato rispetto al prezzo pagato e differenza economica sul volume acquistato;
- **Viaggio completo:** alla chiusura archivia la spesa inizialmente stimata e quella effettivamente registrata, i litri GPL/benzina e i km.

### Apprendimento del consumo effettivo

Per calcolare i consumi reali, il metodo più affidabile disponibile nell'app è il confronto **pieno-pieno** per ciascun carburante:

1. registra un pieno completo e il contachilometri: diventa il punto iniziale;
2. registra anche tutti i rabbocchi parziali successivi;
3. al pieno completo seguente inserisci nuovamente il contachilometri e spunta la casella del pieno;
4. l'app somma tutti i litri GPL (o benzina) inseriti fra i due pieni e li divide per i km percorsi. Se nel periodo hai usato anche l'altro carburante, inserisci nel registro i km percorsi specificamente con il carburante del pieno che stai chiudendo; in assenza di quel dato, l'app usa l'intervallo contachilometri e segnala che presume l'uso prevalente del carburante selezionato.

Formula: `litri totali riforniti fra due pieni / km percorsi × 100`.

La mediana degli ultimi 7 intervalli validi riduce il peso di un singolo rifornimento anomalo. L'app attende almeno 2 intervalli validi prima di proporre il consumo personale. Per calibrare il fattore di correzione dell'autonomia del cruscotto raccoglie almeno 3 confronti validi fra km percorsi e calo dell'autonomia indicata. Le modifiche manuali ai consumi e al fattore cruscotto restano prioritarie finché non scegli **Usa consumi appresi dai miei rifornimenti**.

Le letture del contachilometri durante i rifornimenti permettono anche di confrontare i km reali con i km progressivi delle aree. Inserire il contachilometri iniziale e finale del viaggio rende possibile il confronto complessivo. La spesa effettiva usata per il confronto complessivo considera i rifornimenti registrati dopo il primo preventivo valido: il carburante già presente nel serbatoio al momento del preventivo non viene conteggiato una seconda volta.

## Cosa aggiornare durante il viaggio

Non serve intervenire continuamente. Alla partenza inserisci direzione, autonomia GPL e, se disponibile, benzina, posizione attuale, margine e contachilometri iniziale. Durante il viaggio aggiorna l'app soltanto quando fai rifornimento: carburante, litri, totale pagato e area; prima del rifornimento inserisci le autonomie residue mostrate dal cruscotto e, dopo, le nuove autonomie. Aggiungi il contachilometri se puoi. Spunta il pieno solo quando hai davvero raggiunto lo scatto automatico. Se cambi percorso o salti una tratta, aggiorna la posizione manualmente prima di ricalcolare.

Alla fine inserisci, quando disponibili, contachilometri finale e autonomie residue; aggiungi la durata totale `HH:MM` includendo tutte le soste. Il solo tempo di guida è facoltativo e serve a calcolare una seconda media, senza soste.

## Dove vedere i risultati

Nella scheda **Auto** trovi i consumi personali appresi, la correzione del cruscotto, il numero di campioni validi, gli ultimi confronti previsione/realtà e i viaggi conclusi con spesa stimata e spesa registrata.

### Consumo ricostruito al termine del viaggio

Quando chiudi il viaggio puoi inserire le autonomie GPL e benzina residue lette dal cruscotto, il contachilometri finale e, facoltativamente, la durata complessiva nel formato `HH:MM` (per esempio `07:35`). Il tempo totale deve comprendere tutto l'intervallo dalla partenza all'arrivo: soste, rifornimenti, traffico e pause inclusi. Facoltativamente puoi indicare anche il solo tempo effettivo di guida, sempre in formato `HH:MM`. L'app calcola:

- **Media complessiva (km/h):** km effettivi divisi per il tempo totale, quindi comprende le soste. Se hai inserito il contachilometri iniziale e finale usa quei km; altrimenti usa la distanza di percorso stimata e lo segnala.
- **Media durante la marcia (km/h):** km effettivi divisi per il tempo di guida, soltanto se lo hai inserito. Il tempo di guida non può superare quello totale.

Le durate e le medie vengono salvate nello storico dei viaggi e mostrate nella scheda Auto. Sono dati di contesto per confrontare viaggi, traffico, tempi e consumi: non modificano da soli il consumo appreso GPL/benzina, che continua a basarsi sui rifornimenti e sui km verificabili.

L'app ricostruisce i litri consumati con il bilancio: autonomia iniziale convertita in litri + rifornimenti registrati durante il viaggio − autonomia residua convertita in litri. Usa i consumi e il fattore cruscotto presenti al momento del preventivo iniziale, così la previsione e il consuntivo restano confrontabili. Il risultato è dichiarato come **consumo ricostruito**, perché le autonomie del cruscotto sono stime e possono cambiare con stile di guida, temperatura e condizioni del percorso. Se manca una lettura finale, il consumo del carburante interessato resta non determinato: l'app non inventa un valore. La spesa dei rifornimenti resta separata dal costo del carburante effettivamente consumato, perché parte del carburante può essere rimasta nel serbatoio.

## Importazione guidata delle liste Autostrade.it e Prezzi Benzina

La scheda **Prezzi** ha due pulsanti di direzione. La procedura consigliata è importare una lista per volta:

1. Seleziona **Genova → Napoli** e incolla l'intero testo copiato da Autostrade.it (tutte le schede delle aree, non solo il prezzo).
2. Premi **Analizza e importa questa direzione**. Il parser legge ogni blocco `Nome area` / `NOME_AREA`, `Autostrada`, `Direzione ... al km`, `LISTA_PREZZI_CARB` e `EVENTI_AREA`.
3. Seleziona **Napoli → Genova**, cancella il contenuto precedente, incolla la seconda lista e ripeti l'importazione.
4. Puoi ripetere la stessa operazione con il testo di Prezzi Benzina per integrare prezzi e aree aggiuntive; il sistema mantiene l'associazione separata per direzione.

### Controlli automatici e aree da completare

- La direzione selezionata è usata come riferimento per la lista. Se una scheda contiene `Direzione Milano`, `Direzione Genova`, `Direzione Napoli`, `Direzione Firenze`, `Direzione Pisa` o un'altra destinazione riconosciuta che contraddice la selezione, la scheda viene assegnata alla direzione dichiarata e marcata come anomalia: non viene associata alla corsia opposta.
- Nome, autostrada, ramo completo (per esempio `A1 Milano-Napoli`), km e distributore vengono conservati e usati per associare un'area esistente oppure aggiungere una nuova area. La progressiva di percorso viene stimata solo quando esiste un riferimento sullo stesso ramo e nella stessa direzione; se non è attendibile, l'area resta da posizionare manualmente.
- Un prezzo GPL assente o non leggibile viene mostrato in **Aree problematiche / da completare manualmente**. Se l'ultima lista non riporta GPL, un vecchio prezzo importato viene rimosso dal calcolo; un prezzo che hai confermato personalmente viene invece conservato e segnalato.
- Il prezzo importato viene salvato con fonte e data. I prezzi personali e quelli ricavati dai tuoi rifornimenti restano prioritari, salvo spunta esplicita di sovrascrittura.
- Le chiusure con orario e date nel formato copiato da Autostrade vengono convertite in eventi e l'area viene esclusa se l'arrivo stimato coincide con la chiusura. Un evento notturno 21:00–06:00 dal 10 al 11 dicembre viene trattato come la notte tra quelle due date, non come due notti. Una chiusura totale senza date viene considerata non disponibile finché una lista successiva non la chiarisce. Le altre note (per esempio camper service o servizi igienici chiusi) vengono evidenziate, ma non fanno escludere automaticamente il distributore GPL.
- Un'area senza prezzo non viene mai proposta come sosta conveniente. Puoi premere **Inserisci prezzo GPL** per completare il dato manualmente. Il prezzo può anche restare vuoto mentre sistemi la posizione: in questo caso l'area rimane registrata, ma non viene usata dal pianificatore.

L'app non scarica automaticamente i prezzi: legge il testo che incolli tu. La direzione e l'integrità dei dati sono controllate in locale; le anomalie vengono mostrate prima di affidarsi a quei dati nel calcolo.

## Sicurezza e limiti del modello

- La finestra della prima sosta viene calcolata in modo prudenziale con consumo maggiorato e riserva GPL esclusa dalla percorrenza disponibile.
- Il prezzo migliore viene cercato solo tra aree aperte, con prezzo noto e raggiungibili prima della riserva protetta.
- Il piano completo usa anche la benzina come supporto, se hai inserito l'autonomia residua; la stessa autonomia benzina non può essere riutilizzata su più tratte.
- Le stime dipendono da consumo, carico, velocità, clima, traffico, pendenze e condizioni reali. Una singola osservazione non basta per modificare automaticamente il modello.
- La PWA non conosce traffico in tempo reale, deviazioni, code o indisponibilità al distributore. Segnaletica, sicurezza e indicazioni dell'auto hanno sempre la precedenza.
- I dati restano nel browser (`localStorage`). Non cancellare i dati del sito o dell'app, altrimenti perderesti aree, registro e apprendimento locale.

## Android Auto

Questa versione è una PWA e non compare come app autonoma nel launcher Android Auto. Il collegamento della sosta apre Google Maps per trasferire la destinazione al navigatore. Per una vera applicazione nel display Android Auto servirà una companion app Android nativa, compatibile con le categorie ammesse e con la revisione Google Play.

## Aggiornamento

Carica tutti i file nella radice del repository GitHub Pages, sostituendo la versione precedente. Mantieni lo stesso URL per conservare i dati `localStorage`. Dopo l'aggiornamento riapri l'app e attendi il rinnovo della cache; non cancellare i dati del sito.

## File

- `index.html`: interfaccia PWA.
- `app.js`: importazione per direzione, lettura delle schede Autostrade, gestione anomalie, selezione soste, registro e apprendimento.
- `sw.js`: cache offline v2.6.0.
- `manifest.json`: metadati PWA.
- `test_app.js`: test automatici.
