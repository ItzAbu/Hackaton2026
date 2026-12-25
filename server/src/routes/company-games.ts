// Giochi (ruoli) e report aggregati per l'azienda (/api/company). Solo dati pubblici del catalogo: mai soluzioni.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyLimit } from "../middleware/rate-limit.js";
import { ROLES, composeGameId, customFlag, getRoom, isComposableRole, isRoleId, roleRoomIds, roomSummaryBase, type RoleId } from "../rooms/catalog.js";
import type { Room } from "../rooms/types.js";
import { gameResult } from "../services/results.js";
import { candidateStatus, closeExpiredSessions } from "../services/session.js";
import { DEMO_DOMAIN } from "./demo.js";

const STATUSES = ["invited", "consented", "playing", "finished", "interrupted", "expired"] as const;

/** Dati pubblici di una stanza per l'azienda: mai domande o soluzioni. */
export function roomView(room: Room) {
  const base = roomSummaryBase(room);
  return {
    id: room.id,
    title: base.title,
    timeSec: base.timeLimitSec,
    puzzleCount: base.puzzleCount,
    skills: [...room.skills],
    // Attività interattive che possono uscire nella stanza: solo il tipo
    views: [...new Set(room.puzzles.flatMap((p) => (typeof p.data.view === "string" ? [p.data.view] : [])))],
  };
}

function gameView(role: RoleId, playedCount: number) {
  const rooms = roleRoomIds(role).map((id) => {
    const room = getRoom(id)!;
    // Solo ruoli senza linguaggi: prove pratiche (con vista 3D) e teoriche presenti nel pool
    const kinds = !ROLES[role].usesLanguages
      ? (["pratica", "teorica"] as const).filter((k) => room.puzzles.some((p) => (p.data.view !== undefined) === (k === "pratica")))
      : undefined;
    return {
      ...roomView(room),
      ...(kinds ? { kinds } : {}),
    };
  });
  return {
    id: role,
    title: ROLES[role].title,
    usesLanguages: ROLES[role].usesLanguages,
    totalSec: rooms.reduce((n, r) => n + r.timeSec, 0),
    rooms,
    skills: [...new Set(rooms.flatMap((r) => r.skills))],
    playedCount,
  };
}

