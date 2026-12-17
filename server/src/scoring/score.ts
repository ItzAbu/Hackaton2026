import type { Room } from "../rooms/types.js";

export function puzzlePoints(o: {
  solved: boolean;
  wrongAttempts: number;
  hintsUsed: number;
  maxPoints: number;
}): number {
  if (!o.solved) return 0;
  return Math.round(o.maxPoints * Math.max(0.3, 1 - 0.1 * o.wrongAttempts - 0.2 * o.hintsUsed));
}

export interface ScoreState {
  puzzleId: string;
  wrongAttempts: number;
  hintsUsed: number;
  solvedAt: Date | null;
}

export function scoreSession(room: Room, states: ScoreState[]) {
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
