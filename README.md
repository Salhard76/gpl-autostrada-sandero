# GPL Autostrada Sandero · v2.20.8

La v2.20.8 introduce il questionario di viaggio differito e modificabile dallo Storico. Ogni modifica viene salvata subito in bozza sul dispositivo; quando chiudi la schermata la bozza viene sincronizzata con Firebase. Chiudere per errore la schermata non perde i dati. Solo il salvataggio esplicito aggiorna i dati definitivi del viaggio e i riepiloghi statistici. Il confronto dei tempi usa, quando inserita, la durata prevista da Waze/Google Maps e sottrae le soste effettive; sulle tratte lunghe resta una verifica porta-a-porta oltre le 8 ore. Le schede principali mostrano icone funzionali.

## Questionario viaggio

Dallo Storico apri **Completa dati** o **Modifica dati**. Puoi registrare climatizzatore, occupanti, bagagli, numero e durata totale delle soste, orari effettivi, durata di guida prevista dal navigatore ed eventuali cause di ritardo. Il questionario è facoltativo e può essere completato anche giorni dopo. La bozza viene conservata subito sul dispositivo e sincronizzata con Firebase quando chiudi il questionario; il salvataggio esplicito aggiorna lo stesso viaggio e non crea duplicati. Le statistiche descrittive confrontano consumi ricostruibili per climatizzatore, occupanti, bagagli, numero e durata delle soste; il riepilogo conta anche i viaggi oltre previsione e le cause di ritardo dichiarate. I risultati mostrano la numerosità del campione e non dimostrano da soli un rapporto di causa-effetto. Una bozza non salvata non entra nell’apprendimento e nessuna statistica modifica automaticamente i consumi di riferimento.

## Sicurezza dei dati

Prezzi personali, impostazioni dell'auto, aree e dati storici esistenti vengono mantenuti. Firebase e le regole Firestore non sono modificati. `prezzi.json` è escluso dal pacchetto e non deve essere sovrascritto durante il caricamento su GitHub.

