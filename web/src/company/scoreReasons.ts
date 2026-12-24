// "Perché questo punteggio": raggruppa i punti già calcolati dal server, qui non si ricalcola nulla.
import { skillName } from "./format";
import type { CandidateDetail, PuzzleResult } from "./types";

// Regole di puzzlePoints in server/src/scoring/score.ts: il test avvisa se la formula cambia.
export const SCORE_RULES = [
  "Un enigma risolto senza errori e senza aiuti vale tutti i suoi punti.",
  "Ogni risposta errata toglie il 10% dei punti dell'enigma, ogni aiuto il 20%. Il risultato non scende sotto il 30%.",
  "Nelle domande a scelta un errore pesa di più: toglie i punti divisi per le altre risposte (3 risposte: 100, 50, 0; 4 risposte: 100, 67, 33, 0). L'aiuto costa sempre il 20% e il minimo del 30% non vale.",
  "Un enigma non risolto vale 0 punti e conta nel massimo, anche se la stanza non è stata aperta.",
];
export const SKILLS_NOTE = "Contano solo gli enigmi che il candidato ha visto.";

export interface SkillExplanation {
  skill: string;
  score: number;
  max: number;
  puzzles: PuzzleResult[];
}

/** Null se la partita non è conclusa: il punteggio non c'è ancora. */
export function explainScore({ score, puzzles }: CandidateDetail): SkillExplanation[] | null {
  if (!score) return null;
  return score.bySkill.map((s) => ({ ...s, puzzles: (puzzles ?? []).filter((p) => p.skill === s.skill) }));
}

/** Con meno enigmi una percentuale dice poco: niente punti forti né valore migliore. */
export const MIN_PUZZLES = 3;

// Le competenze dello sviluppatore sono tante, con uno o due enigmi l'una: nel riepilogo si leggono a gruppi.
const DEV_AREAS: Record<string, string[]> = {
  "Leggere e correggere codice": ["lettura-codice", "debug"],
  "Logica e algoritmi": ["logica", "algoritmi", "ricorsione", "strutture-dati", "complessita"],
  "Sistemi: dati, servizi, sicurezza, progetto": ["git", "asincrono", "sql", "http", "concorrenza", "architettura", "incidenti", "sicurezza"],
};

/** Competenze da mostrare, col nome leggibile. Quelle fuori dai gruppi (stanze dell'azienda) restano da sole. */
export function skillAreas(d: CandidateDetail): SkillExplanation[] {
  const groups = (d.candidate.role ?? "sviluppatore") === "sviluppatore" ? Object.entries(DEV_AREAS) : [];
  const out = new Map<string, SkillExplanation>();
  for (const s of explainScore(d) ?? []) {
    const skill = groups.find(([, skills]) => skills.includes(s.skill))?.[0] ?? skillName(s.skill);
    const a = out.get(skill) ?? { skill, score: 0, max: 0, puzzles: [] };
    out.set(skill, { skill, score: a.score + s.score, max: a.max + s.max, puzzles: [...a.puzzles, ...s.puzzles] });
  }
  return [...out.values()];
}

export function puzzleFacts(p: PuzzleResult): string {
  const wrong = p.wrongAttempts === 1 ? "1 risposta errata" : `${p.wrongAttempts} risposte errate`;
  const hints = p.hintsUsed === 1 ? "1 aiuto" : `${p.hintsUsed} aiuti`;
  return `${p.solved ? "risolto" : "non risolto"}, ${wrong}, ${hints}`;
}
