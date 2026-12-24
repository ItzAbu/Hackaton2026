// Informativa e consenso (coerente con docs/dati.md). Cambiando il testo si cambia la versione.
export const CONSENT_VERSION = "2026-12-24-v4";

/** Tutte le versioni pubblicate, dalla più vecchia: l'ordine è quello di questo elenco, non delle stringhe. */
const CONSENT_HISTORY = ["2026-12-17", "2026-12-17-v2", "2026-12-22-v3", CONSENT_VERSION];

/** Il consenso copre i dati della versione 3 (docs/dati.md)? Una versione sconosciuta non li copre. */
export const coversV3Data = (version: string): boolean =>
  CONSENT_HISTORY.indexOf(version) >= CONSENT_HISTORY.indexOf("2026-12-22-v3");

export const CONSENT_TEXT = `Prima di iniziare, ecco in modo chiaro cosa succede con i tuoi dati.

Cosa misuriamo: durante il gioco misuriamo i tempi, i tentativi, gli aiuti usati, gli oggetti che tocchi, il percorso che fai nella stanza (una posizione ogni 2 secondi), le volte in cui esci dalla finestra del gioco, quando incolli del testo (conteggiamo solo i caratteri, mai il contenuto), il tipo di dispositivo (computer o telefono), la fascia di larghezza dello schermo, gli fps medi, il linguaggio di programmazione che scegli e numero e durata delle pause. Misuriamo anche:
- la modalità con cui giochi (computer, telefono o visore VR) e quando la cambi;
- quanto tempo passa tra l'apertura di un enigma e la tua prima azione;
- quando esci dallo schermo intero e dopo quanto rientri;
- i problemi tecnici: immagine poco fluida, rete assente, uscita dalla modalità VR.

Questionario finale: alla fine puoi dare, se vuoi, un voto da 1 a 5 a chiarezza, difficoltà e comodità dei comandi. È facoltativo, serve a migliorare il gioco e non cambia il punteggio. L'azienda non lo vede; il gestore della piattaforma vede solo le medie, con almeno 5 risposte.

Perché: per valutare le competenze richieste dal ruolo, cioè come svolgi il compito. Modalità e problemi tecnici servono a confrontare le prove a parità di condizioni; le uscite dallo schermo intero servono alla correttezza della prova e si chiariscono con te. Questi dati nuovi non entrano nel punteggio. Non facciamo nessuna deduzione su emozioni o personalità.

Cosa NON raccogliamo: non usiamo webcam né microfono, non registriamo i tasti che premi né i movimenti grezzi del mouse, non salviamo il tuo indirizzo IP e non stimiamo emozioni, stress o personalità. Se usi un visore VR non raccogliamo i movimenti di testa, mani, occhi e controller, la tua altezza, la forma della stanza in cui ti trovi né eventuali malesseri.

Chi vede i dati: l'azienda che ti ha invitato vede il tuo punteggio, le metriche del gioco e una cronologia della partita. La cronologia dice quando entri ed esci dalle stanze, quali enigmi apri, quando rispondi e se la risposta è giusta, quando chiedi un aiuto, quando esci dalla finestra e per quanto, quando incolli del testo e quanti caratteri. L'azienda non vede il testo delle tue risposte né quello che incolli. Non vede dove ti trovi momento per momento, ma solo la quota di stanza percorsa. Non vede quali oggetti tocchi, ma solo quanti. Non vede le singole modifiche alle risposte, ma solo quante sono. Il gestore della piattaforma vede il tuo nome, la tua email, l'azienda che ti ha invitato, lo stato della prova e il punteggio in percentuale, per gestire il servizio e le richieste di cancellazione. Tu non vedi il punteggio al termine della partita.

Conservazione: conserviamo i dati, compreso il questionario, per 180 giorni dalla fine della partita, poi vengono cancellati automaticamente. Puoi chiedere la cancellazione anticipata in qualsiasi momento.

Decide una persona: il punteggio non esclude nessuno in automatico. Puoi chiedere all'azienda una spiegazione del risultato e una revisione.

Proseguendo dichiari di aver letto questa informativa e di accettarla.`;
