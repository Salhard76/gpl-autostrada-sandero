# GPL Autostrada · Dacia Sandero Stepway Eco-G 120 (v2.9.0)

PWA compatta e ottimizzata per smartphone per pianificare le soste GPL sulla tratta Genova ⇄ Napoli. Mantiene Firebase/Google Sign-In e la sincronizzazione privata PC ↔ telefono.

## Importazione essenziale Autostrade.it

Quando incolli una lista Autostrade, l'app conserva soltanto:
- nome area, autostrada/ramo, direzione e km: servono al posizionamento sul percorso;
- prezzo GPL (e soltanto GPL);
- chiusure dell'intera area/distributore che si sovrappongono alla fascia 07:00–22:00.

Sono ignorati benzina, gasolio, metano, HVO, AdBlue, prezzi di altri carburanti, ricariche elettriche, marchi di distributori/ristoro, servizi igienici, camper service e note non pertinenti al rifornimento. Una chiusura notturna interamente esterna alla fascia 07:00–22:00 (ad es. 22:00–06:00) non viene importata. Un evento notturno che tocca anche la fascia di utilizzo (es. 21:00–06:00) viene conservato per sicurezza perché può interessare un arrivo alle 21:30. Una chiusura totale senza orari leggibili viene segnalata e l'area non viene proposta finché non viene verificata manualmente.

Se il prezzo GPL manca o non è leggibile, l'area viene mostrata in “Aree da verificare” e non viene usata per consigliare una sosta. I prezzi confermati manualmente o registrati da un rifornimento hanno sempre priorità rispetto alle nuove importazioni. Quando arriva una lista Autostrade più recente, questa sostituisce le vecchie chiusure e gli avvisi importati risolti: una chiusura non rimane attiva se non è più presente nella nuova lista.

## Layout smartphone

Interfaccia ridotta a quattro schede: Piano, Aree, Rifornimento e Auto. La schermata Piano mostra in primo piano autonomia, posizione, finestra prudenziale e una sola sosta consigliata. Le alternative e la spesa complessiva sono raccolte in un pannello chiudibile. I parametri secondari, l’apprendimento, la chiusura viaggio e l’inserimento manuale sono richiudibili; comandi e campi sono dimensionati per il tocco su smartphone.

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

## Aggiornamento GitHub Pages

1. Estrai lo ZIP.
2. Nel repository GitHub usa **Code → Add file → Upload files**.
3. Carica i file contenuti nella cartella, sostituendo quelli esistenti nella radice.
4. Fai **Commit changes**.
5. Apri il sito e aggiorna; il Service Worker usa una cache nuova `gpl-v2-9-0`.

Non cancellare i dati del browser e non cambiare repository/indirizzo: il primo dispositivo conserva il backup locale prima della sincronizzazione.
