// Calcolo di una partita iniziata, comune al dettaglio per l'azienda e al report di fine demo.
import type { Session } from "@prisma/client";
import { prisma } from "../db/client.js";
import { buildPuzzleStats, type EventLike } from "../telemetry/stats.js";
import { sessionTimeLimitSec } from "./game.js";
import { gameResult } from "./results.js";

export const toEvent = (e: { t: number; type: string; puzzleId: string | null; roomId: string | null; data: string }): EventLike => {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(e.data);
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    // dati illeggibili: trattati come vuoti
  }
  return { t: e.t, type: e.type, puzzleId: e.puzzleId, roomId: e.roomId, data };
};

/** Dati della partita, risultato e statistiche per enigma. Il punteggio c'è solo a partita chiusa. */
export async function sessionDetail(session: Session) {
  const where = { sessionId: session.id };
  const [states, roomStates, answers, rawEvents, hints] = await Promise.all([
    prisma.puzzleState.findMany({ where }),
    prisma.roomState.findMany({ where }),
    prisma.answer.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.event.findMany({ where, orderBy: { t: "asc" } }),
    prisma.hintUse.findMany({ where, orderBy: { createdAt: "asc" } }),
  ]);
  const events = rawEvents.map(toEvent);
  const timeLimitSec = sessionTimeLimitSec(session);
  const sl = { startedAt: session.startedAt!, finishedAt: session.finishedAt, timeLimitSec };
  // Statistiche e punteggi solo sugli enigmi estratti (v2) o sui 5 di dev-1 (partite vecchie)
  const res = gameResult(session, roomStates, states);
  const puzzles = buildPuzzleStats(res.view, states, answers, events, sl, hints).map((p) => ({
    ...p,
    roomId: res.roomOfPuzzle.get(p.puzzleId) ?? session.roomId,
    points: res.byPuzzle[p.puzzleId]?.points ?? 0,
    maxPoints: res.byPuzzle[p.puzzleId]?.maxPoints ?? 0,
  }));
  const score = session.finishedAt ? { total: res.total, max: res.max, bySkill: res.bySkill } : null;
  return { states, answers, events, hints, sl, timeLimitSec, res, puzzles, score };
}
