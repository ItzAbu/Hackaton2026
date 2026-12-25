// Testi italiani e inglesi delle pagine pubbliche (tranne home e guida). La lingua si sceglie in ../lang.ts.
// Area aziende: HelpPage e PrivacyPage restano in italiano.
import type { Lang } from "../lang";

/** Riga della tabella privacy: dato, perché, chi lo vede. */
type Row = [string, string, string];

const it = {
  pages: { privacy: "Privacy e dati", help: "Aiuto", roadmap: "Roadmap", demo: "Prova un gioco", cookie: "Cookie", terms: "Termini di servizio", notFound: "Pagina non trovata" },
  backHome: "Torna alla home",

  demo: {
    intro:
      "Scegli un gioco e provalo come lo vedrebbe un candidato: due stanze di prova, con enigmi diversi da quelli " +
      "delle selezioni. La partita di prova non conta per nessuna selezione, e i suoi dati si cancellano dopo un giorno.",
    /** Accanto al gioco scelto con /demo?gioco=, il link messo negli annunci */
    safe: "Enigmi diversi dalla prova vera, nessuno ti valuta.",
    others: "Altri giochi",
    trial: { title: "Sistemista di rete", text: "Costruisci una rete da zero: colleghi gli apparati, li configuri e provi con il ping. Gioco in prova." },
    /** Solo in inglese: i giochi completi non sono tradotti */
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
    learn: "Vuoi allenarti con calma? Ci sono lezioni a passi, senza tempo né punteggio, con ogni errore spiegato.",
    learnLink: "Impara giocando",
  },

  roadmap: {
    intro: "Cosa c'è oggi e le prossime tappe, con la data prevista. Il segno giallo indica la prossima.",
    next: "Prossima tappa",
    phases: [
      { label: "Già disponibile", items: [
        "Due giochi, Sviluppatore ed Elettricista, con cinque stanze 3D ciascuno",
        "Si gioca da computer e da telefono, anche senza 3D",
        "VR sul Meta Quest 3, in prova",
        "Demo di due stanze senza account: alla fine vedi che cosa leggerebbe l'azienda",
        "Impara giocando: due lezioni di prova, una sulla luce e una sulla rete",
        "La guida prepara un piano di stanze da un annuncio di lavoro",
        "Giochi composti dall'azienda, anche con stanze scritte da lei",
        "Tempo in più per chi lo chiede: 25% o 50%",
        "La decisione la registra una persona, con il motivo",
        "Il candidato chiede con un pulsante la revisione o la cancellazione dei dati",
        "L'azienda vede chi ha aperto i dati di un candidato",
        "Posizioni aperte e team dell'azienda con ruoli diversi",
      ] },
      { label: "15 marzo 2027", items: ["La prima versione completa del sito è pronta"] },
      { label: "30 aprile 2027", items: ["SkillEscape apre alle aziende", "Partono i piani in abbonamento"] },
      { label: "1 settembre 2027", items: ["Le prime aziende lo provano in un progetto pilota"] },
    ],
  },

  help: {
    companyTitle: "Per le aziende",
    company:
      "Crei un account e chiedi l'accesso per la tua azienda. Il gestore della piattaforma controlla la richiesta: " +
      "quando la approva, dalla tua area apri l'area aziende. In Candidati inserisci nome ed email e mandi il link " +
      "d'invito, che vale 7 giorni e una sola partita. Puoi usare un gioco pronto, oppure comporne uno in Giochi " +
      "scegliendo le stanze e il loro ordine, anche quelle che hai scritto in Le mie stanze. Se il candidato perde " +
      "il link prima di iniziare, lo copi di nuovo dal suo dettaglio. Se è scaduto, premi Rinnova: crea un link nuovo, valido altri 7 giorni.",
    candidateTitle: "Per chi gioca",
    candidate:
      "Per giocare non serve un account: apri il link che hai ricevuto, leggi cosa viene misurato, dai il consenso e " +
      "inizia. Si gioca a schermo intero: se ne esci hai 30 secondi per rientrare, poi la prova termina. Dove lo " +
      "schermo intero non c'è, come su iPhone, la stessa regola vale se esci dall'app o cambi scheda. Il menu di " +
      "pausa non ferma il tempo. Se l'invito è scaduto, chiedine uno nuovo all'azienda. Se hai perso il link ma hai " +
      "un account con l'email verificata, trovi nella tua area gli inviti mandati a quell'indirizzo.",
    note: "",
    faqTitle: "Domande frequenti",
    faq: [
      { q: "Cosa c'è nelle stanze?", a: "Nel gioco Sviluppatore fino a 18 enigmi, estratti a caso per ogni candidato, nel linguaggio che sceglie tra 15. Nel gioco Elettricista prove pratiche e teoriche." },
      { q: "Come si calcola il punteggio?", a: "Lo calcola solo il server, per competenza, in base a correttezza, errori e aiuti usati. Il candidato non può modificarlo dal browser." },
      { q: "Il candidato vede il proprio punteggio?", a: "No. Vede lo stato dei suoi inviti e può chiedere spiegazioni all'azienda." },
      { q: "Il candidato può giocare più volte?", a: "No, ogni link permette una sola partita." },
      { q: "Quali dati raccoglie il gioco?", a: "Quelli legati al compito, per esempio risposte, aiuti usati e posizione nella stanza. Niente webcam, microfono o registrazione dello schermo: l'elenco completo è in Privacy e dati." },
      { q: "Quanto costa?", a: "Per i candidati è gratis. Per le aziende ci sono tre piani annuali, Starter, Pro ed Enterprise: prezzi e differenze sono nella sezione Prezzi della home." },
    ],
  },

  privacy: {
    courtesy: "",
    lead: "Il gioco misura come il candidato svolge il compito. La tabella dice cosa si raccoglie, perché e chi lo vede.",
    collectedTitle: "Cosa si raccoglie",
    columns: ["Dato", "Perché", "Chi lo vede"] as Row,
    rows: [
      ["Nome ed email del candidato, separati dai dati di gioco", "Per invitarlo e sapere di chi è il risultato", "L'azienda che invita e il gestore"],
      ["Eventi di gioco con un identificativo pseudonimo: ingresso e uscita dalle stanze, oggetti usati, enigmi aperti, risposte e modifiche, aiuti richiesti", "Per calcolare punteggio e metriche", "L'azienda vede punteggio, metriche e una cronologia: stanze, enigmi aperti, risposte giuste o sbagliate e aiuti, con il momento. Di oggetti e modifiche vede solo quanti"],
      ["Posizione nella stanza, registrata ogni 2 secondi", "Per vedere il percorso mentre si svolge il compito", "L'azienda vede solo la quota di stanza percorsa, non le singole posizioni"],
      ["Uscite dalla finestra e dallo schermo intero, rientri, incolla (solo il numero di caratteri)", "Correttezza della prova, da chiarire col candidato", "L'azienda, tra le metriche. Uscite dalla finestra e incolla anche nella cronologia, con il momento"],
      ["Linguaggio scelto, pause, enigmi estratti, tempo prima della prima azione", "Per leggere come si è svolta la prova", "L'azienda, tra le metriche"],
      ["Computer, telefono o visore VR, larghezza dello schermo, fps medio, problemi tecnici", "Per confrontare le prove a parità di condizioni", "L'azienda, tra le metriche"],
      ["Questionario finale facoltativo, voti da 1 a 5", "Per migliorare il gioco. Non entra nel punteggio", "Solo il gestore, come medie di almeno 5 risposte"],
      ["Account: nome, email, password cifrata, data di verifica dell'email", "Per ritrovare gli inviti", "Tu, nella tua area. Il gestore se chiedi l'accesso per un'azienda"],
      ["Email che il sito non riesce a spedire: indirizzo, oggetto e testo con il link, cifrato. Al massimo 7 giorni", "Per farle mandare a mano dal gestore", "Il gestore"],
      ["Richiesta azienda: nome, partita IVA, sito, ruolo di chi chiede, messaggio, esito", "Per valutare e attivare l'azienda", "Tu e il gestore"],
      ["Recensione facoltativa: voto e commento", "Per migliorare il servizio", "Il gestore"],
      ["Domande alla guida e risposte: non si salvano sul server", "Per rispondere", "Il fornitore del modello, scelto da SkillEscape o da te"],
      ["Chiave del tuo modello, se la usi con la guida o con «Crea con l'IA»", "Per usare il tuo modello", "Resta nel tuo browser. Il server la inoltra al fornitore senza salvarla"],
      ["Avanzamento nelle lezioni di «Impara giocando»: passo raggiunto e data del ripasso", "Per riprendere la lezione", "Solo tu: resta nel tuo browser, non arriva al server né alle aziende"],
      ["«Crea con l'IA»: il testo scritto dall'azienda, le bozze e le attività da riscrivere. Nessun dato dei candidati. Non si salvano sul server, se non le stanze che l'azienda salva", "Per preparare bozze di stanze", "Con la nostra IA: Microsoft Azure OpenAI. Con la chiave dell'azienda: il fornitore che ha scelto"],
    ] as Row[],
    consent: "Il consenso, con testo e versione, si registra prima del primo evento di gioco.",
    excludedTitle: "Cosa non si raccoglie",
    excluded:
      "Niente webcam, microfono o registrazione dello schermo. Non si registrano la posizione geografica, i tasti " +
      "premuti o i movimenti grezzi del mouse. Gli indirizzi IP e le impronte del dispositivo non vengono salvati. " +
      "In VR restano fuori i movimenti del corpo e dei controller, l'altezza, la forma della stanza reale e il " +
      "malessere. Il gioco non stima emozioni, personalità, salute, età, genere o origine e non fa domande sulla vita privata.",
    keepTitle: "Conservazione e chi vede cosa",
    keepLabel: "Conservazione",
    keep: "I dati di gioco restano 180 giorni dalla fine della partita, poi si cancellano in automatico. L'account resta finché non lo cancelli. La richiesta azienda resta quanto l'account, 180 giorni se rifiutata. Nelle copie di sicurezza un dato cancellato può restare altri 7 giorni.",
    earlyLabel: "Cancellazione anticipata",
    earlyBefore: "Si può chiedere la cancellazione prima della scadenza, in qualsiasi momento. L'azienda la fa dal ",
    earlyLink: "dettaglio del candidato",
    earlyAfter: ": lì si può cancellare subito ogni suo dato, con il pulsante di cancellazione.",
    whoLabel: "Chi vede cosa",
    who: "Ogni azienda vede solo i propri candidati: punteggi, metriche e la cronologia della partita. Non vede il testo delle risposte né le singole posizioni. Il gestore della piattaforma vede l'elenco di tutti i candidati (nome, email, azienda, stato, punteggio in percentuale) per gestire il servizio e le richieste di cancellazione.",
    decidesLabel: "Chi decide",
    decides: "Decide una persona: il punteggio non esclude nessuno in automatico. Il candidato può chiedere spiegazioni e revisione.",
    fairLabel: "Equità",
    fair: "I tempi non entrano nel punteggio.",
    rightsTitle: "Destinatari e diritti",
    sourceLabel: "Da dove arrivano nome ed email",
    source: "Li inserisce l'azienda che invita il candidato.",
    recipientsLabel: "Chi altro riceve i dati",
    recipients: "Il fornitore che ospita il sito e il database. Il fornitore che spedisce le email, per indirizzo e testo del messaggio. Il fornitore del modello, solo per la guida e «Crea con l'IA»: per la nostra IA è Microsoft Azure OpenAI.",
    refusalLabel: "Se non accetti",
    refusal: "La prova non parte e per quell'invito non c'è un punteggio. L'azienda vede che non è iniziata. Cosa comporta per la selezione lo decide l'azienda.",
    rightsLabel: "I tuoi diritti",
    rights: "Puoi chiedere di vedere i tuoi dati, correggerli, cancellarli, limitarne l'uso, opporti e riceverne una copia da portare altrove, nei casi previsti dalla legge. Rivolgiti all'azienda che ti ha invitato. Puoi anche fare reclamo al Garante per la protezione dei dati personali.",
  },

  auth: {
    loginDoc: "Accedi",
    registerDoc: "Crea account · Area utente",
    loginTitle: "Accedi",
    registerTitle: "Crea il tuo account",
    loginSub: "Candidati e aziende accedono da qui. Dopo l'accesso si apre la tua area.",
    companySub: "Prima crei il tuo account, poi chiedi l'accesso per l'azienda.",
    inviteSub:
      "Apri il link che ti ha mandato l'azienda: la prova parte da lì e non serve un account. " +
      "Se vuoi tenere gli inviti in un posto solo, accedi o crea un account e incolla il link nella tua area.",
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
    companyClosed: "Questa azienda è stata chiusa. Può riaprirla solo il gestore della piattaforma.",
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
    noMail: "Se l'indirizzo è registrato, la richiesta è arrivata a chi gestisce il sito: ti manderà a mano un'email con il link, che vale 48 ore dalla richiesta.",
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
  pages: { privacy: "Privacy and data", help: "Help", roadmap: "Roadmap", demo: "Try a game", cookie: "Cookies", terms: "Terms of service", notFound: "Page not found" },
  backHome: "Back to the home page",

  demo: {
    intro:
      "Pick a game and play it the way a candidate would: two practice rooms, with puzzles that are not used in " +
      "real selections. Your practice run doesn't count towards any selection, and its data is deleted after a day.",
    safe: "The puzzles are different from the real test, and nobody assesses you.",
    others: "Other games",
    trial: { title: "Network technician", text: "Build a network from scratch: connect the devices, configure them and test with ping. This game is still on trial." },
    language: "You play the demo in English. Full games are in Italian for now.",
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
    learn: "Want to practise at your own pace? There are step-by-step lessons, with no timer or score and every mistake explained.",
    learnLink: "Learn by playing",
  },

  roadmap: {
    intro: "What exists today and what comes next, with planned dates. The yellow mark shows the next step.",
    next: "Next up",
    phases: [
      { label: "Available now", items: [
        "Two games, Developer and Electrician, with five 3D rooms each",
        "Playable on computers and phones, also without 3D",
        "VR on Meta Quest 3, being tested",
        "A two-room demo with no account: at the end you see what a company would read",
        "Learn by playing: two trial lessons, one on wiring a light and one on networks",
        "The guide turns a job ad into a plan of rooms",
        "Games put together by the company, including rooms it writes itself",
        "Extra time for those who ask for it: 25% or 50%",
        "A person records the decision, with the reason",
        "Candidates ask for a review or for their data to be deleted with a button",
        "The company sees who has opened a candidate's data",
        "Open positions and a company team with different roles",
      ] },
      { label: "15 March 2027", items: ["The first complete version of the site is ready"] },
      { label: "30 April 2027", items: ["SkillEscape opens to companies", "Subscription plans start"] },
      { label: "1 September 2027", items: ["The first companies try it in a pilot project"] },
    ],
  },

  help: {
    companyTitle: "For companies",
    company:
      "Create an account and request access for your company. The platform operator checks the request. Once it is " +
      "approved, you open the company area from your own area. On the Candidati (Candidates) page, enter a name and " +
      "email and send the invite link, which lasts 7 days and works for one game. You can use a ready-made game, or " +
      "build one in Giochi (Games) by choosing the rooms and their order, including rooms you wrote in Le mie stanze " +
      "(My rooms). If a candidate loses the link before starting, copy it again from their page. If it has expired, " +
      "press Rinnova (Renew) to create a new link, valid for 7 more days.",
    candidateTitle: "For candidates",
    candidate:
      "You don't need an account to play: open the link you received, read what is measured, give consent and start. " +
      "The game runs in full screen. If you leave it you have 30 seconds to come back, or the test ends. Where full " +
      "screen isn't available, as on iPhone, the same rule applies if you leave the app or switch tabs. The pause " +
      "menu doesn't stop the clock. If your invite has expired, ask the company for a new one. If you lost the link " +
      "but have an account with a verified email, the invites sent to that address are in your area.",
    note: "The company area is only in Italian for now. Page names are given in Italian.",
    faqTitle: "Common questions",
    faq: [
      { q: "What's in the rooms?", a: "The Developer game has up to 18 puzzles, drawn at random for each candidate, in the programming language they pick out of 15. The Electrician game has practical and theory tasks." },
      { q: "How is the score worked out?", a: "Only the server calculates it, skill by skill, from correct answers, mistakes and hints used. Candidates can't change it from their browser." },
      { q: "Can candidates see their score?", a: "No. They see the status of their invites and can ask the company for an explanation." },
      { q: "Can a candidate play more than once?", a: "No. Each link allows one game." },
      { q: "What data does the game collect?", a: "Data about the task, such as answers, hints used and position in the room. No webcam, microphone or screen recording: the full list is under Privacy and data." },
      { q: "What does it cost?", a: "It's free for candidates. Companies choose one of three yearly plans, Starter, Pro and Enterprise: prices and differences are in the Pricing section of the home page." },
    ],
  },

  privacy: {
    courtesy: "This is a courtesy translation. The Italian text is the authoritative version.",
    lead: "The game measures how the candidate carries out the task. The table shows what is collected, why and who sees it.",
    collectedTitle: "What is collected",
    columns: ["Data", "Why", "Who sees it"] as Row,
    rows: [
      ["The candidate's name and email, kept apart from the game data", "To invite them and know whose result it is", "The inviting company and the platform operator"],
      ["Game events under a pseudonymous identifier: entering and leaving rooms, objects used, puzzles opened, answers and changes, hints requested", "To work out the score and metrics", "The company sees the score, the metrics and a timeline: rooms, puzzles opened, right or wrong answers and hints, with their time. For objects and changes it only sees how many"],
      ["Position in the room, recorded every 2 seconds", "To see the path taken while doing the task", "The company sees only the share of the room covered, not single positions"],
      ["Leaving the window or full screen, coming back, pasting (only the number of characters)", "Fairness of the test, to be discussed with the candidate", "The company, as metrics. Leaving the window and pasting also in the timeline, with their time"],
      ["Chosen language, pauses, puzzles drawn, time before the first action", "To understand how the test went", "The company, as metrics"],
      ["Computer, phone or VR headset, screen width, average frame rate, technical problems", "To compare tests under the same conditions", "The company, as metrics"],
      ["Optional final questionnaire, marks from 1 to 5", "To improve the game. Not part of the score", "Only the operator, as averages of at least 5 answers"],
      ["Account: name, email, hashed password, email verification date", "To keep your invites together", "You, in your area. The operator if you request company access"],
      ["Emails the site can't send: address, subject and text with its link, encrypted. Kept for 7 days at most", "So the operator can send them by hand", "The operator"],
      ["Company request: name, VAT number, website, your role, message, outcome", "To assess and activate the company", "You and the operator"],
      ["Optional review: rating and comment", "To improve the service", "The operator"],
      ["Questions to the guide and its answers: not saved on the server", "To answer you", "The model provider, chosen by SkillEscape or by you"],
      ["Your model key, if you use one with the guide or with 'Crea con l'IA' (create with AI)", "To use your own model", "Stays in your browser. The server passes it to the provider without saving it"],
      ["Progress in the 'Learn by playing' lessons: step reached and review date", "To resume the lesson", "Only you: it stays in your browser and never reaches the server or any company"],
      ["'Crea con l'IA': the text written by the company, the drafts and the activities to rewrite. No candidate data. Not saved on the server, except the rooms the company saves", "To prepare room drafts", "With our AI: Microsoft Azure OpenAI. With the company's own key: the provider it chose"],
    ] as Row[],
    consent: "Consent, with its text and version, is recorded before the first game event.",
    excludedTitle: "What is not collected",
    excluded:
      "No webcam, microphone or screen recording. Geographic location, keys pressed and raw mouse movements are not " +
      "recorded. IP addresses and device fingerprints are not saved. In VR, body and controller movements, height, the " +
      "shape of your real room and discomfort are left out. The game does not estimate emotions, personality, health, " +
      "age, gender or origin, and asks nothing about your private life.",
    keepTitle: "Retention and who sees what",
    keepLabel: "Retention",
    keep: "Game data is kept for 180 days after the end of the game, then deleted automatically. An account lasts until you delete it. A company request lasts as long as the account, or 180 days if rejected. Deleted data can stay in backups for up to 7 more days.",
    earlyLabel: "Early deletion",
    earlyBefore: "You can ask for deletion before that date, at any time. The company does it from the ",
    earlyLink: "candidate's page",
    earlyAfter: ": all of their data can be deleted there immediately with the delete button.",
    whoLabel: "Who sees what",
    who: "Each company sees only its own candidates: scores, metrics and the timeline of the game. It does not see the text of the answers or single positions. The platform operator sees the list of all candidates (name, email, company, status, percentage score) in order to run the service and handle deletion requests.",
    decidesLabel: "Who decides",
    decides: "A person decides: the score does not automatically exclude anyone. The candidate can ask for an explanation and a review.",
    fairLabel: "Fairness",
    fair: "Time is not part of the score.",
    rightsTitle: "Recipients and rights",
    sourceLabel: "Where name and email come from",
    source: "The company inviting the candidate enters them.",
    recipientsLabel: "Who else receives data",
    recipients: "The provider hosting the site and the database. The provider sending the emails, for the address and the message. The model provider, only for the guide and 'Crea con l'IA' (create with AI): for our AI it is Microsoft Azure OpenAI.",
    refusalLabel: "If you don't accept",
    refusal: "The test doesn't start and there is no score for that invite. The company sees that it hasn't started. What that means for the selection is up to the company.",
    rightsLabel: "Your rights",
    rights: "You can ask to see your data, correct it, delete it, restrict its use, object and receive a copy to take elsewhere, in the cases set by law. Contact the company that invited you. You can also lodge a complaint with the Italian data protection authority (Garante per la protezione dei dati personali).",
  },

  auth: {
    loginDoc: "Log in",
    registerDoc: "Create account · Your area",
    loginTitle: "Log in",
    registerTitle: "Create your account",
    loginSub: "Candidates and companies log in here. Your own area opens afterwards.",
    companySub: "First create your account, then request access for your company.",
    inviteSub:
      "Open the link the company sent you: the test starts there and you don't need an account. " +
      "To keep your invites in one place, log in or create an account and paste the link in your area.",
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
    companyClosed: "This company has been closed. Only the platform operator can reopen it.",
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
    noMail: "If that address has an account, your request has reached the people who run this site. They will email you a link by hand. It lasts 48 hours from your request.",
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
