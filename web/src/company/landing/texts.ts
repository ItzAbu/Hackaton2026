// Testi della home, del menu e del piè di pagina, in italiano e in inglese (la lingua si sceglie in ../../lang.ts).
// Le domande frequenti sono in faq.ts.
// Fatti usati qui: 2 giochi pronti, 5 stanze, 50 minuti al massimo, demo di 15 minuti al massimo, invito valido 7 giorni e una partita,
// ogni errore toglie il 10% dei punti di un enigma (di più nelle domande a scelta) e il tempo non conta (server/src/scoring/score.ts).
import type { Lang } from "../../lang";

const it = {
  title: "SkillEscape: escape room 3D per valutare i candidati",
  skip: "Vai al contenuto",
  otherLang: "English",
  nav: { main: "Principale", how: "Come funziona", games: "Giochi", prices: "Prezzi", guide: "Guida", invite: "Ho un invito", login: "Accedi", user: "Area utente", company: "Area aziende", start: "Inizia", open: "Apri il menu", close: "Chiudi il menu" },
  footer: { label: "Altre pagine", learn: "Impara giocando", help: "Aiuto", privacy: "Privacy", cookie: "Cookie", terms: "Termini", roadmap: "Roadmap", register: "Registrati", langNote: "" },
  cta: { demo: "Prova un gioco", company: "Crea l'account azienda" },

  hero: {
    h1: "Valuta i candidati con un'escape room 3D sul loro mestiere",
    text: "Il candidato gioca nel browser: per uscire risolve problemi del suo mestiere. Tu leggi com'è andata prima del colloquio.",
    langNote: "",
    ad: "Incolla un annuncio di lavoro",
    send: "Prepara la prova",
    note: "La guida propone le stanze adatte. Il testo lo rileggi e lo invii tu.",
  },

  how: {
    h2: "Come funziona",
    steps: [
      ["Scegli il gioco", "Sviluppatore o elettricista. Oppure ne componi uno con le stanze che vuoi, anche scritte da te."],
      ["Mandi il link al candidato", "Inserisci nome ed email e ottieni il link. Vale 7 giorni e una sola partita. Chi gioca non deve creare un account."],
      ["Leggi il report", "Quali enigmi ha risolto, con quanti errori e quanti aiuti. In fondo trovi le domande per il colloquio."],
    ] as [title: string, text: string][],
    note: "Per invitare serve l'account azienda: controlliamo ogni richiesta prima di attivarlo.",
  },

  report: {
    h2: "Il report di una partita",
    text: "È la pagina che trovi nell'area aziende. Candidato e risultati sono inventati.",
    tag: "Esempio",
    score: "Il punteggio è un supporto: decide una persona. Contano enigmi risolti, errori e aiuti. Finire prima non dà punti.",
  },

  games: {
    h2: "Due giochi pronti",
    text: "Cinque stanze ciascuno, sempre più difficili. 50 minuti al massimo.",
    list: [
      ["Sviluppatore", "In un ufficio degli anni '90. Codice da correggere, log da leggere, scelte tecniche. Il linguaggio lo sceglie il candidato.", "Da Stagista a Tech Lead"],
      ["Elettricista", "In un cantiere al buio. Cablaggi, misure col tester, sicurezza. Risolti gli enigmi, la luce torna.", "Da Apprendista a Responsabile tecnico"],
    ] as [title: string, text: string, levels: string][],
    shot: (game: string) => `Una stanza del gioco ${game}`,
    own: "Assumi per un altro mestiere? La tua azienda può scrivere stanze sue.",
  },

  puzzle: {
    h3: "Prova: riaccendi la luce",
    text: "Segui i fili e alza l'interruttore del faretto.",
    shot: "Una stanza del gioco Elettricista",
    devices: ["radio", "trapano", "faretto", "ventola"],
    wire: (name: string, columns: number[]) => `Filo ${name}: parte dalla colonna ${columns[0]}, passa per le colonne ${columns.slice(1, -1).join(", ")} e arriva alla colonna ${columns.at(-1)}.`,
    device: (name: string, column: number) => `Colonna ${column}: ${name}.`,
    switches: "Interruttori",
    switch: (name: string) => `Interruttore ${name}`,
    start: "Quattro interruttori, uno solo accende il faretto.",
    wrong: (device: string) => `Hai acceso: ${device}. Il faretto è ancora spento.`,
    solved: (errors: number) => `Luce accesa ${errors === 0 ? "al primo tentativo" : errors === 1 ? "dopo un errore" : `dopo ${errors} errori`}. In una partita, in una scelta tra quattro come questa, ogni errore toglie un terzo dei punti.`,
    demo: "Gioca due stanze da elettricista",
    note: "Questo enigma non c'è in nessuna partita.",
  },

  prices: {
    h2: "Prezzi",
    text: "Oggi non si paga: l'account azienda è gratuito, con i limiti di Starter. Dal 30 aprile 2027 serve un abbonamento annuale. Chi gioca non paga mai.",
    caption: "Piani e prezzi",
    year: "All'anno, dal 30 aprile 2027",
    candidates: "Candidati al mese",
    games: "Giochi composti da te",
    rooms: "Stanze scritte da te",
    ai: "Stanze create al mese con la nostra IA, a richiesta",
    upTo: (n: number) => `fino a ${n}`,
    unlimited: "senza limite",
    report: "Il report è lo stesso in tutti i piani.",
  },

  faq: {
    h2: "Domande frequenti",
    label: "Non trovi la risposta? Chiedi alla guida",
    placeholder: "Scrivi qui la domanda",
    send: "Apri la guida con questa domanda",
    note: "Risponde un modello di intelligenza artificiale e la domanda va al suo fornitore: non scrivere dati personali.",
  },

  end: { h2: "Gioca le due stanze di prova: 15\u00a0minuti al massimo, senza account." },
};

