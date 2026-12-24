import { findPuzzle as findPuzzleForScore } from "../rooms/registry.js";
import type { LanguageId, Puzzle, Room } from "../rooms/types.js";

export function puzzlePoints(o: {
  solved: boolean;
  wrongAttempts: number;
  hintsUsed: number;
  maxPoints: number;
  /** numero di risposte, solo per le domande a scelta */
  options?: number;
}): number {
  if (!o.solved) return 0;
  // Scelta: ogni errore toglie i punti divisi per le altre risposte, senza il minimo del 30%
  if (o.options) {
    const share = 1 - o.wrongAttempts / Math.max(1, o.options - 1) - 0.2 * o.hintsUsed;
    return Math.round(o.maxPoints * Math.max(0, share));
  }
  return Math.round(o.maxPoints * Math.max(0.3, 1 - 0.1 * o.wrongAttempts - 0.2 * o.hintsUsed));
}

export interface ScoreState {
  puzzleId: string;
  wrongAttempts: number;
  hintsUsed: number;
  solvedAt: Date | null;
}

/** Risposte tra cui scegliere, nella variante giocata. Undefined per gli altri tipi di enigma. */
function choiceCount(p: Puzzle, language?: string | null): number | undefined {
  if (p.type !== "choice") return undefined;
  const data = p.variants ? (p.variants[language as LanguageId] ?? p.variants.python).data : p.data;
  return (data.options as unknown[]).length;
}

export function scoreSession(room: Room, states: ScoreState[], language?: string | null) {
  const byId = new Map(states.map((s) => [s.puzzleId, s]));
  const byPuzzle: Record<string, { points: number; maxPoints: number }> = {};
  const skills = new Map<string, { skill: string; score: number; max: number }>();
  let total = 0;
  let max = 0;
  for (const p of room.puzzles) {
    const s = byId.get(p.id);
    const points = puzzlePoints({
      solved: s?.solvedAt != null,
      wrongAttempts: s?.wrongAttempts ?? 0,
      hintsUsed: s?.hintsUsed ?? 0,
      maxPoints: p.points,
      options: choiceCount(p, language),
    });
    byPuzzle[p.id] = { points, maxPoints: p.points };
    total += points;
    max += p.points;
    const e = skills.get(p.skill) ?? { skill: p.skill, score: 0, max: 0 };
    e.score += points;
    e.max += p.points;
    skills.set(p.skill, e);
  }
  const bySkill = room.skills.filter((k) => skills.has(k)).map((k) => skills.get(k)!);
  for (const e of skills.values()) if (!bySkill.includes(e)) bySkill.push(e);
  return { total, max, bySkill, byPuzzle };
}

// ---------------------------------------------------------------------------
// Punteggi sugli enigmi effettivamente estratti (stanze con pool). Massimo = punti degli enigmi estratti
// (100 ciascuno). Gli enigmi estratti ma non risolti valgono 0 e contano nel massimo.
// ---------------------------------------------------------------------------

export interface SkillScore { skill: string; score: number; max: number }
export interface DrawnScore {
  total: number;
  max: number;
  /** 0-100, 0 se non c'è nulla da valutare */
  percent: number;
  bySkill: SkillScore[];
  byPuzzle: Record<string, { points: number; maxPoints: number }>;
}

const pct = (n: number, max: number) => (max > 0 ? Math.round((100 * n) / max) : 0);

function addTo(map: Map<string, SkillScore>, skill: string, points: number, max: number) {
  const e = map.get(skill) ?? { skill, score: 0, max: 0 };
  e.score += points;
  e.max += max;
  map.set(skill, e);
}

/** Punteggio di una stanza sui soli `puzzleIds` estratti. Id sconosciuti sono ignorati. */
export function scoreRoomDrawn(puzzleIds: string[], states: ScoreState[], language?: string | null): DrawnScore {
  const byId = new Map(states.map((s) => [s.puzzleId, s]));
  const skills = new Map<string, SkillScore>();
  const byPuzzle: DrawnScore["byPuzzle"] = {};
  let total = 0;
  let max = 0;
  for (const id of puzzleIds) {
    const p = findPuzzleForScore(id);
    if (!p) continue;
    const s = byId.get(id);
    const points = puzzlePoints({
      solved: s?.solvedAt != null,
      wrongAttempts: s?.wrongAttempts ?? 0,
      hintsUsed: s?.hintsUsed ?? 0,
      maxPoints: p.points,
      options: choiceCount(p, language),
    });
    byPuzzle[id] = { points, maxPoints: p.points };
    total += points;
    max += p.points;
    addTo(skills, p.skill, points, p.points);
  }
  return { total, max, percent: pct(total, max), bySkill: [...skills.values()], byPuzzle };
}

export interface RoomDrawn { roomId: string; puzzleIds: string[]; states: ScoreState[] }

/** Punteggio dell'intera partita (somma delle stanze aperte) con il dettaglio per stanza e per competenza. */
export function scoreGame(rooms: RoomDrawn[], language?: string | null) {
  const skills = new Map<string, SkillScore>();
  const byRoom: Record<string, DrawnScore> = {};
  let total = 0;
  let max = 0;
  for (const r of rooms) {
    const sc = scoreRoomDrawn(r.puzzleIds, r.states, language);
    byRoom[r.roomId] = sc;
    total += sc.total;
    max += sc.max;
    for (const k of sc.bySkill) addTo(skills, k.skill, k.score, k.max);
  }
  return { total, max, percent: pct(total, max), byRoom, bySkill: [...skills.values()] };
}

/** Punteggio per competenza su più stanze (stessa aggregazione di scoreGame). */
export function scoreBySkill(rooms: RoomDrawn[]): SkillScore[] {
  return scoreGame(rooms).bySkill;
}
