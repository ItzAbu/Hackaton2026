// Testi italiani e inglesi delle pagine pubbliche (tranne home e guida). La lingua si sceglie in ../lang.ts.
// Area aziende: HelpPage e PrivacyPage restano in italiano.
import type { Lang } from "../lang";

const it = {
  pages: { privacy: "Privacy e dati", help: "Aiuto", roadmap: "Roadmap", demo: "Prova un gioco", notFound: "Pagina non trovata" },
  backHome: "Torna alla home",

  demo: {
    intro:
      "Scegli un gioco e provalo come lo vedrebbe un candidato: due stanze di prova, con enigmi diversi da quelli " +
      "delle selezioni. La partita di prova non conta per nessuna selezione.",
    /** Solo in inglese: il gioco non è tradotto */
    language: "",
    games: null as null | Record<"sviluppatore" | "elettricista", { title: string; place: string; text: string; rooms: [string, string] }>,
    shot: (game: string) => `Schermata del gioco ${game}`,
    rooms: (a: string, b: string, minutes: number) => `Due stanze di prova, ${a} e ${b}: ${minutes} minuti al massimo.`,
    play: "Gioca la demo",
    playAs: (game: string) => ` da ${game.toLowerCase()}`,
    preparing: "Preparazione…",
    preparingGame: "Preparazione della partita…",
    unreachable: "Server non raggiungibile. Riprova tra poco.",
    failed: (status: number) => `Errore ${status}`,
    limit: "Limite delle demo raggiunto",
    tooMany: "Troppe richieste, riprova tra poco",
  },

  roadmap: {
    intro: "Cosa c'è oggi e le prossime tappe, con la data prevista. Il segno giallo indica la prossima.",
    next: "Prossima tappa",
    phases: [
      { label: "Già disponibile", items: ["Due giochi, Sviluppatore ed Elettricista, con cinque stanze 3D ciascuno", "Si gioca da computer e da telefono", "VR sul Meta Quest 3, in prova"] },
      { label: "15 marzo 2027", items: ["Fine dello sviluppo della web app (MVP)"] },
      { label: "30 aprile 2027", items: ["Lancio ufficiale della piattaforma", "Attivazione dei piani in abbonamento"] },
      { label: "1 settembre 2027", items: ["Prime aziende pilota della regione"] },
    ],
  },

  help: {
    guide: "Guida rapida",
    note: "",
    steps: [
      { t: "Crea il candidato", d: "Dalla pagina Candidati inserisci nome ed email." },
      { t: "Invia il link", d: "Copia il link d'invito e mandalo al candidato: vale per una sola partita." },
      { t: "Il candidato gioca", d: "Legge cosa viene misurato, dà il consenso e gioca l'escape room." },
      { t: "Leggi il report", d: "Nel dettaglio del candidato trovi punteggi per competenza e metriche." },
    ],
    faqTitle: "Domande frequenti",
    faq: [
      { q: "Quanto durano i giochi?", a: "Sviluppatore ed Elettricista hanno 5 stanze ciascuno, di difficoltà crescente: al massimo 50 minuti in tutto. Ogni stanza ha il suo tempo limite, mostrato prima di iniziare. Il menu di pausa non ferma il tempo." },
      { q: "Cosa c'è nelle stanze?", a: "Nel gioco Sviluppatore fino a 18 enigmi, estratti a caso per ogni candidato, nel linguaggio che sceglie tra 15. Nel gioco Elettricista prove pratiche e teoriche." },
      { q: "Cosa vede il candidato?", a: "Prima di giocare vede cosa viene misurato e come saranno usati i dati; alla fine un riepilogo, senza punteggio." },
      { q: "Come si calcola il punteggio?", a: "Lo calcola solo il server, per competenza, in base a correttezza, errori e aiuti usati. Il candidato non può modificarlo dal browser." },
      { q: "Il punteggio decide chi assumere?", a: "No. È un supporto: decide una persona, e il punteggio va letto insieme al colloquio." },
      { q: "Il candidato può giocare più volte?", a: "No, ogni link permette una sola partita." },
    ],
  },

  privacy: {
    courtesy: "",
    lead: "Il gioco misura come il candidato svolge il compito. Ecco cosa si raccoglie, per quanto tempo e chi lo vede.",
    collectedTitle: "Cosa si raccoglie",
    collected: [
      "Nome ed email del candidato, tenuti in una tabella separata dai dati di gioco.",
      "Eventi di gioco con un identificativo pseudonimo: ingresso e uscita dalla stanza, interazioni con gli oggetti, apertura degli enigmi, risposte inviate, modifiche alle risposte, aiuti richiesti.",
      "Posizione nella stanza, campionata ogni 2 secondi.",
      "Perdite di focus della finestra e incolla (solo il numero di caratteri, non il contenuto).",
      "Classe del dispositivo, fascia di larghezza dello schermo e fps medio, per controllare l'equità del confronto.",
      "Linguaggio di programmazione scelto, numero e durata delle pause, enigmi estratti in ogni stanza.",
      "Modalità della partita (computer, telefono o visore VR) e suoi cambi, per confrontare i candidati a parità di condizioni.",
      "Tempo tra l'apertura di un enigma e la prima azione; uscite dallo schermo intero e rientri.",
      "Problemi tecnici: immagine poco fluida, rete assente, uscita dalla modalità VR.",
      "Questionario finale facoltativo, voti da 1 a 5: non entra nel punteggio e l'azienda non lo vede. Il gestore vede solo le medie, con almeno 5 risposte.",
      "Il consenso, con testo e versione, registrato prima del primo evento.",
    ],
    excludedTitle: "Cosa non si raccoglie",
    excluded: [
      "Webcam, microfono, schermo, posizione geografica.",
      "Movimenti grezzi del mouse e tasti premuti.",
      "In VR: movimenti di testa, mani, occhi e controller, altezza, forma della stanza reale, malessere.",
      "Stime di emozioni, stress, personalità, salute, età, genere, origine.",
      "Indirizzi IP e impronte del dispositivo.",
      "Domande su opinioni, vita privata, famiglia, salute.",
    ],
    keepTitle: "Conservazione e chi vede cosa",
    keepLabel: "Conservazione",
    keep: "180 giorni dalla fine della sessione, poi cancellazione automatica.",
    earlyLabel: "Cancellazione anticipata",
    earlyBefore: "A richiesta. Dal ",
    earlyLink: "dettaglio del candidato",
    earlyAfter: " si può cancellare subito ogni suo dato, con il pulsante di cancellazione.",
    whoLabel: "Chi vede cosa",
    who: "Ogni azienda vede solo i propri candidati: punteggi e metriche, non gli eventi grezzi. Il gestore della piattaforma vede l'elenco di tutti i candidati (nome, email, azienda, stato, punteggio in percentuale) per gestire il servizio e le richieste di cancellazione.",
    decidesLabel: "Chi decide",
    decides: "Decide una persona: il punteggio non esclude nessuno in automatico. Il candidato può chiedere spiegazioni e revisione.",
    fairLabel: "Equità",
    fair: "Le metriche di tempo non devono penalizzare chi ha una connessione lenta o dispositivi diversi.",
  },

  auth: {
    loginDoc: "Accedi",
    registerDoc: "Crea account · Area utente",
    loginTitle: "Accedi",
    registerTitle: "Crea il tuo account",
    loginSub: "Candidati e aziende accedono da qui. Dopo l'accesso si apre la tua area.",
    registerSub:
      "Con l'account ritrovi gli inviti delle aziende e puoi chiedere l'accesso per la tua azienda. " +
      "Per giocare non serve: basta il link che hai ricevuto.",
    otherType: "Questa pagina richiede un altro tipo di account: con quello attuale non puoi aprirla.",
    connected: "Sei già collegato.",
    goArea: "Vai alla tua area",
    otherAccount: "Accedi con un altro account",
    login: "Accedi",
    register: "Crea account",
    name: "Nome e cognome",
    email: "Email",
    password: "Password",
    hint: "Almeno 10 caratteri. Ti mandiamo un'email per verificare l'indirizzo.",
    wait: "Attendi...",
    forgot: "Password dimenticata?",
    tooManyLogin: "Troppi tentativi: riprova tra un minuto.",
    tooManyRegister: "Troppi tentativi: riprova più tardi.",
    wrong: "Email o password non corretti.",
    taken: "Questa email è già registrata: prova ad accedere.",
    check: "Controlla i dati inseriti.",
    unreachable: "Server non raggiungibile. Riprova tra poco.",
    unexpected: "Errore imprevisto.",
  },

  reset: {
    doc: "Recupera la password",
    newTitle: "Scegli una nuova password",
    askTitle: "Password dimenticata",
    askSub: "Scrivi l'email del tuo account: ti mandiamo un link per sceglierne una nuova.",
    changed: "Password cambiata. Ora puoi accedere con quella nuova.",
    badLink: "Il link non è valido, è scaduto o è già stato usato. Scrivi la tua email per riceverne un altro.",
    sent: "Se l'indirizzo è registrato, tra poco ricevi un'email con il link. Vale un'ora: guarda anche nello spam.",
    noMail: "Su questo sito l'invio delle email non è ancora attivo: per cambiare password contatta chi lo gestisce.",
    tooMany: "Troppi tentativi: riprova tra un'ora.",
    unreachable: "Server non raggiungibile. Riprova tra poco.",
    failed: "Operazione non riuscita. Controlla i dati e riprova.",
    goLogin: "Vai all'accesso",
    backLogin: "Torna all'accesso",
    newPassword: "Nuova password (almeno 10 caratteri)",
    email: "Email",
    wait: "Attendi...",
    save: "Salva la password",
    send: "Mandami il link",
  },

  verify: {
    doc: "Verifica email · Area utente",
    title: "Verifica email",
    loading: "Verifica in corso...",
    ok: "Email verificata. Da ora vedi nel portale anche gli inviti mandati a questo indirizzo.",
    already:
      "L'email dell'account con cui sei collegato è già verificata. " +
      "Se il link è arrivato a un altro indirizzo, esci e accedi con quell'account.",
    badCode:
      "Il codice non è corretto, è scaduto (vale 48 ore) o è di un altro account. " +
      "Accedi con l'account che ha ricevuto l'email, oppure chiedi una nuova email dal portale.",
    noCode: "Nel link manca il codice di verifica.",
    unreachable: "Server non raggiungibile. Riprova tra poco.",
    failed: (status: number) => `Errore ${status}`,
    invites: "Vai ai tuoi inviti",
  },
};

