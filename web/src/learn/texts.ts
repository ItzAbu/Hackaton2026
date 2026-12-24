// Testi delle pagine "Impara giocando", in italiano e in inglese. Quelli delle lezioni stanno in lessons/.
import type { Lang } from "../lang";
import type { NetworkSystem } from "../types/api";
import type { Step } from "./progress";

const it = {
  title: "Impara giocando",
  intro: "Monti un impianto elettrico o una rete, pezzo per pezzo, sullo schema o in una stanza 3D. Se qualcosa non va ti diciamo che cosa succede, perché e dove guardare, e riprovi quanto vuoi.",
  free: "Nessun account, nessun punteggio e nessun tempo.",
  trial: "Versione di prova: i contenuti non sono ancora stati riletti da un elettricista e da un sistemista.",
  safety: "È un allenamento: non è formazione obbligatoria sulla sicurezza e non dà attestati o abilitazioni. Il lavoro vero su un impianto elettrico lo fa solo chi è abilitato.",
  goal: "Che cosa impari",
  minutes: (n: number) => `Circa ${n} minuti`,
  start: "Comincia",
  resume: "Riprendi",
  again: "Riguarda la lezione",
  doReview: "Fai il ripasso",
  reached: (step: string) => `Sei arrivato a: ${step}.`,
  notStarted: "Non ancora iniziata.",
  reviewDue: "C'è un ripasso da fare: un esercizio solo, pochi minuti.",
  reviewOn: (day: string) => `Lezione finita. Ripasso dal ${day}: torna qui, non mandiamo avvisi.`,
  allDone: "Lezione e ripassi finiti.",
  lessonFailed: "Questa lezione non si è caricata. Ricarica la pagina o torna più tardi: i tuoi progressi restano.",
  lessonMissing: "Questa lezione non c'è.",
  back: "Tutte le lezioni",
  progress: "I tuoi progressi",
  stored: "Restano solo in questo browser: non li inviamo e nessuna azienda li vede.",
  unsaved: "Questo browser non permette di salvare: i progressi valgono finché tieni aperta la pagina.",
  clear: "Cancella i miei progressi",
  clearAsk: "Vuoi cancellare i progressi di tutte le lezioni? Non si possono recuperare.",
  cleared: "Progressi cancellati.",

  steps: "Passi della lezione",
  step: { entry: "Domande", example: "Esempio", half: "Esercizio a metà", full: "Esercizio intero", variant: "Variante", recap: "Riepilogo" } satisfies Record<Step, string>,
  review: "Ripasso",
  current: (n: number, all: number) => `Passo ${n} di ${all}`,
  next: (step: string) => `Avanti: ${step.toLowerCase()}`,

  entryIntro: "Rispondi a quello che sai: serve solo a capire da dove partire. Se le sai tutte puoi saltare l'esempio.",
  entryCheck: "Vedi le risposte",
  entryMissing: "Scegli una risposta per ogni domanda.",
  right: "Giusto.",
  wrong: (answer: string) => `No, la risposta è: ${answer}.`,
  entryAll: "Le sai tutte: puoi passare subito all'esercizio.",
  entrySome: "Nell'esempio ritrovi quello che ti manca.",
  skip: "Salta l'esempio",

  exampleOf: (n: number, all: number) => `${n} di ${all}`,
  why: "Perché",
  prev: "Indietro",
  forward: "Avanti",

  check: "Controlla",
  works: "Funziona.",
  worksReview: "Funziona: ripasso fatto.",
  others: (n: number) => (n === 1 ? "Mostra anche l'altro" : `Mostra anche gli altri ${n}`),
  look: "Che cosa controllare",
  changed: "Hai cambiato qualcosa: quando vuoi, premi di nuovo Controlla.",
  hint: "Dammi un indizio",
  hintMore: "Un altro indizio",
  hintN: (n: number) => `Indizio ${n}:`,
  noHints: "Qui non ci sono indizi. Se qualcosa non va te lo spieghiamo lo stesso.",
  solution: "Mostra la soluzione",
  hideSolution: "Nascondi la soluzione",
  solutionTitle: "Una soluzione",
  solutionText: "Guardala, poi rifai il lavoro tu: può esserci più di un modo giusto.",

  enter: "Entra nella stanza 3D",
  enterNote: "È lo stesso lavoro: puoi passare dalla stanza allo schema quando vuoi, senza perdere nulla.",
  noWebgl: "Questo browser non riesce a mostrare la stanza 3D. Lavora sullo schema: l'esercizio è lo stesso.",
  roomFailed: "La stanza 3D non si è caricata. Continua sullo schema: il tuo lavoro è rimasto.",
  roomLoading: "Apro la stanza…",
  exit: "Torna alla pagina",
  board: "Schema",
  backToRoom: "Torna nella stanza",
  leaveRoom: "Per uscire usa la porta o «Torna alla pagina».",
  door: "La porta si apre quando il lavoro funziona.",
  tip: (system: NetworkSystem, touch: boolean, behind: boolean) =>
    `${behind ? "Il lavoro è dietro di te: girati. " : ""}${touch ? "Cammina col joystick, trascina per guardare, tocca per prendere e collegare." : "Clicca sulla scena, cammina con WASD, clicca per prendere e collegare. Solo tastiera: frecce ed E. Esc libera il mouse."} ` +
    (system === "lan" ? "Usa un apparato per configurarlo. Il ping è in Schema." : "Quando hai finito alza la leva del quadro."),

  recapTitle: "In breve",
  recapNext: (day: string) => `Il prossimo ripasso è dal ${day}. Torna qui: è un esercizio solo, e non mandiamo avvisi.`,
};

