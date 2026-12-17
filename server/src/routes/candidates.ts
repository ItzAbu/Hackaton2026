// Rotte dell'azienda sui candidati (/api/candidates)
import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
import { z } from "zod";
import { newInviteToken, inviteExpiry } from "../auth/invite.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { sendMail } from "../mail/mailer.js";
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

  // Candidato dell'azienda, altrimenti 404 (non si rivela l'esistenza di candidati altrui)
  async function ownCandidate(id: string, companyId: string) {
    const c = await prisma.candidate.findUnique({ where: { id }, include: { company: true } });
    if (!c || c.companyId !== companyId) throw new AppError(404, "not_found", "Candidato non trovato");
    return c;
  }

  app.get("/:id/qr", auth, async (request, reply) => {
    const c = await ownCandidate((request.params as { id: string }).id, request.companyId);
    const svg = await QRCode.toString(`${config.webUrl}/play/${c.inviteToken}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    return reply.header("Content-Type", "image/svg+xml").header("Cache-Control", "no-store").send(svg);
  });

  // Max 5 invii all'ora per candidato (chiave sull'id, letto in preHandler)
  const sendLimit = {
    hook: "preHandler" as const,
    max: 5,
    timeWindow: "1 hour",
    keyGenerator: (req: any) => `send:${String(req.params?.id ?? "").slice(0, 64)}`,
  };
  app.post("/:id/send", { preHandler: app.authenticate, config: { rateLimit: sendLimit } }, async (request) => {
    const c = await ownCandidate((request.params as { id: string }).id, request.companyId);
    const link = `${config.webUrl}/play/${c.inviteToken}`;
    const expires = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "Europe/Rome" }).format(c.inviteExpiresAt);
    const emailSent = await sendMail({
      to: c.email,
      subject: `${c.company.name} ti invita a una prova di selezione`,
      text:
        `Ciao ${c.name},\n\n${c.company.name} ti invita a svolgere una prova di selezione sotto forma di escape room.\n\n` +
        `Apri questo link per iniziare:\n${link}\n\nIl link è valido fino al ${expires}.\n\n` +
        `Se vuoi, puoi anche creare un account su ${config.webUrl}/candidate per vedere i tuoi inviti in un unico posto.\n`,
    });
    return { emailSent };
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
