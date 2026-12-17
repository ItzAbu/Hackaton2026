// Rotte del candidato (/api/play/:token/...): nessun account, basta il token d'invito
import type { FastifyInstance } from "fastify";
import type { Session } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { eventsLimit, playLimit } from "../middleware/rate-limit.js";
import { ingestEvents } from "../telemetry/ingest.js";
import { DEFAULT_ROOM_ID, getRoom } from "../rooms/catalog.js";
import { toPublicRoom } from "../rooms/public.js";
import { checkAnswer } from "../scoring/check.js";
import { CONSENT_TEXT, CONSENT_VERSION } from "../services/consent.js";
import {
  candidateStatus,
  closeIfTimedOut,
  durationSec,
  loadInvite,
  remainingSec,
  type LoadedInvite,
} from "../services/session.js";

const consentBody = z.object({ accepted: z.literal(true), version: z.string() });
const answerBody = z.object({ puzzleId: z.string().min(1).max(50), answer: z.unknown() });
const eventsBody = z.object({ sessionId: z.string().min(1).max(100), events: z.array(z.unknown()).min(1) });
const hintBody = z.object({ puzzleId: z.string().min(1).max(50) });

interface Ctx {
  candidate: LoadedInvite;
  session: Session | null;
}

// Carica l'invito e chiude la sessione se il tempo è scaduto
async function load(token: string): Promise<Ctx> {
  const candidate = await loadInvite(prisma, token);
  const session = candidate.session ? await closeIfTimedOut(prisma, candidate.session) : null;
  return { candidate, session };
}

function requireSession(ctx: Ctx): Session {
  if (!ctx.session) throw new AppError(403, "consent_required", "Serve prima il consenso");
  return ctx.session;
}

function requireStarted(ctx: Ctx): Session {
  const s = requireSession(ctx);
  if (!s.startedAt) throw new AppError(409, "conflict", "La partita non è ancora iniziata");
  return s;
}

function requireOpen(ctx: Ctx): Session {
  const s = requireStarted(ctx);
  if (s.finishedAt) throw new AppError(410, "session_closed", "La partita è già finita");
  return s;
}

function roomFor(session: Session, roomId: string) {
  const room = getRoom(session.roomId);
  if (!room || roomId !== session.roomId) throw new AppError(404, "not_found", "Stanza non trovata");
  return room;
}