type Texts = typeof it;

const en: Texts = {
  title: "Learn by playing",
  intro: "You build an electrical installation or a network, piece by piece, on the diagram or in a 3D room. If something is wrong we tell you what happens, why and where to look, and you try again as often as you like.",
  free: "No account, no score and no time limit.",
  trial: "Trial version: an electrician and a network engineer have not reviewed the content yet.",
  safety: "This is practice: it is not mandatory safety training and gives no certificate or licence. Only qualified people may do real work on an electrical installation.",
  goal: "What you learn",
  minutes: (n) => `About ${n} minutes`,
  start: "Start",
  resume: "Resume",
  again: "Look at the lesson again",
  doReview: "Do the review",
  reached: (step) => `You got to: ${step}.`,
  notStarted: "Not started yet.",
  reviewDue: "A review is due: one exercise, a few minutes.",
  reviewOn: (day) => `Lesson finished. Review from ${day}: come back here, we send no reminders.`,
  allDone: "Lesson and reviews finished.",
  lessonFailed: "This lesson did not load. Reload the page or come back later: your progress is kept.",
  lessonMissing: "There is no such lesson.",
  back: "All lessons",
  progress: "Your progress",
  stored: "It stays in this browser only: we don't send it and no company sees it.",
  unsaved: "This browser does not allow saving: your progress lasts as long as you keep the page open.",
  clear: "Delete my progress",
  clearAsk: "Delete your progress in every lesson? It cannot be recovered.",
  cleared: "Progress deleted.",

  steps: "Lesson steps",
  step: { entry: "Questions", example: "Example", half: "Half-done exercise", full: "Full exercise", variant: "Variant", recap: "Summary" },
  review: "Review",
  current: (n, all) => `Step ${n} of ${all}`,
  next: (step) => `Next: ${step.toLowerCase()}`,

  entryIntro: "Answer what you know: it only tells you where to start. If you know them all you can skip the example.",
  entryCheck: "See the answers",
  entryMissing: "Choose an answer for every question.",
  right: "Correct.",
  wrong: (answer) => `No, the answer is: ${answer}.`,
  entryAll: "You know them all: you can go straight to the exercise.",
  entrySome: "The example covers what you are missing.",
  skip: "Skip the example",

  exampleOf: (n, all) => `${n} of ${all}`,
  why: "Why",
  prev: "Back",
  forward: "Next",

  check: "Check",
  works: "It works.",
  worksReview: "It works: review done.",
  others: (n) => (n === 1 ? "Show the other one too" : `Show the other ${n} too`),
  look: "What to check",
  changed: "You changed something: press Check again when you are ready.",
  hint: "Give me a hint",
  hintMore: "Another hint",
  hintN: (n) => `Hint ${n}:`,
  noHints: "There are no hints here. If something is wrong we still explain it.",
  solution: "Show the solution",
  hideSolution: "Hide the solution",
  solutionTitle: "One solution",
  solutionText: "Look at it, then do the work yourself: there may be more than one right way.",

  enter: "Enter the 3D room",
  enterNote: "It is the same work: you can switch between the room and the diagram at any time without losing anything.",
  noWebgl: "This browser cannot show the 3D room. Work on the diagram: the exercise is the same.",
  roomFailed: "The 3D room did not load. Carry on with the diagram: your work is still there.",
  roomLoading: "Opening the room…",
  exit: "Back to the page",
  board: "Diagram",
  backToRoom: "Back to the room",
  leaveRoom: "To leave, use the door or “Back to the page”.",
  door: "The door opens when the work is right.",
  tip: (system, touch, behind) =>
    `${behind ? "The work is behind you: turn around. " : ""}${touch ? "Walk with the joystick, drag to look, tap to pick up and connect." : "Click the scene, walk with WASD, click to pick up and connect. Keyboard only: arrows and E. Esc frees the mouse."} ` +
    (system === "lan" ? "Use a device to configure it. Ping is in Diagram." : "When you have finished, raise the lever on the panel."),

  recapTitle: "In short",
  recapNext: (day) => `The next review is from ${day}. Come back here: it is one exercise, and we send no reminders.`,
};

export const TEXTS: Record<Lang, Texts> = { it, en };
export type LearnTexts = Texts;

/** "2026-12-26" -> "26 dicembre" */
export const dayText = (day: string, lang: Lang): string => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long" });
};
