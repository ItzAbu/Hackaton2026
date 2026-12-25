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
- **Chi vede cosa:** l'azienda vede punteggi, metriche e una cronologia della partita: ingressi e uscite dalle stanze (con il motivo dell'uscita), enigmi aperti, risposte (giuste o sbagliate, numero del tentativo), aiuti, uscite dalla finestra (con la durata) e incolla (solo il numero di caratteri), ognuno con il momento. Non vede il testo delle risposte o incollato, le posizioni (solo la quota di stanza percorsa), quali oggetti sono stati toccati (solo quanti) né le singole modifiche alle risposte (solo quante).
- **Decide una persona:** il punteggio non esclude nessuno in automatico. Il candidato può chiedere spiegazioni e revisione.
- **Equità:** le metriche di tempo non devono penalizzare chi ha connessione lenta o dispositivi diversi; fps e dispositivo servono a controllarlo.

## Aggiunte del gioco versione 2 (accordo dei due team, 17/12/2026)

| Dato | Scopo | Conservazione |
| --- | --- | --- |
| Linguaggio scelto per gli esercizi | mostrare il codice nel linguaggio del candidato; l'azienda confronta candidati a parità di linguaggio | come la sessione (180 giorni) |
| Pause: numero e durata totale (calcolati dal server) | tempo effettivo di gioco e correttezza della prova | come la sessione |
| Enigmi estratti per ogni stanza e stato della stanza | ricostruire la partita e calcolare il punteggio | come la sessione |

Il codice inviato negli esercizi a modifica libera **non** viene salvato: si registra solo se la risposta era giusta. I tasti scelti dal candidato restano nel suo browser.

## Aggiunte del gioco versione 3 (ok dell'utente, 22/12/2026)

Valgono solo per chi ha accettato l'informativa `2026-12-22-v3` o successiva: per le partite con un consenso precedente il server scarta questi eventi.

| Dato | Scopo | Conservazione |
| --- | --- | --- |
| Modalità della partita (`desktop`, `mobile`, `vr`) e suoi cambi: evento `mode_change` | confrontare i candidati a parità di condizioni, capire problemi tecnici | come la sessione (180 giorni) |
| Tempo tra l'apertura di un enigma e la prima azione: evento `first_action` | distinguere lettura e ragionamento dall'esecuzione | come la sessione |
| Uscite dallo schermo intero e rientri: eventi `fullscreen_exit` e `fullscreen_enter` | correttezza della prova, da chiarire con il candidato | come la sessione |
| Problemi tecnici: evento `tech_issue` (tipo: fps bassi, rete, uscita dalla VR) | non penalizzare chi ha avuto problemi del dispositivo | come la sessione |
| Questionario finale facoltativo, voti 1-5: chiarezza, difficoltà percepita, comodità dei comandi | migliorare il gioco. Non entra nel punteggio e l'azienda non lo vede: l'amministratore vede solo medie con almeno 5 risposte | come la sessione |

Metriche nuove, calcolate dal server da eventi già raccolti (nessun dato in più): enigmi riaperti, tempo tra un errore e il tentativo successivo, enigmi risolti dopo un aiuto.

Restano esclusi anche in VR: movimenti di testa, mani, occhi e controller, altezza della persona, forma della stanza reale e malessere fisico. I primi identificano la persona, l'ultimo riguarda la salute.

## Dati del sito (non raccolti dal gioco)

Proposta del team backend del 17/12/2026: **da confermare con il frontend** (regola dei dati condivisi). Dettagli delle API in docs/api-sito.md.

