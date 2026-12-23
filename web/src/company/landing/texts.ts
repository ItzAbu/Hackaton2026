// Testi della home, del menu e del piè di pagina, in italiano e in inglese (la lingua si sceglie in ../../lang.ts).
// Fatti usati qui: 2 giochi pronti, 5 stanze, 50 minuti al massimo, demo di 14 minuti, dati cancellati dopo 180 giorni,
// ogni errore toglie il 10% dei punti di un enigma e ogni aiuto il 20% (server/src/scoring/score.ts).
import type { Lang } from "../../lang";

const it = {
  title: "SkillEscape: escape room 3D per valutare i candidati",
  skip: "Vai al contenuto",
  otherLang: "English",
  nav: { main: "Principale", how: "Come funziona", prices: "Prezzi", demo: "Prova un gioco", guide: "Guida", login: "Accedi", user: "Area utente", company: "Area aziende", open: "Apri il menu", close: "Chiudi il menu" },
  footer: { label: "Altre pagine", help: "Aiuto", privacy: "Privacy", roadmap: "Roadmap", register: "Registrati", langNote: "" },

  hero: {
    h1: "Il tuo prossimo sviluppatore è chiuso in questa stanza",
    text: "Per uscire deve risolvere problemi del suo mestiere. Tu leggi com'è andata prima del colloquio.",
    langNote: "",
    cta: "Prova un gioco",
    shot: "Una stanza del gioco Sviluppatore: un ufficio di notte, con una porta chiusa in fondo.",
  },

  puzzle: {
    h2: "Riaccendi la luce",
    text: "L'altro gioco pronto è un cantiere, per elettricisti: ogni stanza parte al buio. Segui i fili e alza l'interruttore del faretto.",
    shot: "Una stanza del gioco Elettricista",
    devices: ["radio", "trapano", "faretto", "ventola"],
    wire: (name: string, columns: number[]) => `Filo ${name}: parte dalla colonna ${columns[0]}, passa per le colonne ${columns.slice(1, -1).join(", ")} e arriva alla colonna ${columns.at(-1)}.`,
    device: (name: string, column: number) => `Colonna ${column}: ${name}.`,
    switches: "Interruttori",
    switch: (name: string) => `Interruttore ${name}`,
    start: "Quattro interruttori, uno solo accende il faretto.",
    wrong: (device: string) => `Hai acceso: ${device}. Il faretto è ancora spento.`,
    solved: (errors: number) => `Luce${errors === 0 ? " al primo tentativo" : errors === 1 ? ", dopo un errore" : `, dopo ${errors} errori`}. In una partita ogni errore toglie il 10% dei punti dell'enigma.`,
    note: "Enigma scritto per questa pagina: nelle partite non c'è, e la risposta la controlla il tuo browser. Quelle del gioco restano sul server.",
  },

  match: {
    h2: "Quarantacinque minuti da sviluppatore",
    text: "Una partita di esempio, stanza per stanza. Ogni immagine è larga quanto il tempo massimo della stanza.",
    textTall: "Una partita di esempio, stanza per stanza. Ogni immagine è alta quanto il tempo massimo della stanza.",
    shot: (n: number) => `Schermata della stanza ${n}`,
    time: (used: string, limit: number) => `${used} su ${limit} minuti`,
    rooms: [
      ["Stagista", "Un errore, poi la porta si apre."],
      ["Junior Developer", "Si blocca e chiede un aiuto. Costa il 20% dei punti di quell'enigma."],
      ["Mid Developer", "Due enigmi risolti su quattro, poi il tempo della stanza finisce. La porta si apre lo stesso e la partita continua."],
      ["Senior Developer", "Quattro enigmi su quattro, con due aiuti. Avanza più di un minuto."],
      ["Tech Lead", "Ne risolve due. Allo scadere la partita si chiude, e chi l'ha invitato trova il report nella sua area."],
    ] as [title: string, text: string][],
  },

  report: {
    h2: "La stessa partita, come la legge l'azienda",
    text: "È la pagina del candidato nell'area aziende, con dati inventati.",
    tag: "Esempio",
  },

  guide: {
    h2: "Chiedi quello che qui non c'è",
    label: "La tua domanda",
    placeholder: "Scrivi qui la domanda",
    send: "Chiedi alla guida",
    note: "Risponde un modello di intelligenza artificiale e la domanda va al suo fornitore: non scrivere dati personali.",
    samples: ["Posso scrivere una stanza mia?", "Cosa vede il candidato quando finisce?", "Quale gioco uso per un manutentore elettrico?"],
  },

  prices: {
    h2: "Prezzi",
    text: "Abbonamento annuale per le aziende, dal 30 aprile 2027. Chi gioca non paga.",
    caption: "Piani e prezzi",
    year: "Prezzo all'anno",
    candidates: "Candidati al mese",
    games: "Giochi",
    upTo: (n: number) => `fino a ${n}`,
    unlimited: "senza limite",
    report: "Il report è lo stesso in tutti i piani. Un gioco può essere uno dei due pronti oppure una sequenza di stanze scelta da te, anche scritte dalla tua azienda.",
    next: "Crei un account e chiedi l'accesso per la tua azienda: la richiesta la approviamo noi. Da lì inserisci nome ed email di un candidato e ottieni il link da mandargli.",
    cta: "Crea l'account azienda",
  },

  data: {
    h2: "Dopo 180 giorni la partita si cancella",
    start: "la partita",
    end: "giorno 180",
    text: "Fino ad allora si conservano risposte, tempi, errori, aiuti e alcuni fatti sullo svolgimento, come le uscite dalla finestra. Il candidato legge l'elenco prima di giocare e senza il suo consenso non si parte. Webcam e microfono non si usano.",
    who: "Il punteggio non scarta nessuno in automatico: sceglie chi assume, e il candidato può chiedere spiegazioni.",
    link: "L'elenco completo dei dati",
  },

  end: {
    h2: "La prima stanza è aperta",
    text: "Due stanze di prova, 14 minuti al massimo, senza account.",
    cta: "Prova un gioco",
    shot: "Una stanza del gioco Elettricista con la luce accesa",
  },
};