const reportQuery = z.object({
  role: z.string().refine(isComposableRole, "ruolo non disponibile"),
  customGameId: z.string().max(40).optional(),
  status: z.enum(STATUSES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).refine((q) => isRoleId(q.role) || q.customGameId !== undefined, { path: ["customGameId"], message: "serve per questo ruolo" });

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length / 2;
  return s.length ? Math.round((s[Math.floor(mid)]! + s[Math.ceil(mid) - 1]!) / 2) : null;
};
// Sotto questa soglia i numeri di una stanza descrivono poche persone, non la stanza
const MIN_ROOM_GAMES = 5;
const pct = (n: number, max: number) => (max > 0 ? Math.round((1000 * n) / max) / 10 : 0);

export async function companyGamesRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };

  async function played(companyId: string) {
    const rows = await prisma.candidate.groupBy({
      by: ["role"],
      where: { companyId, gameId: null, session: { is: { startedAt: { not: null } } } },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.role, r._count._all]));
  }

  app.get("/games", auth, async (request) => {
    const counts = await played(request.companyId);
    return { games: Object.keys(ROLES).filter(isRoleId).map((r) => gameView(r, counts.get(r) ?? 0)) };
  });

  app.get("/games/:role", auth, async (request) => {
    const { role } = request.params as { role: string };
    if (!isRoleId(role)) throw new AppError(404, "not_found", "Gioco non trovato");
    return gameView(role, (await played(request.companyId)).get(role) ?? 0);
  });

  // Punteggi in percentuale (0-100). I punteggi esistono solo a partita chiusa; per stanza anche a partita aperta.
  app.get("/reports", auth, async (request) => {
    const q = parse(reportQuery, request.query);
    const role = q.role as RoleId;
    // Gioco composto (anche archiviato): solo gli inviti con l'elenco attuale, mai mescolato con gli elenchi precedenti
    let gameId: string | null = null;
    if (q.customGameId !== undefined) {
      const game = await prisma.customGame.findFirst({ where: { id: q.customGameId, companyId: request.companyId } });
      if (!game) throw new AppError(404, "not_found", "Gioco non trovato");
      if (game.role !== role) throw new AppError(400, "validation_error", "Campo non valido: role (non è il ruolo del gioco)");
      gameId = composeGameId(game.role, JSON.parse(game.roomIds) as string[]);
    }
    const list = await prisma.candidate.findMany({
      where: {
        companyId: request.companyId,
        role,
        gameId,
        ...(q.customGameId !== undefined ? { customGameId: q.customGameId } : {}),
        ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: { session: { include: { puzzles: true, rooms: true } } },
    });
    const closedNow = await closeExpiredSessions(prisma, list.flatMap((c) => (c.session ? [c.session] : [])));

    const roomIds = roleRoomIds(gameId ?? role);
    const skillPct = new Map<string, number[]>();
    const roomAcc = new Map(roomIds.map((id) => [id, { opened: 0, solved: 0, scores: [] as number[] }]));
    // Solo prove concluse, senza demo
    const roomTimes = new Map(roomIds.map((id) => [id, { opened: 0, solved: 0, times: [] as number[] }]));
    const totals: number[] = [];
    const rows = [];
    for (const c of list) {
      const session = c.session ? (closedNow.get(c.session.id) ?? c.session) : null;
      const roomStates = session && closedNow.has(session.id)
        ? await prisma.roomState.findMany({ where: { sessionId: session.id } })
        : (c.session?.rooms ?? []);
      const res = session?.startedAt ? gameResult(session, roomStates, c.session?.puzzles ?? []) : null;
      const status = candidateStatus(c, session);
      const endedEarly = res?.endedEarly ?? false;
      if (q.status && (endedEarly ? "interrupted" : status) !== q.status) continue;
      let score: number | null = null;
      let rooms: { roomId: string; score: number; status: string }[] = [];
      if (res) {
        rooms = res.rooms.map((r) => ({ roomId: r.id, score: pct(r.score, r.maxScore), status: r.status }));
        for (const r of res.rooms) {
          const acc = roomAcc.get(r.id);
          if (!acc || !r.startedAt) continue;
          acc.opened++;
          if (r.status === "solved") acc.solved++;
          acc.scores.push(pct(r.score, r.maxScore));
          if (!session?.finishedAt || c.email.endsWith(DEMO_DOMAIN)) continue;
          const closed = roomTimes.get(r.id)!;
          closed.opened++;
          if (r.status !== "solved") continue;
          closed.solved++;
          if (r.durationSec !== null && !session.extraTimePct) closed.times.push(r.durationSec);
        }
        if (session?.finishedAt) {
          score = pct(res.total, res.max);
          totals.push(score);
          for (const s of res.bySkill) skillPct.set(s.skill, [...(skillPct.get(s.skill) ?? []), pct(s.score, s.max)]);
        }
      }
      rows.push({ candidateId: c.id, name: c.name, status, endedEarly, score, rooms });
    }
    return {
      role,
      ...(q.customGameId !== undefined
        ? { otherVersions: await prisma.candidate.count({ where: { companyId: request.companyId, customGameId: q.customGameId, gameId: { not: gameId } } }) }
        : {}),
      candidates: rows.length,
      completionRate: rows.length ? Math.round((1000 * rows.filter((r) => r.status === "finished" && !r.endedEarly).length) / rows.length) / 1000 : 0,
      avgScore: avg(totals),
      bySkill: [...skillPct].map(([skill, xs]) => ({ skill, avg: avg(xs) })),
      byRoom: roomIds.map((id) => {
        const a = roomAcc.get(id)!;
        return {
          roomId: id,
          title: getRoom(id)!.title,
          ...customFlag(getRoom(id)),
          avgScore: avg(a.scores),
          completionRate: a.opened ? Math.round((1000 * a.solved) / a.opened) / 1000 : 0,
        };
      }),
      rooms: roomIds.map((roomId) => {
        const { level, title } = roomSummaryBase(getRoom(roomId)!);
        const { opened, solved, times } = roomTimes.get(roomId)!;
        const enough = opened >= MIN_ROOM_GAMES;
        return { roomId, level, title, opened, solved: enough ? solved : null, medianSec: times.length >= MIN_ROOM_GAMES ? median(times) : null };
      }),
      rows,
    };
  });
}
