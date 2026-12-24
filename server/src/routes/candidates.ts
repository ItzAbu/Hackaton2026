// Rotte dell'azienda sui candidati (/api/candidates)
import type { Candidate, Decision } from "@prisma/client";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
import { z } from "zod";
import { newInviteToken, inviteExpiry } from "../auth/invite.js";
import { actorOf } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { sendMail } from "../mail/mailer.js";
import { AppError, ONE_LINE, parse } from "../middleware/errors.js";
import { composeGameId, isRoleId, roleRoomIds } from "../rooms/catalog.js";
import { customGameOf, findActiveGame } from "./custom-games.js";
import { DEMO_DOMAIN } from "./demo.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { roleTotalPuzzles, gameResult } from "../services/results.js";
import { logAccess } from "../services/access-log.js";
import { byNewest, requestView } from "../services/requests.js";
import { PLAN_SUSPENDED, withinPlan } from "../services/plans.js";
import { pauseUsedMs, roleTimeSec, sessionTimeLimitSec } from "../services/game.js";
import { buildMetrics, buildPuzzleStats, buildTimeline, deviceFromEvents, leftFullscreen, modeUsage, type EventLike } from "../telemetry/stats.js";
import { candidateStatus, closeExpiredSessions, closeIfTimedOut, durationSec } from "../services/session.js";

// Link d'invito ridato all'azienda finché il candidato non ha iniziato e l'invito vale (è già dentro il QR code)
const openInviteUrl = (status: string, c: { inviteToken: string; inviteExpiresAt: Date }) =>
  (status === "invited" || status === "consented") && c.inviteExpiresAt > new Date() ? `${config.webUrl}/play/${c.inviteToken}` : null;

const toEvent = (e: { t: number; type: string; puzzleId: string | null; roomId: string | null; data: string }): EventLike => {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(e.data);
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    // dati illeggibili: trattati come vuoti
  }
  return { t: e.t, type: e.type, puzzleId: e.puzzleId, roomId: e.roomId, data };
};

/** Modalità della partita; se è ancora in corso si conta fino a ora. */
const sessionMode = (s: { startedAt: Date | null; finishedAt: Date | null }, events: EventLike[]) =>
  modeUsage(events, s.startedAt ? (s.finishedAt ?? new Date()).getTime() - s.startedAt.getTime() : 0);

const extraTimePct = z.literal([0, 25, 50]);
const extraTimeBody = z.object({ extraTimePct }).strict();
const decisionBody = z.object({ outcome: z.enum(["advance", "hold", "stop"]), reason: z.string().trim().min(3).max(500) }).strict();

const decisionView = (d: Decision) => ({ outcome: d.outcome, reason: d.reason, decidedBy: d.decidedBy, decidedAt: d.decidedAt.toISOString() });

const createBody = z.object({
  name: z.string().trim().min(1).max(80).regex(...ONE_LINE),
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.string().max(40).optional(),
  customGameId: z.string().max(40).optional(),
  extraTimePct: extraTimePct.default(0),
  // Inviti ancora da creare in questo gruppo, compreso questo: se non ci stanno tutti non se ne crea nessuno
  groupSize: z.number().int().min(1).max(100_000).optional(),
});

/** Risposta della creazione e del rinnovo: l'invito appena dato */
const createdView = (c: Candidate & { customGame: { name: string } | null }) => ({
  id: c.id,
  name: c.name,
  email: c.email,
  role: c.role,
  ...customGameOf(c),
  roomsTotal: roleRoomIds(c.gameId ?? c.role).length,
  timeSec: roleTimeSec(c.gameId ?? c.role, c.extraTimePct),
  extraTimePct: c.extraTimePct,
  status: "invited",
  inviteUrl: `${config.webUrl}/play/${c.inviteToken}`,
  expiresAt: c.inviteExpiresAt.toISOString(),
});

