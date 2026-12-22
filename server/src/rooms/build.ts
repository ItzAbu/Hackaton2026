// Mattoni comuni ai cataloghi dei ruoli senza codice (elettricista, contabile): enigmi mescolati e prop.
import { shuffledChoice, shuffledMatch, shuffledSequence } from "./shuffle.js";
import type { Puzzle, PuzzleView, SceneProp } from "./types.js";

type Head = { id: string; level: number; skill: string; title: string; prompt: string; hints: string[] };
const EXPECTED_SEC = [60, 90, 120, 150, 180];
/** Tempo previsto di un enigma, dal livello (1-5). */
export const expectedSec = (level: number): number => EXPECTED_SEC[level - 1] ?? 120;
const head = (h: Head) => ({
  id: h.id, level: h.level, skill: h.skill, title: h.title, prompt: h.prompt, hints: h.hints,
  expectedSec: expectedSec(h.level), points: 100,
});
export const H = (id: string, level: number, skill: string, title: string, prompt: string, ...hints: [string, string]): Head => ({
  id, level, skill, title, prompt, hints,
});

/** Per i `panel` gli id delle opzioni sono q1, q2... (interruttori del quadro). */
export function choice(h: Head, options: string[], correct: number, view?: PuzzleView): Puzzle {
  const c = shuffledChoice(h.id, options, correct, view === "panel" ? (i) => `q${i + 1}` : undefined);
  return { ...head(h), type: "choice", solution: c.solution, data: { options: c.options, ...(view && { view }) } };
}

export function numeric(h: Head, value: number, unit?: string, view?: PuzzleView, tolerance = 0): Puzzle {
  return { ...head(h), type: "numeric", solution: { value, tolerance }, data: { ...(unit && { unit }), ...(view && { view }) } };
}

export function sequence(h: Head, steps: string[], view?: PuzzleView): Puzzle {
  const { items, solution } = shuffledSequence(h.id, steps);
  return { ...head(h), type: "sequence", solution, data: { items, ...(view && { view }) } };
}

export function match(h: Head, pairs: [string, string][], view?: PuzzleView): Puzzle {
  const { left, right, solution } = shuffledMatch(h.id, pairs);
  return { ...head(h), type: "match", solution, data: { left, right, ...(view && { view }) } };
}

export const door = (depth: number): SceneProp => ({ id: "porta", type: "door", position: [0, 0, -depth / 2 + 0.1], locked: true, label: "Porta" });
export const slot = (p: SceneProp): SceneProp => ({ ...p, slot: true });
export const W = Math.PI / 2; // prop alla parete ovest, guarda verso +x
export const E = -Math.PI / 2; // prop alla parete est, guarda verso -x
