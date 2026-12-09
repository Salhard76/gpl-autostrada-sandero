## v2.11.1 — BEST dinamico (9 dicembre 2026)

- Corretto il significato di BEST: non è legato alle due aree nominate nel foglio, ma identifica automaticamente tutte le aree con il prezzo GPL minimo corrente per ciascuna direzione.
- Il confronto BEST include l'intero insieme dei prezzi validi della direzione, comprese le aree PB inserite manualmente; se più aree hanno lo stesso prezzo minimo, vengono contrassegnate tutte.
- Rimossa la vecchia marcatura fissa `bestStop` dai dati locali e cloud, anche durante migrazione e sincronizzazione.
- RIF. rimane una selezione dinamica dei prezzi pari o inferiori alla media GPL della direzione, coerentemente con le marcature del foglio Excel fornito.
- PB continua a indicare le aree aggiunte manualmente da Prezzi Benzina.

# CHANGELOG

## v2.11.0 – Riepilogo dinamico, riferimenti corretti e prezzi su 50 L (9 dicembre 2026)
- Il riepilogo legge le aree e i prezzi correnti dell'app; non usa una copia statica del foglio Excel.
- Il confronto economico è stato portato da 40 a 50 L, come richiesto. I 50 L sono un benchmark di spesa e non modificano il serbatoio STAKO: 49 L caricabili prudenziali.
- **BEST** identifica la migliore area dove rifornire secondo il prospetto: Flaminia Ovest per Genova → Napoli e Flaminia Est per Napoli → Genova. È distinto dal prezzo minimo corrente.
- **RIF.** identifica la selezione dei prezzi più convenienti. Nel prospetto originale corrisponde a prezzo pari o inferiore alla media GPL della direzione; la soglia è ricalcolata sui prezzi attualmente disponibili.
- **PB** identifica le aree aggiunte manualmente da Prezzi Benzina perché non acquisite dalla lista Autostrade.it.
- Evidenziati gli intervalli superiori a 60 km, inclusi partenza/prima area e ultima area/destinazione.
- Aggiunta la cronologia delle rilevazioni GPL per area: il trend confronta solo rilevazioni dello stesso tipo (importate con importate, personali con personali), senza mescolare listini e prezzi pagati.
- Aggiunto il confronto dell’andamento della media GPL di tratta fra due importazioni con copertura di almeno il 75% delle aree posizionate: le modifiche isolate o le liste parziali non alterano falsamente la media storica.
- Cronologia prezzi sincronizzata in Firestore e limitata agli ultimi 20 record per area.

## v2.10.0 – Riepilogo dinamico basato sui dati dell'app
- Aggiunta la scheda di sola visualizzazione “Riepilogo” dopo “Auto”.
- Le statistiche sono calcolate in tempo reale da aree e prezzi correnti dell'app, non da una copia statica del foglio Excel.
- Riprodotta la logica del foglio: media GPL per direzione, prezzo minimo BEST, contrassegno RIF. per prezzi pari o inferiori alla media, costo comparativo per 40 L, distanze progressive e intervalli tra aree.
- Aggiunti indicatori per prezzi mancanti, aree non posizionate, chiusure diurne, distanza residua dopo l'ultima area censita e risparmio sul benchmark da 40 L.
- La vista si aggiorna dopo importazioni, modifiche ai prezzi, rifornimenti e sincronizzazioni Firebase.
- Barra inferiore adattata a cinque schede mantenendo le dimensioni compatte per smartphone.


## v2.9.0 – Piano compatto per smartphone
- La schermata Piano mostra una sola sosta consigliata; alternative e costo delle soste successive sono in un pannello richiudibile.
- Ridotti spazi, dimensioni e ingombro della schermata in verticale, mantenendo pulsanti e campi comodi da toccare.
- La barra inferiore a quattro sezioni resta sempre disponibile e tiene conto dell’area di sicurezza del display.
- Nessuna modifica alle priorità dei dati personali o alla struttura Firebase.

## v2.8.0 – Importazione GPL essenziale, chiusure diurne e interfaccia smartphone
- L'importazione Autostrade mantiene solo prezzi GPL e chiusure di area che si sovrappongono alla fascia 07:00–22:00.
- Ignorati gli altri carburanti, AdBlue, ricariche, marchi, servizi e note non pertinenti.
- Le aree senza prezzo GPL restano evidenziate per completamento manuale. I prezzi personali mantengono sempre la priorità.
- Correzione Firebase: serializzazione ricorsiva e reversibile di tutti gli array annidati in ogni documento, compresi `trip.lastPlan`, aree, registro e apprendimento.
- Interfaccia mobile ridotta: parametri avanzati, storico, chiusura viaggio e impostazioni in pannelli richiudibili; comandi principali più grandi e schede più compatte.
- Nuova cache Service Worker `gpl-v2-8-0`.
- Le nuove liste Autostrade sostituiscono le chiusure importate in precedenza: le chiusure non più presenti vengono rimosse anche durante la fusione cloud.
- Le chiusure totali senza orario leggibile restano visibili per controllo manuale e rendono l'area temporaneamente non selezionabile.
- Migrazione dei dati legacy: rimossi marchi, servizi e tuple di chiusura non verificabili; restano solo i dati pertinenti al rifornimento GPL e al posizionamento.

