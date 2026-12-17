// Guida al colloquio: domande suggerite da regole statiche, a partire dai risultati della prova.
// Sono spunti per una conversazione, non giudizi. Nessuna domanda su vita privata o stati d'animo.
import { skillName } from "./format";
import type { CandidateDetail } from "./types";

export interface InterviewQuestion {
  text: string;
  link: string;
}

const STRUGGLE: Record<string, string> = {
  p1: "Ti mostro uno snippet breve: come ragioni, riga per riga, per capire cosa stampa?",
  p2: "Ti mostro un ciclo che non termina: come procederesti per trovare il problema?",
  p3: "Come descriveresti a parole i passi della ricerca binaria e perché serve un elenco ordinato?",
  p4: "Con due cicli annidati, come tieni traccia dei valori per calcolare il risultato a mano?",
  p5: "Hai un log di errore con più righe: come colleghi ciascuna riga alla sua possibile causa?",
};

const DEEPER: Record<string, string> = {
  p1: "Come cambierebbe il risultato dello snippet se modificassimo la condizione? Come lo verificheresti?",
  p2: "Oltre alla correzione, come faresti in modo che un errore simile non si ripresenti (test, controlli)?",
  p3: "Che costo ha la ricerca binaria rispetto a quella lineare, e in quali casi non conviene?",
  p4: "Come cambierebbe il tempo di esecuzione se i cicli annidati lavorassero su un input molto più grande?",
  p5: "Ricordi un caso in cui hai risalito alla causa di un crash partendo dai log? Quali indizi hai usato?",
};

const MAX = 6;
const MIN = 4;

export function buildInterviewQuestions(d: CandidateDetail): InterviewQuestion[] {
  const priority: InterviewQuestion[] = [];
  const deeper: InterviewQuestion[] = [];
  const puzzles = d.puzzles ?? [];

  for (const p of puzzles) {
    const n = /^p(\d+)$/.exec(p.puzzleId)?.[1] ?? String(p.level);
    const link = `Enigma ${n} (${skillName(p.skill)})`;
    const hard = !p.solved || p.wrongAttempts >= 2 || p.hintsUsed >= 2;
    if (hard && STRUGGLE[p.puzzleId]) priority.push({ text: STRUGGLE[p.puzzleId], link });
    else if (p.solved && DEEPER[p.puzzleId]) deeper.push({ text: DEEPER[p.puzzleId], link });
  }

  const a = d.metrics?.anomalies;
  if (a && a.focusLostCount > 0) {
    priority.push({
      text: `Durante la prova la finestra è stata lasciata ${a.focusLostCount === 1 ? "una volta" : "alcune volte"}: c'è stato qualche problema tecnico o di contesto?`,
      link: "Anomalia: uscite dalla finestra",
    });
  }
  if (a && a.pasteCount > 0) {
    priority.push({
      text: "Nella prova sono stati incollati dei testi: nel lavoro usi appunti o frammenti di riferimento? Come li gestisci?",
      link: "Anomalia: incolla",
    });
  }

  const general: InterviewQuestion[] = [
    { text: "Come hai scelto da quale enigma partire e come hai organizzato il tempo?", link: "Ordine degli enigmi" },
    { text: "Qual è stato l'enigma più impegnativo per te e come lo hai affrontato?", link: "Tutti gli enigmi" },
    { text: "C'è qualcosa della prova che vorresti spiegare o rifare con più calma?", link: "Tutta la prova" },
  ];

  const out = [...priority, ...deeper, ...general];
  const sliced = out.slice(0, MAX);
  return sliced.length >= MIN ? sliced : out.slice(0, MIN);
}
