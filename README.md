# GPL Autostrada Sandero · v2.21.3

La v2.21.3 corregge l’ordine di inizializzazione di `road()` che impediva l’avvio durante il caricamento delle aree. Mantiene la protezione dei dati locali con versionamento dello schema, copie preventive e modalità di recupero se il contenuto salvato non è leggibile; separa gli archivi locali per account Google e corregge la provenienza del prezzo attivo. Mantiene inoltre separati la **preparazione del Piano** e l’**avvio effettivo del viaggio** e aggiunge la data sintetica di aggiornamento del prezzo accanto a ogni area nel Piano e nel report PRE-VIAGGIO. Puoi calcolare, aggiornare e stampare il Piano più volte senza aprire una sessione di viaggio. Quando parti davvero, torna alla scheda Piano e premi **Avvia il viaggio**. Solo da quel momento rifornimenti, posizione e campioni operativi vengono associati alla sessione attiva.

## Protezione dei dati e account (v2.21.3)

- Lo stato locale usa `schemaVersion: 2`; prima di una migrazione viene conservata una copia preventiva.
- La correzione di avvio può completare la migrazione già prevista delle progressive delle aree Arno e dell’eventuale posizione corrente corrispondente; non azzera prezzi, impostazioni, rifornimenti o storico.
- Se il salvataggio locale è corrotto o appartiene a uno schema più recente, l’app non sovrascrive i dati: tenta il recupero da backup, blocca le modifiche e la sincronizzazione e permette di esportare il contenuto originale.
- Gli archivi locali sono separati per UID Google. Il primo accesso associa l’archivio legacy all’account esplicitamente autenticato; i successivi cambi account caricano archivi distinti.
- Prima di un aggiornamento dell’app, è comunque consigliato esportare un backup completo dalla scheda Auto.
- Le regole Firestore continuano a limitare la lettura/scrittura a `users/{uid}/appData/...` per l’UID autenticato.

## Controlli tecnici

- **130/130 test automatici superati** (suite applicativa e parser MIMIT).
- Verificati sintassi JavaScript, riferimenti HTML/JS, CSS, workflow YAML e cache Service Worker.
- Non è stata eseguita una prova fisica su smartphone né una sincronizzazione sul progetto Firebase dell’utente.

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


## Data di aggiornamento dei prezzi

Nelle aree della scheda Piano e nel report PRE-VIAGGIO, accanto al nome è mostrata l’età del dato tra parentesi, senza orario: verde fino a 2 giorni, arancione da 3 a 14 giorni, rosso oltre 14 giorni; grigio se la data non è disponibile. Per i prezzi MIMIT viene usata la data/ora comunicata dal gestore (non la generazione del file); per i prezzi manuali la data di inserimento o conferma; per gli altri import la data associata al prezzo importato. I giorni sono calcolati secondo il calendario Europe/Rome.

## Aggiornamento automatico MIMIT

Il workflow attivo è `.github/workflows/prezzi.yml` (il file `prezzi.yml` nella radice è soltanto una copia di riferimento). Usa Node 24, verifica separatamente l’app e il parser prezzi, scarica i due CSV come coppia con retry, accetta fino a un giorno di disallineamento tra anagrafica e prezzi, blocca snapshot arretrati o coperture anomale e non riscrive il file se cambia soltanto `generatedAt`. È pianificato alle 06:20 e alle 10:00 nel fuso `Europe/Rome`; è disponibile anche l’avvio manuale da GitHub Actions.
