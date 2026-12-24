// "Perché questo punteggio": raggruppa i punti già calcolati dal server, qui non si ricalcola nulla.
import type { CandidateDetail, PuzzleResult } from "./types";

// Regole di puzzlePoints in server/src/scoring/score.ts: il test avvisa se la formula cambia.
export const SCORE_RULES = [
  "Un enigma risolto senza errori e senza aiuti vale tutti i suoi punti.",
  "Ogni risposta errata toglie il 10% dei punti dell'enigma, ogni aiuto il 20%.",
  "Un enigma risolto vale comunque almeno il 30% dei suoi punti.",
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

export function puzzleFacts(p: PuzzleResult): string {
  const wrong = p.wrongAttempts === 1 ? "1 risposta errata" : `${p.wrongAttempts} risposte errate`;
  const hints = p.hintsUsed === 1 ? "1 aiuto" : `${p.hintsUsed} aiuti`;
  return `${p.solved ? "risolto" : "non risolto"}, ${wrong}, ${hints}`;
}