export async function playRoutes(app: FastifyInstance) {
  const cfg = { config: { rateLimit: playLimit } };

  app.get("/:token", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const { candidate, session } = await load(token);
    const room = getRoom(session?.roomId ?? DEFAULT_ROOM_ID)!;
    const status = candidateStatus(candidate, session);
    return {
      candidateName: candidate.name,
      companyName: candidate.company.name,
      status,
      room: { id: room.id, title: room.title, timeLimitSec: room.timeLimitSec, puzzleCount: room.puzzles.length },
      consent: { version: CONSENT_VERSION, text: CONSENT_TEXT },
      ...(status === "playing" && session
        ? { session: { sessionId: session.id, remainingSec: remainingSec(session, room) } }
        : {}),
    };
  });

  app.post("/:token/consent", cfg, async (request, reply) => {
    const { token } = request.params as { token: string };
    const body = parse(consentBody, request.body);
    if (body.version !== CONSENT_VERSION) {
      throw new AppError(400, "validation_error", "Campo non valido: version (versione dell'informativa non corrente)");
    }
    const { candidate, session } = await load(token);
    if (session?.startedAt) throw new AppError(409, "conflict", "La partita è già iniziata");
    if (!session) {
      const room = getRoom(DEFAULT_ROOM_ID)!;
      try {
        await prisma.session.create({
          data: {
            candidateId: candidate.id,
            roomId: room.id,
            consentVersion: CONSENT_VERSION,
            consentedAt: new Date(),
            puzzles: { create: room.puzzles.map((p) => ({ puzzleId: p.id })) },
          },
        });
      } catch {
        // richiesta doppia in parallelo: la sessione esiste già, non è un errore
        const again = await prisma.session.findUnique({ where: { candidateId: candidate.id } });
        if (!again) throw new AppError(500, "internal_error", "Errore interno");
      }
    }
    return reply.status(204).send();
  });

  app.post("/:token/start", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const ctx = await load(token);
    let session = requireSession(ctx);
    if (session.finishedAt) throw new AppError(410, "session_closed", "La partita è già finita");
    const room = getRoom(session.roomId)!;
    if (!session.startedAt) {
      const now = new Date();
      const r = await prisma.session.updateMany({
        where: { id: session.id, startedAt: null },
        data: { startedAt: now },
      });
      session = (await prisma.session.findUnique({ where: { id: session.id } })) ?? session;
      void r;
    }
    return {
      sessionId: session.id,
      startedAt: session.startedAt!.toISOString(),
      timeLimitSec: room.timeLimitSec,
      remainingSec: remainingSec(session, room),
    };
  });

  app.get("/:token/rooms/:roomId", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const ctx = await load(token);
    const session = requireStarted(ctx);
    const room = roomFor(session, roomId);
    if (session.finishedAt) throw new AppError(410, "session_closed", "La partita è già finita");
    const states = await prisma.puzzleState.findMany({ where: { sessionId: session.id } });
    return toPublicRoom(room, states, remainingSec(session, room));
  });

  app.post("/:token/rooms/:roomId/answers", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const body = parse(answerBody, request.body);
    const ctx = await load(token);
    const session = requireOpen(ctx);
    const room = roomFor(session, roomId);
    const puzzle = room.puzzles.find((p) => p.id === body.puzzleId);
    if (!puzzle) throw new AppError(404, "not_found", "Enigma non trovato");
    const check = checkAnswer(puzzle, body.answer);
    if (!check.valid) throw new AppError(400, "validation_error", "Campo non valido: answer (formato errato per questo enigma)");

    return prisma.$transaction(async (tx) => {
      const state = await tx.puzzleState.findUnique({
        where: { sessionId_puzzleId: { sessionId: session.id, puzzleId: puzzle.id } },
      });
      if (!state) throw new AppError(404, "not_found", "Enigma non trovato");
      if (state.solvedAt) throw new AppError(409, "conflict", "Enigma già risolto");
      const now = new Date();
      if (state.lastAnswerAt && now.getTime() - state.lastAnswerAt.getTime() < 1000) {
        throw new AppError(429, "rate_limited", "Attendi almeno un secondo tra due risposte", { "Retry-After": "1" });
      }
      const attempts = state.attempts + 1;
      const upd = await tx.puzzleState.updateMany({
        where: { id: state.id, attempts: state.attempts, solvedAt: null },
        data: {
          attempts,
          wrongAttempts: check.correct ? state.wrongAttempts : state.wrongAttempts + 1,
          lastAnswerAt: now,
          solvedAt: check.correct ? now : null,
        },
      });
      if (upd.count === 0) {
        throw new AppError(429, "rate_limited", "Risposta già in elaborazione, riprova", { "Retry-After": "1" });
      }
      // Si salva solo l'esito, mai il contenuto della risposta
      await tx.answer.create({ data: { sessionId: session.id, puzzleId: puzzle.id, attempt: attempts, correct: check.correct } });
      const solvedCount = await tx.puzzleState.count({ where: { sessionId: session.id, solvedAt: { not: null } } });
      return {
        correct: check.correct,
        attempts,
        puzzleSolved: check.correct,
        solvedCount,
        totalPuzzles: room.puzzles.length,
        roomSolved: solvedCount === room.puzzles.length,
      };
    });
  });

  app.post("/:token/rooms/:roomId/hint", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const body = parse(hintBody, request.body);
    const ctx = await load(token);
    const session = requireOpen(ctx);
    const room = roomFor(session, roomId);
    const puzzle = room.puzzles.find((p) => p.id === body.puzzleId);
    if (!puzzle) throw new AppError(404, "not_found", "Enigma non trovato");
    return prisma.$transaction(async (tx) => {
      const state = await tx.puzzleState.findUnique({
        where: { sessionId_puzzleId: { sessionId: session.id, puzzleId: puzzle.id } },
      });
      if (!state) throw new AppError(404, "not_found", "Enigma non trovato");
      if (state.solvedAt) throw new AppError(409, "conflict", "Enigma già risolto");
      if (state.hintsUsed >= puzzle.hints.length) throw new AppError(409, "conflict", "Aiuti finiti");
      const hint = puzzle.hints[state.hintsUsed]!;
      const upd = await tx.puzzleState.updateMany({
        where: { id: state.id, hintsUsed: state.hintsUsed, solvedAt: null },
        data: { hintsUsed: state.hintsUsed + 1 },
      });
      if (upd.count === 0) throw new AppError(409, "conflict", "Aiuto già in elaborazione, riprova");
      await tx.hintUse.create({
        data: { sessionId: session.id, puzzleId: puzzle.id, hintNumber: state.hintsUsed + 1 },
      });
      return { hint, hintNumber: state.hintsUsed + 1, hintsLeft: puzzle.hints.length - state.hintsUsed - 1 };
    });
  });

  app.post("/:token/events", { config: { rateLimit: eventsLimit }, bodyLimit: 65536 }, async (request) => {
    const { token } = request.params as { token: string };
    const body = parse(eventsBody, request.body);
    if (body.events.length > 100) throw new AppError(413, "too_many_events", "Troppi eventi in una chiamata");
    const ctx = await load(token);
    const session = requireStarted(ctx);
    if (body.sessionId !== session.id) {
      throw new AppError(400, "validation_error", "Campo non valido: sessionId (non corrisponde alla sessione)");
    }
    if (session.finishedAt && Date.now() - session.finishedAt.getTime() > 60_000) {
      throw new AppError(410, "session_closed", "La partita è chiusa da troppo tempo");
    }
    return ingestEvents(prisma, session.id, body.events, getRoom(session.roomId));
  });

  app.post("/:token/finish", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const ctx = await load(token);
    let session = requireStarted(ctx);
    const room = getRoom(session.roomId)!;
    if (!session.finishedAt) {
      await prisma.session.updateMany({
        where: { id: session.id, finishedAt: null },
        data: { finishedAt: new Date(), endReason: "finished" },
      });
      session = (await prisma.session.findUnique({ where: { id: session.id } })) ?? session;
    }
    const solvedCount = await prisma.puzzleState.count({ where: { sessionId: session.id, solvedAt: { not: null } } });
    const total = room.puzzles.length;
    const firstName = ctx.candidate.name.trim().split(/\s+/)[0];
    return {
      solvedCount,
      totalPuzzles: total,
      durationSec: durationSec(session) ?? 0,
      message: `Grazie ${firstName}! Hai risolto ${solvedCount} ${solvedCount === 1 ? "enigma" : "enigmi"} su ${total}. L'azienda ti contatterà.`,
    };
  });
}