const en: typeof it = {
  pages: { privacy: "Privacy and data", help: "Help", roadmap: "Roadmap", demo: "Try a game", notFound: "Page not found" },
  backHome: "Back to the home page",

  demo: {
    intro:
      "Pick a game and play it the way a candidate would: two practice rooms, with puzzles that are not used in " +
      "real selections. Your practice run doesn't count towards any selection.",
    language: "The game itself is only in Italian for now.",
    games: {
      sviluppatore: {
        title: "Developer",
        place: "A 1990s office",
        text: "Code to fix, logs to read and technical calls to make. Before you start you pick a programming language.",
        rooms: ["Intern", "Junior Developer"],
      },
      elettricista: {
        title: "Electrician",
        place: "A building site with the lights off",
        text: "Wiring, tester readings and safety. Solve a room's puzzles and its lights come back on.",
        rooms: ["Apprentice", "Electrician's Mate"],
      },
    },
    shot: (game) => `Screenshot of the ${game} game`,
    rooms: (a, b, minutes) => `Two practice rooms, ${a} and ${b}: ${minutes} minutes at most.`,
    play: "Play the demo",
    playAs: (game) => ` as ${game.toLowerCase()}`,
    preparing: "Setting up…",
    preparingGame: "Setting up your game…",
    unreachable: "We can't reach the server. Try again shortly.",
    failed: (status) => `The game didn't start (error ${status}). Try again shortly.`,
    limit: "No more practice games can be started for now.",
    tooMany: "Too many requests. Try again in a little while.",
  },

  roadmap: {
    intro: "What exists today and what comes next, with planned dates. The yellow mark shows the next step.",
    next: "Next up",
    phases: [
      { label: "Available now", items: ["Two games, Developer and Electrician, with five 3D rooms each", "Playable on computers and phones", "VR on Meta Quest 3, being tested"] },
      { label: "15 March 2027", items: ["Web app (MVP) development finished"] },
      { label: "30 April 2027", items: ["Official launch of the platform", "Subscription plans go live"] },
      { label: "1 September 2027", items: ["First pilot companies in our region"] },
    ],
  },

  help: {
    guide: "Quick guide for companies",
    note: "The company area is only in Italian for now. Page names are given in Italian.",
    steps: [
      { t: "Add the candidate", d: "On the Candidati (Candidates) page, enter their name and email." },
      { t: "Send the link", d: "Copy the invite link and send it to the candidate. It works for one game only." },
      { t: "The candidate plays", d: "They read what is measured, give consent and play the escape room." },
      { t: "Read the report", d: "The candidate's page shows scores for each skill and the metrics." },
    ],
    faqTitle: "Common questions",
    faq: [
      { q: "How long do the games take?", a: "Developer and Electrician each have 5 rooms that get harder as you go: 50 minutes at most in total. Each room has its own time limit, shown before you start. The pause menu doesn't stop the clock." },
      { q: "What's in the rooms?", a: "The Developer game has up to 18 puzzles, drawn at random for each candidate, in the programming language they pick out of 15. The Electrician game has practical and theory tasks." },
      { q: "What does the candidate see?", a: "Before playing, what is measured and how the data will be used. At the end, a summary without any score." },
      { q: "How is the score worked out?", a: "Only the server calculates it, skill by skill, from correct answers, mistakes and hints used. Candidates can't change it from their browser." },
      { q: "Does the score decide who gets hired?", a: "No. It helps with the decision, but a person makes it. Read the score alongside the interview." },
      { q: "Can a candidate play more than once?", a: "No. Each link allows one game." },
    ],
  },

  privacy: {
    courtesy: "This is a courtesy translation. The Italian text is the authoritative version.",
    lead: "The game measures how the candidate carries out the task. Here is what is collected, for how long and who sees it.",
    collectedTitle: "What is collected",
    collected: [
      "The candidate's name and email, kept in a table separate from the game data.",
      "Game events under a pseudonymous identifier: entering and leaving a room, interactions with objects, opening puzzles, answers submitted, changes to answers, hints requested.",
      "Position in the room, sampled every 2 seconds.",
      "Loss of window focus and pasting (only the number of characters, not the content).",
      "Device class, screen width band and average fps, to check that comparisons are fair.",
      "The programming language chosen, the number and length of pauses, and the puzzles drawn for each room.",
      "How the game is played (computer, phone or VR headset) and any change, so candidates are compared under the same conditions.",
      "Time between opening a puzzle and the first action; leaving full screen and coming back.",
      "Technical problems: low frame rate, no network, dropping out of VR.",
      "An optional final questionnaire, marks from 1 to 5: it is not part of the score and the company does not see it. The platform operator sees only averages, with at least 5 answers.",
      "Consent, with its text and version, recorded before the first event.",
    ],
    excludedTitle: "What is not collected",
    excluded: [
      "Webcam, microphone, screen, geographic location.",
      "Raw mouse movements and keys pressed.",
      "In VR: head, hand, eye and controller movements, height, the shape of the real room, discomfort.",
      "Estimates of emotions, stress, personality, health, age, gender, origin.",
      "IP addresses and device fingerprints.",
      "Questions about opinions, private life, family, health.",
    ],
    keepTitle: "Retention and who sees what",
    keepLabel: "Retention",
    keep: "180 days from the end of the session, then automatic deletion.",
    earlyLabel: "Early deletion",
    earlyBefore: "On request. From the ",
    earlyLink: "candidate's page",
    earlyAfter: ", all of their data can be deleted immediately with the delete button.",
    whoLabel: "Who sees what",
    who: "Each company sees only its own candidates: scores and metrics, not the raw events. The platform operator sees the list of all candidates (name, email, company, status, percentage score) in order to run the service and handle deletion requests.",
    decidesLabel: "Who decides",
    decides: "A person decides: the score does not automatically exclude anyone. The candidate can ask for an explanation and a review.",
    fairLabel: "Fairness",
    fair: "Time metrics must not penalise people with a slow connection or different devices.",
  },

  auth: {
    loginDoc: "Log in",
    registerDoc: "Create account · Your area",
    loginTitle: "Log in",
    registerTitle: "Create your account",
    loginSub: "Candidates and companies log in here. Your own area opens afterwards.",
    registerSub:
      "With an account you can find your invites from companies in one place and request access for your own company. " +
      "You don't need one to play: the link you received is enough.",
    otherType: "This page needs a different type of account. You can't open it with the one you're using.",
    connected: "You're already logged in.",
    goArea: "Go to your area",
    otherAccount: "Log in with another account",
    login: "Log in",
    register: "Create account",
    name: "Full name",
    email: "Email",
    password: "Password",
    hint: "At least 10 characters. We'll email you to check the address.",
    wait: "Please wait...",
    forgot: "Forgot your password?",
    tooManyLogin: "Too many attempts. Try again in a minute.",
    tooManyRegister: "Too many attempts. Try again later.",
    wrong: "Wrong email or password.",
    taken: "This email already has an account. Try logging in.",
    check: "Check the details you entered.",
    unreachable: "We can't reach the server. Try again shortly.",
    unexpected: "Something went wrong. Try again shortly.",
  },

  reset: {
    doc: "Reset your password",
    newTitle: "Choose a new password",
    askTitle: "Forgot your password",
    askSub: "Enter your account email and we'll send you a link to choose a new one.",
    changed: "Password changed. You can now log in with the new one.",
    badLink: "This link isn't valid, has expired or has already been used. Enter your email to get a new one.",
    sent: "If that address has an account, an email with the link is on its way. It lasts one hour. Check your spam folder too.",
    noMail: "This site can't send email yet. To change your password, contact whoever runs it.",
    tooMany: "Too many attempts. Try again in an hour.",
    unreachable: "We can't reach the server. Try again shortly.",
    failed: "That didn't work. Check what you entered and try again.",
    goLogin: "Go to log in",
    backLogin: "Back to log in",
    newPassword: "New password (at least 10 characters)",
    email: "Email",
    wait: "Please wait...",
    save: "Save password",
    send: "Send me the link",
  },

  verify: {
    doc: "Verify email · Your area",
    title: "Verify your email",
    loading: "Checking...",
    ok: "Email verified. Invites sent to this address now show up in your area too.",
    already:
      "The email on the account you're logged in with is already verified. " +
      "If the link was sent to a different address, log out and log in with that account.",
    badCode:
      "The code is wrong, has expired (it lasts 48 hours) or belongs to another account. " +
      "Log in with the account that received the email, or ask for a new email from your area.",
    noCode: "The verification code is missing from the link.",
    unreachable: "We can't reach the server. Try again shortly.",
    failed: (status) => `Verification failed (error ${status}). Try again shortly.`,
    invites: "Go to your invites",
  },
};

export const TEXTS: Record<Lang, typeof it> = { it, en };