export async function candidateRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const authCreate = { preHandler: app.authenticate, config: { rateLimit: companyCreateLimit } };

  app.post("/", authCreate, async (request, reply) => {
    const body = parse(createBody, request.body);
    const game = body.customGameId === undefined ? null : await findActiveGame(request.companyId, body.customGameId);
    if (body.customGameId !== undefined && !game) {
      throw new AppError(400, "validation_error", "Campo non valido: customGameId (gioco non disponibile)");
    }
    const role = body.role ?? game?.role ?? "sviluppatore";
    if (game && game.role !== role) throw new AppError(400, "validation_error", "Campo non valido: role (non è il ruolo del gioco)");
    if (!game && !isRoleId(role)) throw new AppError(400, "validation_error", "Campo non valido: role (ruolo non disponibile)");
    const candidate = await withinPlan(request.companyId, "invites", () => prisma.candidate.create({
      data: {
        companyId: request.companyId,
        name: body.name,
        email: body.email,
        role,
        ...(game ? { customGameId: game.id, gameId: composeGameId(game.role, game.roomIds) } : {}),
        extraTimePct: body.extraTimePct,
        inviteToken: newInviteToken(),
        inviteExpiresAt: inviteExpiry(),
      },
      include: { customGame: { select: { name: true } } },
    }), body.groupSize);
    if (candidate.extraTimePct) await logAccess(request, candidate.id, "extra_time");
    return reply.status(201).send(createdView(candidate));
  });

  app.get("/", auth, async (request) => {
    const list = await prisma.candidate.findMany({
      where: { companyId: request.companyId },
      orderBy: { createdAt: "desc" },
      include: {
        customGame: { select: { name: true } },
        session: { include: { puzzles: true, rooms: true } },
        decision: { select: { outcome: true } },
        requests: byNewest,
      },
    });
    const closedNow = await closeExpiredSessions(
      prisma,
      list.flatMap((c) => (c.session ? [c.session] : [])),
    );
    // Solo i cambi di modalità, non tutti gli eventi
    const modeEvents = new Map<string, EventLike[]>();
    for (const e of await prisma.event.findMany({
      where: { type: "mode_change", sessionId: { in: list.flatMap((c) => (c.session?.startedAt ? [c.session.id] : [])) } },
      orderBy: { t: "asc" },
    })) {
      const events = modeEvents.get(e.sessionId) ?? [];
      events.push(toEvent(e));
      modeEvents.set(e.sessionId, events);
    }
    const candidates = [];
    for (const c of list) {
      const session = c.session ? (closedNow.get(c.session.id) ?? c.session) : null;
      const closed = !!session?.finishedAt;
      const states = c.session?.puzzles ?? [];
      // Dopo la chiusura per tempo le stanze possono essere cambiate: si rileggono solo per quelle sessioni
      const rooms = session && closedNow.has(session.id)
        ? await prisma.roomState.findMany({ where: { sessionId: session.id } })
        : (c.session?.rooms ?? []);
      const res = session ? gameResult(session, rooms, states) : null;
      candidates.push({
        id: c.id,
        name: c.name,
        email: c.email,
        role: c.role,
        ...customGameOf(c),
        status: candidateStatus(c, session),
        createdAt: c.createdAt.toISOString(),
        startedAt: session?.startedAt?.toISOString() ?? null,
        finishedAt: session?.finishedAt?.toISOString() ?? null,
        durationSec: session && closed ? durationSec(session) : null,
        solvedCount: closed && res ? res.solvedCount : null,
        totalPuzzles: res ? res.totalPuzzles : roleTotalPuzzles(c.gameId ?? c.role),
        score: closed && res ? { total: res.total, max: res.max } : null,
        levelReached: res?.levelReached ?? 0,
        roomsSolved: res?.rooms.filter((r) => r.status === "solved").length ?? 0,
        // le partite vecchie (dev-1) hanno una stanza sola
        roomsTotal: res?.rooms.length || roleRoomIds(c.gameId ?? c.role).length,
        endedEarly: res?.endedEarly ?? false,
        mode: session ? sessionMode(session, modeEvents.get(session.id) ?? []).mode : null,
        inviteUrl: openInviteUrl(candidateStatus(c, session), c),
        inviteExpiresAt: c.inviteExpiresAt.toISOString(),
        extraTimePct: c.extraTimePct,
        decision: c.decision?.outcome ?? null,
        requests: c.requests.map(requestView),
      });
    }
    return { candidates };
  });

  app.get("/:id", auth, async (request) => {
    const { id } = request.params as { id: string };
    const c = await prisma.candidate.findUnique({ where: { id }, include: { session: true, decision: true, requests: byNewest, customGame: { select: { name: true } } } });
    if (!c) throw new AppError(404, "not_found", "Candidato non trovato");
    if (c.companyId !== request.companyId) throw new AppError(403, "forbidden", "Candidato di un'altra azienda");
    if (!c.email.endsWith(DEMO_DOMAIN)) await logAccess(request, c.id, "view");
    const session = c.session ? await closeIfTimedOut(prisma, c.session) : null;
    const candidate = {
      id: c.id,
      name: c.name,
      email: c.email,
      role: c.role,
      ...customGameOf(c),
      status: candidateStatus(c, session),
      createdAt: c.createdAt.toISOString(),
      inviteExpiresAt: c.inviteExpiresAt.toISOString(),
      inviteUrl: openInviteUrl(candidateStatus(c, session), c),
      extraTimePct: c.extraTimePct,
      decision: c.decision && decisionView(c.decision),
      requests: c.requests.map(requestView),
    };
    // Aggiunte v2 (contratto, "Aggiunte della versione 2 al dettaglio")
    const v2Empty = { language: null, pauses: { count: 0, totalSec: 0 }, rooms: [], levelReached: 0, inviteExpiresAt: candidate.inviteExpiresAt };
    if (!session) return { candidate, session: null, score: null, puzzles: null, metrics: null, timeline: [], ...v2Empty };

    const closed = !!session.finishedAt;
    const base = {
      startedAt: session.startedAt?.toISOString() ?? null,
      finishedAt: session.finishedAt?.toISOString() ?? null,
      durationSec: durationSec(session),
      timeLimitSec: sessionTimeLimitSec(session),
      endReason: session.endReason,
      consentVersion: session.consentVersion,
    };
    if (!session.startedAt) {
      return {
        candidate,
        session: { ...base, device: null, mode: null, modesUsed: [] },
        score: null,
        puzzles: null,
        metrics: null,
        timeline: [],
        ...v2Empty,
      };
    }

    const [states, roomStates, answers, rawEvents, hints] = await Promise.all([
      prisma.puzzleState.findMany({ where: { sessionId: session.id } }),
      prisma.roomState.findMany({ where: { sessionId: session.id } }),
      prisma.answer.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: "asc" } }),
      prisma.event.findMany({ where: { sessionId: session.id }, orderBy: { t: "asc" } }),
      prisma.hintUse.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: "asc" } }),
    ]);
    const events = rawEvents.map(toEvent);
    const sl = { startedAt: session.startedAt, finishedAt: session.finishedAt, timeLimitSec: base.timeLimitSec };
    // Statistiche e punteggi solo sugli enigmi estratti (v2) o sui 5 di dev-1 (partite vecchie)
    const res = gameResult(session, roomStates, states);
    const puzzles = buildPuzzleStats(res.view, states, answers, events, sl, hints).map((p) => ({
      ...p,
      roomId: res.roomOfPuzzle.get(p.puzzleId) ?? session.roomId,
      points: res.byPuzzle[p.puzzleId]?.points ?? 0,
      maxPoints: res.byPuzzle[p.puzzleId]?.maxPoints ?? 0,
    }));
    const pauseSec = Math.round(pauseUsedMs(session) / 1000);
    return {
      candidate,
      session: {
        ...base,
        device: deviceFromEvents(events),
        ...sessionMode(session, events),
        closedOutside: res.endedEarly && leftFullscreen(events),
      },
      score: closed ? { total: res.total, max: res.max, bySkill: res.bySkill } : null,
      puzzles,
      metrics: {
        ...buildMetrics(res.view, states, answers, events, sl, hints),
        // Il tempo previsto degli enigmi vale per i tempi normali: con il tempo in più il confronto falserebbe, in peggio o in meglio
        ...(session.extraTimePct ? { speedVsExpected: null } : {}),
      },
      timeline: buildTimeline(events, { startedAt: session.startedAt, answers, hints }),
      language: session.language,
      pauses: { count: session.pauseCount, totalSec: pauseSec },
      rooms: res.rooms,
      levelReached: res.levelReached,
      inviteExpiresAt: candidate.inviteExpiresAt,
    };
  });

  // Candidato dell'azienda, altrimenti 404 (non si rivela l'esistenza di candidati altrui)
  async function ownCandidate(id: string, companyId: string) {
    const c = await prisma.candidate.findUnique({ where: { id }, include: { company: true, session: true, customGame: { select: { name: true } } } });
    if (!c || c.companyId !== companyId) throw new AppError(404, "not_found", "Candidato non trovato");
    return c;
  }

  // Candidato dell'azienda per le rotte della versione 4, che escludono le demo
  async function realCandidate(request: FastifyRequest) {
    const c = await ownCandidate((request.params as { id: string }).id, request.companyId);
    if (c.email.endsWith(DEMO_DOMAIN)) throw new AppError(409, "conflict", "Non disponibile per le partite di prova");
    return c;
  }

  app.put("/:id/decision", auth, async (request) => {
    const body = parse(decisionBody, request.body);
    const c = await realCandidate(request);
    const session = c.session && (await closeIfTimedOut(prisma, c.session));
    if (!session?.finishedAt) throw new AppError(409, "conflict", "La prova non è ancora conclusa");
    const data = { ...body, decidedBy: await actorOf(request), decidedAt: new Date() };
    const decision = await prisma.decision.upsert({ where: { candidateId: c.id }, create: { candidateId: c.id, ...data }, update: data });
    await logAccess(request, c.id, "decision");
    return { decision: decisionView(decision) };
  });

  app.delete("/:id/decision", auth, async (request, reply) => {
    const c = await realCandidate(request);
    const { count } = await prisma.decision.deleteMany({ where: { candidateId: c.id } });
    if (count) await logAccess(request, c.id, "decision_removed");
    return reply.status(204).send();
  });

  // Solo la revisione: la richiesta di cancellazione si chiude cancellando il candidato
  app.post("/:id/requests/review/close", auth, async (request) => {
    const c = await realCandidate(request);
    const [closed] = await prisma.candidateRequest.updateManyAndReturn({
      where: { candidateId: c.id, kind: "review", open: true },
      data: { open: null, closedAt: new Date() },
    });
    if (!closed) throw new AppError(409, "conflict", "Nessuna richiesta di revisione aperta");
    await logAccess(request, c.id, "request_closed");
    return { request: requestView(closed) };
  });

  app.get("/:id/access", auth, async (request) => {
    const c = await realCandidate(request);
    const rows = await prisma.accessLog.findMany({ where: { candidateId: c.id }, orderBy: { at: "desc" }, take: 200 });
    return { entries: rows.map((r) => ({ actor: r.actor, action: r.action, at: r.at.toISOString() })) };
  });

  app.patch("/:id", auth, async (request) => {
    const data = parse(extraTimeBody, request.body);
    const c = await realCandidate(request);
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.candidate.updateMany({ where: { id: c.id }, data });
      if (count === 0) throw new AppError(404, "not_found", "Candidato non trovato");
      // Dopo la scrittura: l'avvio (play.ts) tiene fermo lo stesso invito, quindi una partita appena partita qui si vede
      if (await tx.session.count({ where: { candidateId: c.id, startedAt: { not: null } } })) {
        throw new AppError(409, "conflict", "La prova è già iniziata: il tempo non si può più cambiare");
      }
    });
    if (data.extraTimePct !== c.extraTimePct) await logAccess(request, c.id, "extra_time");
    return { ...createdView({ ...c, ...data }), status: candidateStatus(c, c.session) };
  });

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
    if (c.inviteExpiresAt.getTime() < Date.now() && !c.session?.startedAt) {
      throw new AppError(409, "conflict", "L'invito è scaduto");
    }
    const link = `${config.webUrl}/play/${c.inviteToken}`;
    const expires = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "Europe/Rome" }).format(c.inviteExpiresAt);
    const gameId = c.gameId ?? c.role;
    const emailSent = await sendMail({
      to: c.email,
      subject: `${c.company.name} ti invita a una prova di selezione`,
      text:
        `Ciao ${c.name},\n\n${c.company.name} ti invita a svolgere una prova di selezione sotto forma di escape room.\n\n` +
        `Durata massima: ${Math.round(roleTimeSec(gameId, c.extraTimePct) / 60)} minuti. Stanze: ${roleRoomIds(gameId).length}.\n` +
        `Si fa in una volta sola: il tempo non si ferma.\n` +
        `Serve un browser aggiornato, su computer o telefono.\n` +
        `Prima di iniziare puoi provare i comandi.\n` +
        `Il tempo non entra nel punteggio.\n` +
        `Se ti serve un adattamento o qualcosa non funziona, scrivi a chi ti ha invitato prima di iniziare.\n\n` +
        `Il punteggio è un supporto: la decisione la prende una persona.\n\n` +
        `Apri questo link per iniziare:\n${link}\n\nIl link è valido fino al ${expires}.\n\n` +
        `Se vuoi, puoi anche creare un account su ${config.webUrl}/candidate per vedere i tuoi inviti in un unico posto.\n\n` +
        `Quali dati raccoglie la prova e chi li vede: ${config.webUrl}/privacy\n`,
    });
    if (emailSent) await logAccess(request, c.id, "send");
    return { emailSent };
  });

  // Link nuovo per chi non ha iniziato: il vecchio non apre più. Non è un candidato in più, quindi non si conta nel piano
  app.post("/:id/renew", authCreate, async (request) => {
    const c = await ownCandidate((request.params as { id: string }).id, request.companyId);
    if (c.company.planStatus === "suspended") throw new AppError(403, "plan_suspended", PLAN_SUSPENDED);
    const data = { inviteToken: newInviteToken(), inviteExpiresAt: inviteExpiry() };
    // Controllo e scrittura insieme: non passa se intanto la partita è partita o il link è già cambiato
    const { count } = await prisma.candidate.updateMany({
      where: { id: c.id, companyId: request.companyId, inviteToken: c.inviteToken, OR: [{ session: { is: null } }, { session: { is: { startedAt: null } } }] },
      data,
    });
    if (count === 0) throw new AppError(409, "conflict", "L'invito non si può rinnovare: la prova è già iniziata o il link è appena cambiato. Aggiorna la pagina.");
    await logAccess(request, c.id, "renew");
    return createdView({ ...c, ...data });
  });

  app.delete("/:id", auth, async (request, reply) => {
    const { id } = request.params as { id: string };
    const candidate = await prisma.candidate.findUnique({ where: { id } });
    if (!candidate) throw new AppError(404, "not_found", "Candidato non trovato");
    if (candidate.companyId !== request.companyId) throw new AppError(403, "forbidden", "Candidato di un'altra azienda");
    const tokenHash = createHash("sha256").update(candidate.inviteToken).digest("hex");
    await prisma.$transaction([
      prisma.deletedInvite.upsert({ where: { tokenHash }, create: { tokenHash }, update: {} }),
      prisma.candidate.deleteMany({ where: { id, companyId: request.companyId } }),
    ]);
    return reply.status(204).send();
  });
}
