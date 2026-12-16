# GPL Autostrada Sandero · v2.20.9

La v2.20.9 separa la **preparazione del Piano** dall’**avvio effettivo del viaggio**. Puoi calcolare, aggiornare e stampare il Piano più volte senza aprire una sessione di viaggio. Quando parti davvero, torna alla scheda Piano e premi **Avvia il viaggio**. Solo da quel momento rifornimenti, posizione e campioni operativi vengono associati alla sessione attiva.

## Procedura consigliata

1. Aggiorna i prezzi e seleziona la direzione.
2. Inserisci autonomia GPL, eventuale autonomia benzina e posizione iniziale.
3. Premi **Calcola / aggiorna il piano**: visualizzi soste, alternative, prezzi e puoi stampare il report. Il viaggio non è ancora iniziato.
4. Quando parti davvero, premi **Avvia il viaggio** e conferma. L’app registra l’orario effettivo e la baseline iniziale.
5. Durante il tragitto aggiorna la posizione e registra i rifornimenti. Quelli indicati come **Prima della partenza** restano separati e non attivano il viaggio.
6. Se modifichi autonomia, posizione, margine o contachilometri dopo il calcolo, ricalcola il Piano prima di avviare.
7. Alla destinazione apri Rifornimenti e usa **Chiudi e archivia viaggio**. Il questionario può essere compilato successivamente dallo Storico.

## Stato del viaggio e compatibilità

La scheda Piano mostra **Piano pronto**, **Dati modificati** oppure **Viaggio in corso**. Il comando di chiusura è disponibile soltanto per una sessione attiva. Ricalcolare il Piano durante il viaggio non cambia la baseline iniziale. Le sessioni salvate dalle versioni precedenti vengono migrate: quelle con posizione o rifornimenti registrati restano attive; un piano calcolato senza evidenze di viaggio viene conservato come anteprima e richiede l’avvio esplicito.

## Questionario viaggio

Dallo Storico apri **Completa dati** o **Modifica dati**. Puoi registrare climatizzatore, occupanti, bagagli, numero e durata totale delle soste, orari effettivi, durata prevista Waze/Google Maps ed eventuali cause di ritardo. Il questionario è facoltativo e può essere completato anche giorni dopo. La bozza viene conservata automaticamente; il salvataggio aggiorna lo stesso viaggio e non crea duplicati. Le statistiche descrittive usano soltanto i singoli campi presenti e mostrano la numerosità del campione; una bozza non salvata non entra nell’apprendimento e nessuna statistica modifica automaticamente i consumi di riferimento.

## Sicurezza dei dati

Prezzi personali, impostazioni dell’auto, aree e dati storici esistenti vengono mantenuti. Firebase e le regole Firestore non sono modificati. `prezzi.json` è escluso dal pacchetto e non deve essere sovrascritto durante il caricamento su GitHub.