export type HomeTexts = typeof it;

const en: HomeTexts = {
  title: "SkillEscape: 3D escape rooms for assessing candidates",
  skip: "Skip to content",
  otherLang: "Italiano",
  nav: { main: "Main", how: "How it works", prices: "Pricing", demo: "Try a game", guide: "Guide", login: "Log in", user: "My account", company: "Company area", open: "Open the menu", close: "Close the menu" },
  footer: { label: "More pages", help: "Help", privacy: "Privacy", roadmap: "Roadmap", register: "Sign up", langNote: "The games and the pages behind the login are in Italian for now." },

  hero: {
    h1: "Your next developer is locked in this room",
    text: "To get out they have to solve problems from their own trade. You read how it went before the interview.",
    langNote: "The games are in Italian for now.",
    cta: "Try a game",
    shot: "A room from the Developer game: an office at night with a closed door at the far end.",
  },

  puzzle: {
    h2: "Turn the light back on",
    text: "The other game available today is a building site, for electricians: every room starts in the dark. Follow the wires and flip the switch for the floodlight.",
    shot: "A room from the Electrician game",
    devices: ["radio", "drill", "floodlight", "fan"],
    wire: (name, columns) => `Wire ${name}: starts at column ${columns[0]}, goes through columns ${columns.slice(1, -1).join(", ")} and ends at column ${columns.at(-1)}.`,
    device: (name, column) => `Column ${column}: ${name}.`,
    switches: "Switches",
    switch: (name) => `Switch ${name}`,
    start: "Four switches, only one powers the floodlight.",
    wrong: (device) => `You turned on: ${device}. The floodlight is still off.`,
    solved: (errors) => `Light${errors === 0 ? " at the first try" : errors === 1 ? ", after one mistake" : `, after ${errors} mistakes`}. In a real game each mistake takes 10% off the points for that puzzle.`,
    note: "This puzzle was written for this page: it is not in any game, and your browser checks the answer. Answers to the real ones stay on the server.",
  },

  match: {
    h2: "Forty-five minutes as a developer",
    text: "A sample game, room by room. Each picture is as wide as the time limit of that room.",
    textTall: "A sample game, room by room. Each picture is as tall as the time limit of that room.",
    shot: (n) => `Screenshot of room ${n}`,
    time: (used, limit) => `${used} of ${limit} minutes`,
    rooms: [
      ["Intern", "One mistake, then the door opens."],
      ["Junior Developer", "Gets stuck and asks for a hint. It costs 20% of the points for that puzzle."],
      ["Mid Developer", "Two puzzles solved out of four, then the room runs out of time. The door opens anyway and the game goes on."],
      ["Senior Developer", "Four puzzles out of four, with two hints. More than a minute to spare."],
      ["Tech Lead", "Solves two. When time is up the game closes, and whoever sent the invitation finds the report in their area."],
    ],
  },

  report: {
    h2: "The same game, as the company reads it",
    text: "This is the candidate page in the company area, with made-up data. That area is in Italian for now.",
    tag: "Sample",
  },

  guide: {
    h2: "Ask what this page leaves out",
    label: "Your question",
    placeholder: "Write your question here",
    send: "Ask the guide",
    note: "An AI model answers and your question goes to its provider: do not write personal data.",
    samples: ["Can I write my own room?", "What does the candidate see at the end?", "Which game should I use for a maintenance electrician?"],
  },

  prices: {
    h2: "Pricing",
    text: "A yearly subscription for companies, from 30 April 2027. Candidates play for free.",
    caption: "Plans and prices",
    year: "Price per year",
    candidates: "Candidates per month",
    games: "Games",
    upTo: (n) => `up to ${n}`,
    unlimited: "no limit",
    report: "The report is the same in every plan. A game can be one of the two ready-made ones or a sequence of rooms you choose, including rooms your company writes.",
    next: "You create an account and request access for your company: we approve the request. From there you enter a candidate's name and email and get the link to send them.",
    cta: "Create a company account",
  },

  data: {
    h2: "After 180 days the game is deleted",
    start: "the game",
    end: "day 180",
    text: "Until then we keep answers, times, mistakes, hints and a few facts about how it went, such as leaving the window. The candidate reads the list before playing, and without their consent nothing starts. Webcam and microphone are not used.",
    who: "The score never rejects anyone automatically: the person hiring chooses, and the candidate can ask for an explanation.",
    link: "The full list of data",
  },

  end: {
    h2: "The first room is open",
    text: "Two trial rooms, 14 minutes at most, no account needed.",
    cta: "Try a game",
    shot: "A room from the Electrician game with the light on",
  },
};

export const HOME_TEXTS: Record<Lang, HomeTexts> = { it, en };
