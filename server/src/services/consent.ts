// Informativa e consenso (coerente con docs/dati.md). Cambiando il testo si cambia la versione.
export const CONSENT_VERSION = "2026-12-25-v5";

/** Tutte le versioni pubblicate, dalla più vecchia: l'ordine è quello di questo elenco, non delle stringhe. */
const CONSENT_HISTORY = ["2026-12-17", "2026-12-17-v2", "2026-12-22-v3", "2026-12-24-v4", CONSENT_VERSION];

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

Registro: il sistema scrive chi, nell'azienda, apre la tua scheda o la usa: l'email della persona, che cosa ha fatto e quando. Serve a sapere chi ha visto i tuoi dati.

Tempo in più: se ti serve più tempo, chiedilo all'azienda prima di iniziare. Può darti il 25% o il 50% in più. Non ti chiediamo il motivo e non lo salviamo. Il punteggio non cambia; l'azienda vede accanto al risultato quanto tempo in più hai avuto.

Conservazione: conserviamo i dati, compreso il questionario, per 180 giorni dalla fine della partita, poi vengono cancellati automaticamente. Le righe del registro durano 180 giorni. Puoi chiedere la cancellazione anticipata in qualsiasi momento, con un pulsante: la fa una persona dell'azienda e vale anche per decisione, richieste e registro.

Decide una persona: il punteggio non esclude nessuno in automatico e il sistema non propone mai una decisione. Una persona dell'azienda può scrivere qui la sua decisione: salviamo se vai avanti, se sei in attesa o se non prosegui, un motivo breve, l'email di chi ha deciso e la data. La decisione non compare in questo sito: chiedila all'azienda. Quando la prova è finita puoi chiedere una revisione, con un pulsante, e all'azienda una spiegazione del risultato. Di ogni richiesta salviamo solo il tipo, le date e se è aperta o chiusa.

Proseguendo dichiari di aver letto questa informativa e di accettarla.`;

/** Traduzione per chi gioca in inglese: stesso contenuto e stessa versione; fa fede il testo italiano. */
export const CONSENT_TEXT_EN = `Before you start, here is exactly what happens to your data.

What we measure: during the game we measure timings, attempts, hints used, the objects you touch, the path you take through the room (one position every 2 seconds), the times you leave the game window, when you paste text (we only count the characters, never the content), the type of device (computer or phone), the screen width band, the average fps, the programming language you choose, and the number and length of your pauses. We also measure:
- the mode you play in (computer, phone or VR headset) and when you change it;
- how long passes between opening a puzzle and your first action;
- when you leave full screen and how long it takes you to return;
- technical problems: choppy graphics, no network, leaving VR mode.

Final questionnaire: at the end you can, if you like, give a score from 1 to 5 for clarity, difficulty and ease of the controls. It is optional, it helps us improve the game and it does not change your score. The company does not see it; the platform operator only sees averages, from at least 5 responses.

Why: to assess the skills the role requires, that is, how you carry out the task. Mode and technical problems are used to compare tests on equal terms; full-screen exits are used to keep the test fair and are clarified with you. These new data do not count towards your score. We draw no conclusions about emotions or personality.

What we do NOT collect: we do not use your webcam or microphone, we do not record the keys you press or raw mouse movements, we do not store your IP address and we do not estimate emotions, stress or personality. If you use a VR headset we do not collect the movements of your head, hands, eyes or controllers, your height, the shape of the room you are in, or any discomfort.

Who sees the data: the company that invited you sees your score, the game metrics and a timeline of your session. The timeline shows when you enter and leave rooms, which puzzles you open, when you answer and whether the answer is right, when you ask for a hint, when you leave the window and for how long, and when you paste text and how many characters. The company does not see the text of your answers or what you paste. It does not see where you are moment by moment, only the share of the room you covered. It does not see which objects you touch, only how many. It does not see the individual changes to your answers, only how many there are. The platform operator sees your name, your email, the company that invited you, the status of your test and your score as a percentage, to run the service and handle deletion requests. You do not see your score at the end of the game.

Access log: the system records who, at the company, opens or uses your record: the person's email, what they did and when. This lets us know who has seen your data.

Extra time: if you need more time, ask the company before you start. It can give you 25% or 50% more. We do not ask you why and we do not store the reason. Your score does not change; next to your result the company sees how much extra time you had.

Retention: we keep the data, including the questionnaire, for 180 days after the end of the game, then it is deleted automatically. Access log entries are kept for 180 days. You can ask for earlier deletion at any time, with a button: a person at the company does it, and it also covers the decision, your requests and the access log.

A person decides: the score does not rule anyone out automatically and the system never suggests a decision. A person at the company can record their decision here: we store whether you move forward, are on hold or do not continue, a short reason, the email of the person who decided and the date. The decision is not shown to you on this site: ask the company for it. When the test is finished you can ask for a review, with a button, and ask the company to explain the result. For each request we only store its type, its dates and whether it is open or closed.

By continuing you confirm that you have read this notice and accept it.

This is a translation of the Italian notice. If the two differ, the Italian text prevails.`;