export type HomeTexts = typeof it;

const en: HomeTexts = {
  title: "SkillEscape: 3D escape rooms for assessing candidates",
  skip: "Skip to content",
  otherLang: "Italiano",
  nav: { main: "Main", how: "How it works", games: "Games", prices: "Pricing", guide: "Guide", invite: "I have an invite", login: "Log in", user: "My account", company: "Company area", start: "Get started", open: "Open the menu", close: "Close the menu" },
  footer: { label: "More pages", learn: "Learn by playing", help: "Help", privacy: "Privacy", cookie: "Cookies", terms: "Terms", roadmap: "Roadmap", register: "Sign up", langNote: "You can play the demos in English. Full games and the pages behind the login are in Italian for now." },
  cta: { demo: "Try a game", company: "Create a company account" },

  hero: {
    h1: "Assess candidates with a 3D escape room based on their job",
    text: "The candidate plays in the browser and solves problems from the job to get out. You read how it went before the interview.",
    langNote: "You can play the demo in English; full games are in Italian for now.",
    ad: "Paste a job ad",
    send: "Plan the assessment",
    note: "The guide suggests the rooms. You check the text and send it.",
  },

  how: {
    h2: "How it works",
    steps: [
      ["Pick the game", "Developer or electrician. Or build one from the rooms you want, including rooms you write yourself."],
      ["Send the candidate the link", "Enter a name and email and you get the link. It lasts 7 days and works for one game. Players don't need an account."],
      ["Read the report", "Which puzzles were solved, with how many mistakes and hints. At the end you find questions for the interview."],
    ],
    note: "To invite people you need a company account: we check every request before activating it.",
  },

  report: {
    h2: "The report on a game",
    text: "This is the page companies get, translated here: the company area is in Italian for now. Candidate and results are made up.",
    tag: "Sample",
    score: "The score is there to help: a person decides. Solved puzzles, mistakes and hints count. Finishing early earns no points.",
  },

  games: {
    h2: "Two games ready to play",
    text: "Five rooms each, each harder than the last. 50 minutes at most.",
    list: [
      ["Developer", "In a 1990s office. Code to fix, logs to read, technical calls to make. The candidate picks the programming language.", "From Intern to Tech Lead"],
      ["Electrician", "On a building site in the dark. Wiring, tester readings, safety. Solve the puzzles and the light comes back.", "From Apprentice to Technical Manager"],
    ],
    shot: (game) => `A room from the ${game} game`,
    own: "Hiring for another job? Your company can write its own rooms.",
  },

  puzzle: {
    h3: "Try it: turn the light back on",
    text: "Follow the wires and flip the switch for the floodlight.",
    shot: "A room from the Electrician game",
    devices: ["radio", "drill", "floodlight", "fan"],
    wire: (name, columns) => `Wire ${name}: starts at column ${columns[0]}, goes through columns ${columns.slice(1, -1).join(", ")} and ends at column ${columns.at(-1)}.`,
    device: (name, column) => `Column ${column}: ${name}.`,
    switches: "Switches",
    switch: (name) => `Switch ${name}`,
    start: "Four switches, only one powers the floodlight.",
    wrong: (device) => `You turned on: ${device}. The floodlight is still off.`,
    solved: (errors) => `Lights on, ${errors === 0 ? "first try" : errors === 1 ? "after one mistake" : `after ${errors} mistakes`}. In a real game, in a one-in-four choice like this, each mistake takes a third of the points.`,
    demo: "Play two electrician rooms",
    note: "This puzzle is not in any real game.",
  },

  prices: {
    h2: "Pricing",
    text: "You pay nothing today: company accounts are free, with the Starter limits. From 30 April 2027 you need a yearly subscription. Players never pay.",
    caption: "Plans and prices",
    year: "Per year, from 30 April 2027",
    candidates: "Candidates per month",
    games: "Games you put together",
    rooms: "Rooms you write",
    ai: "Rooms per month created with our AI, on request",
    upTo: (n) => `up to ${n}`,
    unlimited: "no limit",
    report: "The report is the same in every plan.",
  },

  faq: {
    h2: "Common questions",
    label: "Can't find the answer? Ask the guide",
    placeholder: "Write your question here",
    send: "Open the guide with this question",
    note: "An AI model answers and your question goes to its provider: do not write personal data.",
  },

  end: { h2: "Play the two trial rooms: 15\u00a0minutes at most, no account needed." },
};

export const HOME_TEXTS: Record<Lang, HomeTexts> = { it, en };