| Dato | Chi lo fornisce | Scopo | Conservazione |
| --- | --- | --- | --- |
| Account candidato: nome, email, hash della password, data di verifica email | il candidato, se crea l'account (facoltativo) | mostrargli gli inviti ricevuti in un unico posto | finché il candidato non lo cancella dal portale; cancellazione immediata |
| Collegamento invito ↔ account | il candidato (riscatto col link) o abbinamento per email verificata | elenco "I miei inviti" | come l'invito (180 giorni) |
| Recensione del servizio: voto 1-5 e commento facoltativo | azienda o candidato, volontariamente | qualità del servizio, vista solo dall'amministratore | finché l'autore non la cancella o cancella l'account |
| Richiesta azienda: nome azienda, partita IVA, sito, ruolo di chi chiede, messaggio, esito e nota dell'amministratore | l'utente che vuole usare il servizio come azienda | valutare e attivare il cliente | finché esiste l'account utente; le richieste rifiutate 180 giorni. Un'azienda chiusa conserva nome, email e hash della password finché il gestore non la cancella, anche se chi la gestiva elimina il proprio account |
| Account amministratore: email, hash della password | creato da script | gestione del servizio | finché serve |
| Giochi composti: nome, ruolo, elenco delle stanze | l'azienda | invitare i candidati con le stanze scelte | finché esiste l'azienda (archiviati: non più utilizzabili) |
| Stanze scritte dall'azienda: titolo, arredi, testi e soluzioni delle attività, versioni, data di pubblicazione | l'azienda, che conferma di non chiedere dati personali | far giocare le attività della mansione | finché esiste l'azienda; le versioni usate servono ai risultati già fatti |
| Abbonamento dell'azienda: piano, stato, giorno di rinnovo, piano chiesto, uso della nostra IA e se l'ha chiesta | l'amministratore; le richieste le fa l'azienda | applicare i limiti del piano | finché esiste l'azienda |
| Storico dell'abbonamento (`PlanChange`): campo cambiato, valore prima e dopo, email dell'amministratore, data | scritto dal server a ogni modifica dell'amministratore | sapere chi ha cambiato che cosa e quando | finché esiste l'azienda |
| Consumo mensile (`Usage`): azienda, mese, numero di inviti e di creazioni con la nostra IA. Nessun dato sui candidati: cancellarne uno non cambia il numero | contato dal server | far rispettare i limiti mensili | finché esiste l'azienda |
| Creazioni con la nostra IA (`AiCreation`): azienda, codice casuale, mese, numero di richieste, se il modello ha risposto, ora di inizio. Mai il testo | contato dal server | non contare due volte la stessa stanza e restituire la creazione se il modello non risponde | un giorno: si cancella al primo uso dell'IA dopo quel tempo; comunque insieme all'azienda |
| Interruttori della nostra IA (`AiSwitch`): che cosa, accesa o spenta, email dell'amministratore, data | scritto dal server quando l'amministratore la accende o la spegne | fermare la spesa e sapere chi l'ha fatto e quando | finché esiste il servizio |
| Messaggi non spediti (`PendingMail`): indirizzo, oggetto e testo (cifrato) delle email che il sito non ha potuto mandare: conferma dell'account, nuova password, inviti, esito delle richieste. Decisione dell'utente del 25/12/2026 | scritto dal server quando l'invio automatico è spento o non riesce | farli mandare a mano dall'amministratore, che per questo ne legge il testo e i link | finché l'amministratore non li toglie, al massimo 7 giorni |
| Copie del database, solo sul PC di casa (docs/pc-casa.md) | scritte dal server una volta al giorno | non perdere i dati se il disco si rompe | 7 giorni: un dato cancellato resta nelle copie fino ad allora |
| Contatori dei limiti (`RateLimitHit`): HMAC, con il segreto del server, di email, codice, token o id dell'account; numero di richieste e scadenza. Mai email in chiaro né IP | calcolati dal server | fermare i tentativi ripetuti (accesso, registrazione, inviti, gioco) | contano al massimo un'ora; le righe scadute si cancellano alla pulizia successiva (ogni 6 ore, su Netlify una volta al giorno) |
| Inviti cancellati (`DeletedInvite`): hash SHA-256 del token d'invito e data di cancellazione | calcolati dal server quando l'azienda cancella un candidato | dire a chi apre il vecchio link che i suoi dati sono stati cancellati | 180 giorni |

- Il candidato nel portale vede lo stato dei suoi inviti, **non** punteggi né metriche.
- L'amministratore (gestore della piattaforma) vede numeri aggregati, l'anagrafica delle aziende clienti e l'elenco dei candidati di tutte le aziende (nome, email, azienda, stato, livello, punteggio in percentuale), per gestire il servizio e rispondere alle richieste di cancellazione. Vede chi ha chiesto la cancellazione e può cancellare i dati lui stesso solo se l'azienda è chiusa. Decisione dell'utente del 17/12/2026. Non vede gli eventi né il dettaglio delle metriche. Vede anche medie per enigma, senza candidati, da 5 partite in su, per correggere gli enigmi. Le recensioni dei candidati restano senza nome.
- Il testo delle recensioni non si usa per valutare nessuno.

## Guida agentica "Guida" (23/12/2026, decisione dell'utente: via libera al piano della gara)

