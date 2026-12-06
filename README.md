# GPL Autostrada · Dacia Sandero Stepway Eco-G 120 (v2.5.0)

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

## Importazione di aree e prezzi

1. Copia la lista delle aree da Autostrade.it e incollala nella scheda **Prezzi**.
2. Per integrare le aree mancanti, copia anche la lista da Prezzi Benzina e importala: l'app cerca di associare nome, autostrada, km e direzione.
3. Le righe ambigue restano nell'elenco da completare; non vengono assegnate automaticamente a una direzione incerta.
4. Puoi aggiungere un'area manualmente. Il km progressivo deve essere quello lungo il viaggio, non una distanza in linea d'aria.

L'app non scarica automaticamente i prezzi da Autostrade.it o Prezzi Benzina. La qualità del suggerimento dipende dai dati che importi e aggiorni. Le chiusure sono considerate solo se presenti nel testo importato.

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
- `app.js`: importazione, selezione della sosta, ottimizzazione, registro e apprendimento.
- `sw.js`: cache offline v2.5.0.
- `manifest.json`: metadati PWA.
- `test_app.js`: test automatici.
