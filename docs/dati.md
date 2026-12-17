# Dati raccolti dal gioco

Obiettivo: capire come il candidato risolve i problemi del ruolo, con dati utili a valutare le competenze. Ogni dato qui sotto ha uno scopo. Aggiungerne uno richiede l'accordo dei due team e una riga in questa tabella.

## Eventi
Tutti hanno `id` (uuid), `t` (millisecondi dall'inizio della sessione) e il tipo. Il server aggiunge l'ora di ricezione.

| Tipo | Campi in `data` | Serve a |
| --- | --- | --- |
| `room_enter` / `room_exit` | motivo (risolta, tempo scaduto, uscita) | durata e completamento |
| `object_interact` | id oggetto, ms di interazione | esplorazione, ordine delle scelte |
| `puzzle_open` / `puzzle_close` | - | tempo di lettura e di ragionamento |
| `answer_submit` | numero tentativo, ms dall'apertura, corretto sì/no | accuratezza, perseveranza |
| `answer_change` | numero di modifiche prima dell'invio | indecisione, revisione |
| `hint_request` | numero aiuto | autonomia |
| `position_sample` | x, z, ogni 2 secondi nella stanza | percorso, esplorazione |
| `focus_lost` / `focus_gained` | ms fuori dalla finestra | correttezza della prova |
| `paste` | campo, numero di caratteri (non il contenuto) | correttezza della prova |
| `session_meta` | classe del dispositivo (desktop/mobile), larghezza schermo a fasce, fps medio | problemi tecnici, equità del confronto |

## Metriche derivate (calcolate dal server)
Per competenza: precisione, velocità rispetto al tempo previsto, tentativi medi, uso degli aiuti, costanza, ordine seguito nelle stanze, esplorazione, anomalie (perdite di focus, incolla).
Sono misure di **come si svolge il compito**. Non descrivono personalità, emozioni o stato d'animo.

## Cosa non si raccoglie
- Webcam, microfono, schermo, posizione geografica.
- Movimenti grezzi del mouse e tasti premuti: servono a inferire stati emotivi, e il regolamento europeo sull'IA vieta di inferire le emozioni dei candidati nella selezione.
- Qualunque stima di emozioni, stress, personalità, salute, età, genere, origine.
- Indirizzi IP e impronte del dispositivo.
- Domande su opinioni, vita privata, famiglia, salute.

## Regole
- **Consenso** registrato (testo e versione) prima del primo evento. L'informativa dice cosa si misura, perché, per quanto tempo, chi lo vede.
- **Pseudonimi:** gli eventi usano un identificativo; nome ed email stanno in una tabella separata.
- **Conservazione:** 180 giorni dalla fine della sessione, poi cancellazione automatica. Cancellazione anticipata a richiesta.
- **Chi vede cosa:** l'azienda vede punteggi e metriche, non gli eventi grezzi.
- **Decide una persona:** il punteggio non esclude nessuno in automatico. Il candidato può chiedere spiegazioni e revisione.
- **Equità:** le metriche di tempo non devono penalizzare chi ha connessione lenta o dispositivi diversi; fps e dispositivo servono a controllarlo.
