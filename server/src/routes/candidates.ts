// Rotte dell'azienda sui candidati (/api/candidates)
import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import { z } from "zod";
import { newInviteToken, inviteExpiry } from "../auth/invite.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { DEFAULT_ROOM_ID, getRoom } from "../rooms/catalog.js";
import { scoreSession } from "../scoring/score.js";
import { buildMetrics, buildPuzzleStats, buildTimeline, deviceFromEvents } from "../telemetry/stats.js";
import { candidateStatus, closeExpiredSessions, closeIfTimedOut, durationSec } from "../services/session.js";

const MAX_CANDIDATES = 1000;

const createBody = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
});

export async function candidateRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const authCreate = { preHandler: app.authenticate, config: { rateLimit: companyCreateLimit } };

  app.post("/", authCreate, async (request, reply) => {
    const body = parse(createBody, request.body);
    const total = await prisma.candidate.count({ where: { companyId: request.companyId } });
    if (total >= MAX_CANDIDATES) throw new AppError(409, "conflict", "Limite di candidati raggiunto");
    const candidate = await prisma.candidate.create({
      data: {
        companyId: request.companyId,
        name: body.name,
        email: body.email,
        inviteToken: newInviteToken(),
        inviteExpiresAt: inviteExpiry(),
      },
    });
    return reply.status(201).send({
      id: candidate.id,
      name: candidate.name,
      email: candidate.email,
      status: "invited",
      inviteUrl: `${config.webUrl}/play/${candidate.inviteToken}`,
      expiresAt: candidate.inviteExpiresAt.toISOString(),
    });
  });

  app.get("/", auth, async (request) => {
    const list = await prisma.candidate.findMany({
      where: { companyId: request.companyId },
      orderBy: { createdAt: "desc" },
      include: { session: { include: { puzzles: true } } },
    });
    const closedNow = await closeExpiredSessions(
      prisma,
      list.flatMap((c) => (c.session ? [c.session] : [])),
    );
    const candidates = [];
    for (const c of list) {
      const session = c.session ? (closedNow.get(c.session.id) ?? c.session) : null;
      const room = getRoom(session?.roomId ?? DEFAULT_ROOM_ID)!;
      const closed = !!session?.finishedAt;
      const states = c.session?.puzzles ?? [];
      const score = closed ? scoreSession(room, states) : null;
      candidates.push({
        id: c.id,
        name: c.name,
        email: c.email,
        status: candidateStatus(c, session),
        createdAt: c.createdAt.toISOString(),
        startedAt: session?.startedAt?.toISOString() ?? null,
        finishedAt: session?.finishedAt?.toISOString() ?? null,
        durationSec: session && closed ? durationSec(session) : null,
        solvedCount: closed ? states.filter((s) => s.solvedAt).length : null,
        totalPuzzles: room.puzzles.length,
        score: score ? { total: score.total, max: score.max } : null,
      });
    }
    return { candidates };
  });

  app.get("/:id", auth, async (request) => {
    const { id } = request.params as { id: string };
    const c = await prisma.candidate.findUnique({ where: { id }, include: { session: true } });
    if (!c) throw new AppError(404, "not_found", "Candidato non trovato");
    if (c.companyId !== request.companyId) throw new AppError(403, "forbidden", "Candidato di un'altra azienda");
    const session = c.session ? await closeIfTimedOut(prisma, c.session) : null;
    const candidate = {
      id: c.id,
      name: c.name,
      email: c.email,
      status: candidateStatus(c, session),
      createdAt: c.createdAt.toISOString(),
    };
    if (!session) return { candidate, session: null, score: null, puzzles: null, metrics: null, timeline: [] };

    const room = getRoom(session.roomId)!;
    const closed = !!session.finishedAt;
    const base = {
      startedAt: session.startedAt?.toISOString() ?? null,
      finishedAt: session.finishedAt?.toISOString() ?? null,
      durationSec: durationSec(session),
      timeLimitSec: room.timeLimitSec,
      endReason: session.endReason,
      consentVersion: session.consentVersion,
    };
    if (!session.startedAt) {
      return {
        candidate,
        session: { ...base, device: null },
        score: null,
        puzzles: null,
        metrics: null,
        timeline: [],
      };
    }

    const [states, answers, rawEvents, hints] = await Promise.all([
      prisma.puzzleState.findMany({ where: { sessionId: session.id } }),
      prisma.answer.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: "asc" } }),
      prisma.event.findMany({ where: { sessionId: session.id }, orderBy: { t: "asc" } }),
      prisma.hintUse.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: "asc" } }),
    ]);
    const events = rawEvents.map((e) => {
      let data: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(e.data);
        if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
      } catch {
        // dati illeggibili: trattati come vuoti
      }
      return { t: e.t, type: e.type, puzzleId: e.puzzleId, data };
    });
    const sl = { startedAt: session.startedAt, finishedAt: session.finishedAt, timeLimitSec: room.timeLimitSec };
    const sc = scoreSession(room, states);
    const puzzles = buildPuzzleStats(room, states, answers, events, sl, hints).map((p) => ({
      ...p,
      points: sc.byPuzzle[p.puzzleId]?.points ?? 0,
      maxPoints: sc.byPuzzle[p.puzzleId]?.maxPoints ?? 0,
    }));
    return {
      candidate,
      session: { ...base, device: deviceFromEvents(events) },
      score: closed ? { total: sc.total, max: sc.max, bySkill: sc.bySkill } : null,
      puzzles,
      metrics: buildMetrics(room, states, answers, events, sl, hints),
      timeline: buildTimeline(events, { startedAt: session.startedAt, answers, hints }),
    };
  });

  app.delete("/:id", auth, async (request, reply) => {
    const { id } = request.params as { id: string };
    const candidate = await prisma.candidate.findUnique({ where: { id } });
    if (!candidate) throw new AppError(404, "not_found", "Candidato non trovato");
    if (candidate.companyId !== request.companyId) throw new AppError(403, "forbidden", "Candidato di un'altra azienda");
    const tokenHash = createHash("sha256").update(candidate.inviteToken).digest("hex");
    await prisma.$transaction([
      prisma.deletedInvite.upsert({ where: { tokenHash }, create: { tokenHash }, update: {} }),
      prisma.candidate.delete({ where: { id } }),
    ]);
    return reply.status(204).send();
  });
}