- Corretto il formato degli eventi di chiusura aree durante la sincronizzazione Firebase: le tuple `ev` vengono salvate come mappe Firestore e ricostruite nel formato locale originale alla lettura.
- Correzione applicata sia alle aree di servizio sia alle voci importate in attesa di verifica.
- Evitato l'errore Firestore `Nested arrays are not supported` senza modificare o cancellare i dati locali.
- Aggiornata la cache PWA per forzare il caricamento della versione corretta.

# CHANGELOG – GPL Autostrada Sandero v2.7.2

## Correzione Firebase API key
- Corretta la trascrizione della `apiKey` Web: rimossa la lettera `g` aggiunta per errore nella versione 2.7.1.
- Configurazione confrontata con la schermata Firebase inviata dall’utente.
- Aggiornato il nome della cache del Service Worker per forzare il recupero dei file aggiornati.

# CHANGELOG – GPL Autostrada Sandero

## v2.7.1 – Correzione configurazione Firebase
- Corretta la chiave API Web Firebase in `firebase-config.js`: nella versione 2.7.0 erano stati omessi caratteri durante la trascrizione dalla configurazione mostrata nella console del progetto.
- Aggiornata la versione della cache PWA per forzare il caricamento della configurazione corretta dopo la pubblicazione.

## v2.7.0 – Sincronizzazione privata PC / telefono
- Aggiunta autenticazione con account Google tramite Firebase Authentication.
- Aggiunta sincronizzazione Cloud Firestore per aree, prezzi, dati dell'auto, registro, viaggi e apprendimento.
- I dati restano disponibili in locale anche senza connessione; le modifiche vengono inviate quando la connessione ritorna.
- Prima sincronizzazione con backup locale e fusione dei dati già presenti, senza cancellazione preventiva.
- Priorità mantenuta ai prezzi confermati dall'utente rispetto ai prezzi importati.
- Regole Firestore previste per il percorso privato `users/{uid}/appData/...`.
- Versione cache Service Worker aggiornata per distribuire i nuovi file.

## 2.6.0 — 6 dicembre 2026
- Aggiunta selezione esplicita della direzione prima dell'importazione: Genova → Napoli oppure Napoli → Genova. Le liste vanno incollate una direzione alla volta.
- Migliorata la lettura delle schede complete Autostrade.it: nome area, autostrada, ramo completo (es. A1 Milano-Napoli), direzione, km, prezzo GPL su riga successiva, marchio del distributore ed eventi.
- Riconosciute le destinazioni “Milano”, “Genova”, “Pisa” e “Lucca” come Napoli → Genova e “Napoli”, “Firenze”, “Rosignano” e “Livorno” come Genova → Napoli; la direzione specifica riportata nella singola scheda prevale sulla selezione, ma l'incongruenza viene evidenziata.
- Le nuove aree con km collocabile sullo stesso ramo vengono aggiunte automaticamente; le posizioni ambigue restano in verifica manuale.
- Aree senza prezzo GPL o con prezzo illeggibile evidenziate. I vecchi prezzi importati vengono rimossi quando la lista aggiornata non riporta GPL; i prezzi confermati dall'utente restano protetti.
- Lettura delle note `EVENTI_AREA`: le chiusure con intervallo data/ora sono usate dal pianificatore; le chiusure notturne 21:00–06:00 tra due date consecutive non vengono estese erroneamente alla notte successiva; limitazioni di servizi non vengono confuse con chiusura del distributore. Le chiusure totali senza date rendono l'area non disponibile finché non viene chiarita da un aggiornamento.
- Aggiunta azione per completare il prezzo GPL direttamente dall'elenco delle aree problematiche; è possibile salvare un'area senza prezzo, ma non sarà suggerita come sosta.
- Aggiunti test automatici per liste GN/NG, prezzi su righe separate, eventi di chiusura, aree senza GPL e priorità dei prezzi personali.
- Aggiornata la cache PWA alla versione 2.6.0.