| Dato | Chi lo fornisce | Scopo | Conservazione |
| --- | --- | --- | --- |
| Testo delle domande alla guida e risposte | il visitatore | rispondere: il testo va al fornitore del modello (scelto da SkillEscape, o dal visitatore con la sua chiave) | **non salvato** sul server; la cronologia resta nella scheda aperta e sparisce chiudendola |
| Ultime 3 domande e risposte della conversazione (fino a 1200 caratteri ciascuna) | il visitatore e la guida | capire le domande che seguono: vanno al fornitore del modello insieme alla domanda nuova | **non salvate** sul server; restano nella pagina aperta e spariscono chiudendola o con "Nuova conversazione" |
| Chiave del modello del visitatore (BYOK, facoltativa) | il visitatore | usare il suo modello | solo nel suo browser (localStorage) finché non la cancella o esce dal suo account; il server la inoltra al router scelto e non la salva né la scrive nei log |
| Descrizione del ruolo e delle competenze scritta in "Crea con l'IA", bozze generate e testo della singola attività da riscrivere | l'azienda | preparare o riscrivere bozze di stanze: il testo passa dal nostro server. Con la nostra IA va a Microsoft Azure OpenAI; con la chiave dell'azienda va al fornitore che ha scelto. Nessun dato dei candidati | richieste e risposte **non salvate** sul server né nei log; richiesta e bozze restano nella scheda del browser (sessionStorage) fino al salvataggio o alla chiusura. Le stanze salvate come bozze si conservano come quelle scritte a mano |
| Annuncio di lavoro incollato nella home | il visitatore | portarlo nel campo della guida | solo nella scheda del suo browser (sessionStorage), cancellato appena la guida lo legge; parte verso il modello solo se la persona lo invia |
| Lingua scelta per la guida (it o en, facoltativa) | il visitatore, col commutatore o con ?lang | mostrare la guida nella sua lingua | solo nel suo browser (localStorage `skillescape.lang`) finché non la cambia; mai inviata al server |
| Contatori dei limiti della guida (richieste e token al giorno, richieste per IP) | calcolati dal server | limiti di spesa e di abuso | in memoria, azzerati ogni giorno; nessun IP su disco |
| Nome, ruolo ed elenco delle stanze di un gioco creato dalla guida | l'azienda, dopo conferma | come i giochi composti | come i giochi composti |

- Agli agenti, interni o di altri siti, non arriva nessun dato dei candidati: né nomi né punteggi né eventi.
- La conversazione precedente non passa alle reti di altri siti: ricevono solo la richiesta che la guida scrive per loro. Il visitatore legge, prima della prima domanda, che risponde un'IA e può sbagliare.
- Le reti di altri siti si caricano solo con il consenso del visitatore e girano nel suo browser; non ricevono la chiave né i dati privati della sessione. Se il sito offre dati agli agenti, dopo il consenso il browser apre una sua pagina nascosta: come in una visita normale, quel sito vede l'indirizzo IP e può usare i suoi cookie. A noi non arriva nulla di tutto questo.
- Il catalogo pubblico delle stanze (MCP) dà solo titoli, livelli, tempi e competenze: mai domande, soluzioni o aiuti.

## Impara giocando (24/12/2026, via dell'utente)

| Dato | Chi lo fornisce | Scopo | Conservazione |
| --- | --- | --- | --- |
| Avanzamento delle lezioni: passo raggiunto, esito, date dei ripassi | chi usa `/impara` | riprendere la lezione e proporre il ripasso | solo nel suo browser (localStorage `skillescape.learn`) finché non lo cancella; mai inviato al server, l'azienda non lo vede |
| Lavoro dell'esercizio aperto: cavi, pezzi e configurazione | chi usa `/impara` | riprenderlo dopo una ricarica | solo nella scheda del browser (sessionStorage `skillescape.learn.work`), sparisce chiudendola o a esercizio finito; mai inviato al server |

## Aggiunte della versione 4 (24/12/2026, via dell'utente a tutta la lista del backlog)

Spiegate dall'informativa `2026-12-25-v5`. Non sono misure del gioco: richieste, registro e decisione valgono anche per le partite con un consenso precedente, perché tutelano il candidato.

| Dato | Chi lo fornisce | Scopo | Conservazione |
| --- | --- | --- | --- |
| Decisione (`Decision`): esito (avanti, in attesa, non prosegue), motivo breve, email di chi ha deciso, data | l'azienda | documentare che decide una persona; il sistema non propone mai un esito | insieme alla partita: si cancella con il candidato |
| Richieste del candidato (`CandidateRequest`): tipo (revisione, cancellazione), data, stato, data di chiusura. Nessun testo libero | il candidato | esercitare i diritti scritti nell'informativa. Cancella una persona, non il sistema | come la partita |
| Registro degli accessi (`AccessLog`): chi (email), quale candidato, azione, data | scritto dal server | sapere chi ha visto o usato i dati di un candidato | 180 giorni, o prima se il candidato si cancella |
| Tempo in più dell'invito: 0, 25 o 50% | l'azienda | dare più tempo a chi lo chiede. **Il motivo non si chiede e non si salva** | come l'invito |
| Posizione aperta (`Position`): titolo, gioco, ultimo giorno per gli inviti, stato; a quale posizione è collegato un invito | l'azienda | tenere insieme i candidati della stessa selezione | finché esiste l'azienda o finché non la cancella; il collegamento, come l'invito |
| Colleghi dell'azienda (`CompanyMember`): email, ruolo (selezionatore o sola lettura), account collegato, date di invito e ingresso; del link d'invito solo l'hash | chi gestisce l'azienda | dare accesso a più persone, ognuna con i suoi permessi, e sapere nel registro chi ha fatto che cosa | finché non viene tolto dal team, elimina il suo account o si cancella l'azienda; gli inviti non accettati si cancellano 30 giorni dopo la scadenza |