## 2.5.0 — 6 dicembre 2026
- Alla chiusura del viaggio è possibile registrare la durata totale in formato HH:MM, soste comprese.
- Aggiunta la durata facoltativa di guida effettiva per calcolare anche la media durante la marcia.
- Lo storico confronta distanza, durata, media complessiva km/h e media in marcia, indicando se la distanza deriva dal contachilometri o dal percorso stimato.
- La durata e le medie sono memorizzate come dati di apprendimento contestuale; non modificano automaticamente i consumi appresi dai rifornimenti.
- Aggiornata la cache PWA.

# CHANGELOG

## 2.4.0
- Aggiunta la chiusura viaggio con lettura facoltativa delle autonomie GPL e benzina residue dal cruscotto.
- Ricostruzione dei litri consumati tramite bilancio iniziale + rifornimenti registrati − residuo finale; confronto con i litri previsti dal piano.
- Distinte le quantità rifornite da quelle consumate e la spesa pagata dal valore del carburante effettivamente utilizzato.
- Uso dei parametri congelati al preventivo iniziale per confrontare previsione e consuntivo in modo coerente.
- Aggiunta la possibilità di indicare i km percorsi specificamente a GPL o benzina tra due pieni, per non attribuire automaticamente tutti i km a un solo carburante quando si alternano.
- Aggiornata la cache PWA.

## 2.3.0 — 6 dicembre 2026
- Introdotto il confronto persistente tra stima e realtà per ogni rifornimento GPL: area e distanza previste rispetto a quelle effettive, litri pianificati rispetto ai litri erogati, prezzo di riferimento rispetto al prezzo pagato e autonomia GPL prevista rispetto a quella letta all'arrivo.
- Aggiunta la lettura facoltativa dell'autonomia GPL/benzina all'arrivo, prima del rifornimento, per misurare lo scarto tra previsione e cruscotto.
- Aggiunto il confronto tra km di percorso e km del contachilometri, inserendo la lettura iniziale e quella finale del viaggio e, quando disponibili, le letture ad ogni rifornimento.
- Alla chiusura del viaggio viene archiviato il confronto tra spesa carburante preventivata e spesa effettivamente registrata, litri GPL/benzina e distanza.
- Corretto l'apprendimento pieno-pieno: i litri dei rabbocchi parziali fra due pieni vengono sommati al rifornimento finale, senza sottostimare i consumi.
- I consumi appresi usano la mediana degli ultimi 7 intervalli validi; una singola rilevazione non modifica il modello e le impostazioni manuali restano prioritarie.
- Esteso il CSV con i dati di confronto disponibili e le letture chilometriche.
- Aggiornata la cache PWA per distribuire i nuovi file.

## 2.2.0 — 6 dicembre 2026
- Nuovo criterio per la prima sosta: sceglie il prezzo GPL più basso tra le aree aperte raggiungibili entro la finestra prudenziale, senza usare la riserva GPL.
- Visualizza in modo esplicito la distanza prudenziale, la sosta consigliata e le alternative ordinate per prezzo.
- La simulazione completa mantiene come prima fermata l'area scelta nella finestra sicura.
- Il pulsante della sosta consigliata apre il registro già posizionato sull'area e precompila una quantità indicativa.
- Il registro chiede litri effettivi e totale pagato; ricava il prezzo effettivo €/L.
- Dopo il rifornimento avanza la posizione e aggiorna le autonomie stimate. Le letture reali del cruscotto, se inserite, prevalgono.
- Il prezzo GPL realmente pagato aggiorna anche il prezzo dell'area, con data e fonte di rifornimento registrato.
- Il registro e il CSV includono il totale effettivamente pagato, mantenendo compatibilità con i vecchi record.
- Corretta la proiezione della benzina: il residuo non viene sottratto per i km percorsi a GPL, ma solo per l’eventuale supporto necessario quando il GPL non copre la tratta.

## 2.1.1 — 6 dicembre 2026
- Corretto il serbatoio GPL sulla base della targhetta fotografata: STAKO T65006212, 62 L lordi e 49 L dichiarati all’80%.
- Impostati 49 L come volume caricabile prudenziale per la Dacia Sandero.
- Migrazione automatica del precedente valore predefinito 39,7 L a 49 L.

## 2.1.0 — 6 dicembre 2026
- Profilo iniziale dedicato a Dacia Sandero Stepway Extreme MY25 Eco-G 120.
- Consumi di riferimento aggiornati e margine autostradale predefinito al 20%.
- Importazione di prezzi da Autostrade.it e Prezzi Benzina.
- Migliorata la gestione della riserva, delle chiusure, della benzina come supporto e del passaggio a Google Maps.

## Limite Android Auto
La PWA non è un'app Android Auto autonoma. Il collegamento alla sosta apre Google Maps per trasferire la destinazione al navigatore. Per comparire direttamente nel launcher Android Auto occorre una companion app Android nativa, compatibile con le categorie ammesse e con la revisione Google Play.

