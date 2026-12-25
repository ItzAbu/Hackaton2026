// Rotte del candidato (/api/play/:token/...): nessun account, basta il token d'invito.
// Contratto v2: 5 stanze del ruolo sbloccate in ordine, enigmi estratti a caso, linguaggio, pausa.
import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { RoomState, Session } from "@prisma/client";
import { z } from "zod";
import { isClosed } from "../auth/password.js";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { eventsLimit, isValidInviteToken, playLimit } from "../middleware/rate-limit.js";
import { ingestEvents } from "../telemetry/ingest.js";
import {
  LANGUAGES,
  ROLES,
  evaluateAnswer,
  getHints,
  getRoom,
  gameRole,
  isLanguage,
  isKnownRole,
  pickPuzzleIds,
  roleRoomIds,
  roomSummaryBase,
  toPublicRoom,
} from "../rooms/catalog.js";
import type { Room } from "../rooms/types.js";
import { englishPlay, englishRoom, hasEnglish, toEnglish } from "../rooms/demo/en.js";
import { CONSENT_TEXT, CONSENT_TEXT_EN, CONSENT_VERSION, coversV3Data } from "../services/consent.js";
import {
  closeRoom,
  currentRoomId,
  endPause,
  finishIfAllClosed,
  initialRoomRows,
  isLegacySession,
  isPaused,
  parsePuzzleIds,
  pauseLeftSec,
  pauseUsedMs,
  refreshGame,
  roleRooms,
  roomTimeSec,
  shownRemainingSec,
  sortRooms,
} from "../services/game.js";
import { byNewest, openRequest, requestBody, requestView } from "../services/requests.js";
import { candidateStatus, closeIfTimedOut, durationSec, loadInvite, type LoadedInvite } from "../services/session.js";
import { sessionDetail } from "../services/detail.js";
import { DEMO_COMPANY_NAME, DEMO_DOMAIN, isDemo } from "./demo.js";

const consentBody = z.object({ accepted: z.literal(true), version: z.string() });
const startBody = z.object({ language: z.string().max(40).optional() });

/** Ruolo del candidato (default sviluppatore per righe senza ruolo valido). */
const roleOf = (c: { role: string }) => (isKnownRole(c.role) ? c.role : "sviluppatore");
/**
 * Gioco (stanze ed enigmi) di una partita non ancora iniziata: quello composto dall'azienda, copiato nell'invito,
 * altrimenti quello del ruolo; le demo hanno le loro stanze.
 */
export const gameOf = (c: { email: string; role: string; gameId: string | null; company: { email: string } }): string =>
  c.gameId ??
  (isDemo(c) ? `demo-${roleOf(c)}` : roleOf(c));
const answerBody = z.object({ puzzleId: z.string().min(1).max(50), answer: z.unknown() });
const eventsBody = z.object({ sessionId: z.string().min(1).max(100), events: z.array(z.unknown()).min(1) });
const vote = z.number().int().min(1).max(5);
const feedbackBody = z.object({ clarity: vote, difficulty: vote, controls: vote }).strict();
const hintBody = z.object({ puzzleId: z.string().min(1).max(50) });

/** Numero casuale in [0, 1) da sorgente crittografica (estrazione degli enigmi non prevedibile). */
const cryptoRandom = () => randomBytes(4).readUInt32BE(0) / 2 ** 32;

interface Ctx {
  candidate: LoadedInvite;
  session: Session | null;
  rooms: RoomState[];
}

// Carica l'invito e aggiorna lo stato in base all'ora (stanze scadute, pausa esaurita, fine partita)
async function load(token: string): Promise<Ctx> {
  const candidate = await loadInvite(prisma, token);
  // Copia dell'elenco non più valida (stanza tolta dal catalogo): meglio dirlo che far giocare altre stanze
  if (!candidate.session?.startedAt && !gameRole(gameOf(candidate))) {
    throw new AppError(410, "invite_expired", "Il gioco di questo invito non è più disponibile: chiedi un nuovo invito all'azienda");
  }
  if (!candidate.session) return { candidate, session: null, rooms: [] };
  if (isLegacySession(candidate.session)) {
    return { candidate, session: await closeIfTimedOut(prisma, candidate.session), rooms: [] };
  }
  const { session, rooms } = await refreshGame(prisma, candidate.session);
  return { candidate, session, rooms };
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

/** Stanza del ruolo e suo stato nella partita; 404 se non è una stanza della partita. */
function roomOf(ctx: Ctx, roomId: string): { room: Room; rs: RoomState } {
  const rs = ctx.rooms.find((r) => r.roomId === roomId);
  const room = getRoom(roomId);
  if (!rs || !room) throw new AppError(404, "not_found", "Stanza non trovata");
  return { room, rs };
}

/** Stanza giocabile (available o playing): bloccata -> 409 room_locked, chiusa -> 410 room_closed. */
function playable(ctx: Ctx, roomId: string): { session: Session; room: Room; rs: RoomState } {
  const session = requireStarted(ctx);
  const { room, rs } = roomOf(ctx, roomId);
  if (session.finishedAt) throw new AppError(410, "session_closed", "La partita è già finita");
  if (rs.status === "locked") throw new AppError(409, "room_locked", "Stanza ancora bloccata");
  if (rs.status === "solved" || rs.status === "timeout") throw new AppError(410, "room_closed", "Stanza chiusa");
  return { session, room, rs };
}

/** Stanza già aperta (cronometro partito) e partita non in pausa. */
function requirePlaying(rs: RoomState) {
  if (rs.status !== "playing") throw new AppError(409, "conflict", "Stanza non ancora aperta");
}

function roomSummaries(rooms: RoomState[], roleId: string, extraTimePct: number) {
  return roleRoomIds(roleId).map((id, i) => {
    const rs = rooms.find((r) => r.roomId === id);
    return { ...roomSummaryBase(getRoom(id)!), timeLimitSec: roomTimeSec(id, extraTimePct), status: rs?.status ?? (i === 0 ? "available" : "locked") };
  });
}

function puzzleOfRoom(rs: RoomState, puzzleId: string) {
  if (!parsePuzzleIds(rs).includes(puzzleId)) throw new AppError(404, "not_found", "Enigma non trovato");
}

export async function playRoutes(app: FastifyInstance) {
  const cfg = { config: { rateLimit: playLimit } };

  app.get("/:token", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const ctx = await load(token);
    const { candidate, session } = ctx;
    const status = candidateStatus(candidate, session);
    // a partita iniziata vale il gioco salvato (le demo già avviate restano sulle stanze di prima)
    const gameId = session?.startedAt && !isLegacySession(session) ? session.roomId : gameOf(candidate);
    const rooms = roomSummaries(ctx.rooms, gameId, candidate.extraTimePct);
    const role = ROLES[roleOf(candidate)];
    const english = hasEnglish(gameId);
    return {
      candidateName: candidate.name,
      companyName: candidate.email.endsWith(DEMO_DOMAIN) ? DEMO_COMPANY_NAME : candidate.company.name,
      status,
      role,
      rooms,
      languages: role.usesLanguages ? LANGUAGES : [],
      consent: { version: CONSENT_VERSION, text: CONSENT_TEXT, ...(english && { en: CONSENT_TEXT_EN }) },
      ...(english && { en: englishPlay(role, rooms) }),
      ...(status === "playing" && session && !isLegacySession(session)
        ? { session: { sessionId: session.id, currentRoomId: currentRoomId(ctx.rooms, session.roomId), ...(session.language ? { language: session.language } : {}) } }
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
      try {
        await prisma.session.create({
          data: {
            candidateId: candidate.id,
            roomId: candidate.gameId ?? roleOf(candidate),
            consentVersion: CONSENT_VERSION,
            consentedAt: new Date(),
          },
        });
      } catch {
        // richiesta doppia in parallelo: la sessione esiste già, non è un errore
        const again = await prisma.session.findUnique({ where: { candidateId: candidate.id } });
        if (!again) throw new AppError(500, "internal_error", "Errore interno");
      }
    } else {
      // Nuovo consenso prima dell'avvio: vale l'ultimo dato
      await prisma.session.updateMany({
        where: { id: session.id, startedAt: null },
        data: { consentVersion: CONSENT_VERSION, consentedAt: new Date() },
      });
    }
    return reply.status(204).send();
  });

  app.post("/:token/start", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const ctx = await load(token);
    let session = requireSession(ctx);
    if (session.finishedAt) throw new AppError(410, "session_closed", "La partita è già finita");
    if (!session.startedAt) {
      const body = parse(startBody, request.body ?? {});
      const gameId = gameOf(ctx.candidate);
      const { usesLanguages } = ROLES[gameRole(gameId)!];
      const language = usesLanguages ? body.language : null;
      if (usesLanguages && !isLanguage(language)) throw new AppError(400, "validation_error", "Campo non valido: language (linguaggio non disponibile)");
      const sessionId = session.id;
      await prisma.$transaction(async (tx) => {
        // Le sessioni con consenso dato prima della v2 (roomId dev-1) passano alle stanze del gioco del candidato
        // Il link deve essere ancora quello: un rinnovo nel frattempo lo ha spento. La scrittura (a vuoto) tiene fermo
        // l'invito: il tempo in più copiato qui è quello che l'azienda vede, anche se lo cambia in questo momento
        const [invite] = await tx.candidate.updateManyAndReturn({
          where: { id: ctx.candidate.id, inviteToken: token },
          data: { inviteToken: token },
          select: { extraTimePct: true },
        });
        if (!invite) return;
        const r = await tx.session.updateMany({
          where: { id: sessionId, startedAt: null },
          data: { startedAt: new Date(), language, roomId: gameId, extraTimePct: invite.extraTimePct },
        });
        if (r.count === 1) {
          await tx.puzzleState.deleteMany({ where: { sessionId } });
          await tx.roomState.createMany({ data: initialRoomRows(sessionId, gameId) });
        }
      });
      session = (await prisma.session.findUnique({ where: { id: sessionId } })) ?? session;
      if (!session.startedAt) throw new AppError(404, "not_found", "Invito non trovato");
    }
    if (isLegacySession(session)) throw new AppError(410, "session_closed", "Questa partita usa una versione precedente del gioco");
    const rooms = await prisma.roomState.findMany({ where: { sessionId: session.id } });
    return { sessionId: session.id, startedAt: session.startedAt!.toISOString(), currentRoomId: currentRoomId(rooms, session.roomId) };
  });

  app.get("/:token/rooms/:roomId", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const ctx = await load(token);
    let { session, room, rs } = playable(ctx, roomId);
    if (rs.status === "available") {
      // Prima apertura: si estraggono gli enigmi e parte il cronometro della stanza
      const puzzleIds = pickPuzzleIds(roomId, cryptoRandom);
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        const r = await tx.roomState.updateMany({
          where: { id: rs.id, status: "available" },
          data: {
            status: "playing",
            startedAt: now,
            puzzleIds: JSON.stringify(puzzleIds),
            pauseAtStartSec: Math.floor(pauseUsedMs(session, now) / 1000),
          },
        });
        if (r.count === 1) {
          await tx.puzzleState.createMany({ data: puzzleIds.map((puzzleId) => ({ sessionId: session.id, puzzleId })) });
        }
      });
      rs = (await prisma.roomState.findUnique({ where: { id: rs.id } })) ?? rs;
      session = (await prisma.session.findUnique({ where: { id: session.id } })) ?? session;
    }
    const puzzleIds = parsePuzzleIds(rs);
    const states = await prisma.puzzleState.findMany({ where: { sessionId: session.id, puzzleId: { in: puzzleIds } } });
    const view = {
      ...toPublicRoom(room, {
        puzzleIds,
        language: session.language,
        states,
        remainingSec: shownRemainingSec(rs, session),
        paused: isPaused(session),
        pauseLeftSec: pauseLeftSec(session),
      }),
      timeLimitSec: roomTimeSec(roomId, session.extraTimePct),
    };
    return hasEnglish(session.roomId) ? { ...view, en: englishRoom(view) } : view;
  });

  app.post("/:token/rooms/:roomId/answers", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const body = parse(answerBody, request.body);
    const ctx = await load(token);
    const { session, rs } = playable(ctx, roomId);
    if (isPaused(session)) throw new AppError(409, "conflict", "Partita in pausa");
    requirePlaying(rs);
    puzzleOfRoom(rs, body.puzzleId);
    const check = evaluateAnswer(body.puzzleId, body.answer, session.language);
    if (!check.valid) throw new AppError(400, "validation_error", "Campo non valido: answer (formato errato per questo enigma)");
    const puzzleIds = parsePuzzleIds(rs);

    return prisma.$transaction(async (tx) => {
      const state = await tx.puzzleState.findUnique({
        where: { sessionId_puzzleId: { sessionId: session.id, puzzleId: body.puzzleId } },
      });
      if (!state) throw new AppError(404, "not_found", "Enigma non trovato");
      if (state.solvedAt) throw new AppError(409, "conflict", "Enigma già risolto");
      const now = new Date();
      if (state.lastAnswerAt && now.getTime() - state.lastAnswerAt.getTime() < 1000) {
        throw new AppError(429, "rate_limited", "Attendi almeno un secondo tra due risposte", { "Retry-After": "1" });
      }
      const attempts = state.attempts + 1;
      // Aggiornamento condizionale: due risposte in parallelo non contano due volte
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
      // Si salva solo l'esito, mai il contenuto della risposta (né il codice inviato)
      await tx.answer.create({ data: { sessionId: session.id, puzzleId: body.puzzleId, attempt: attempts, correct: check.correct } });
      const solvedCount = await tx.puzzleState.count({
        where: { sessionId: session.id, puzzleId: { in: puzzleIds }, solvedAt: { not: null } },
      });
      const roomSolved = solvedCount === puzzleIds.length;
      let nextRoomId: string | null = null;
      if (roomSolved) {
        nextRoomId = (await closeRoom(tx, session, roomId, "solved", now)).nextRoomId;
        const rooms = sortRooms(await tx.roomState.findMany({ where: { sessionId: session.id } }), session.roomId);
        await finishIfAllClosed(tx, session, rooms);
      }
      return {
        correct: check.correct,
        attempts,
        puzzleSolved: check.correct,
        solvedCount,
        totalPuzzles: puzzleIds.length,
        roomSolved,
        nextRoomId,
      };
    });
  });

  app.post("/:token/rooms/:roomId/hint", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const body = parse(hintBody, request.body);
    const ctx = await load(token);
    const { session, room, rs } = playable(ctx, roomId);
    if (isPaused(session)) throw new AppError(409, "conflict", "Partita in pausa");
    requirePlaying(rs);
    puzzleOfRoom(rs, body.puzzleId);
    const hints = getHints(body.puzzleId, session.language);
    return prisma.$transaction(async (tx) => {
      const state = await tx.puzzleState.findUnique({
        where: { sessionId_puzzleId: { sessionId: session.id, puzzleId: body.puzzleId } },
      });
      if (!state) throw new AppError(404, "not_found", "Enigma non trovato");
      if (state.solvedAt) throw new AppError(409, "conflict", "Enigma già risolto");
      if (state.hintsUsed >= hints.length) throw new AppError(409, "conflict", "Aiuti finiti");
      const hint = hints[state.hintsUsed]!;
      const upd = await tx.puzzleState.updateMany({
        where: { id: state.id, hintsUsed: state.hintsUsed, solvedAt: null },
        data: { hintsUsed: state.hintsUsed + 1 },
      });
      if (upd.count === 0) throw new AppError(409, "conflict", "Aiuto già in elaborazione, riprova");
      await tx.hintUse.create({
        data: { sessionId: session.id, puzzleId: body.puzzleId, hintNumber: state.hintsUsed + 1 },
      });
      return { hint, ...(hasEnglish(session.roomId) && { en: toEnglish(hint, room.role) }), hintNumber: state.hintsUsed + 1, hintsLeft: hints.length - state.hintsUsed - 1 };
    });
  });

  app.post("/:token/rooms/:roomId/pause", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const ctx = await load(token);
    const { session, rs } = playable(ctx, roomId);
    requirePlaying(rs);
    if (session.pausedAt) throw new AppError(409, "conflict", "Partita già in pausa");
    if (pauseLeftSec(session) === 0) throw new AppError(409, "conflict", "Pausa esaurita");
    const now = new Date();
    const r = await prisma.session.updateMany({
      where: { id: session.id, pausedAt: null, finishedAt: null },
      data: { pausedAt: now, pauseCount: { increment: 1 } },
    });
    if (r.count === 0) throw new AppError(409, "conflict", "Partita già in pausa");
    const paused = { ...session, pausedAt: now };
    return { remainingSec: shownRemainingSec(rs, paused, now), pauseLeftSec: pauseLeftSec(paused, now) };
  });

  app.post("/:token/rooms/:roomId/resume", cfg, async (request) => {
    const { token, roomId } = request.params as { token: string; roomId: string };
    const ctx = await load(token);
    const { session, rs } = playable(ctx, roomId);
    if (!session.pausedAt) throw new AppError(409, "conflict", "Partita non in pausa");
    const now = new Date();
    const resumed = await endPause(prisma, session, now);
    return { remainingSec: shownRemainingSec(rs, resumed, now), pauseLeftSec: pauseLeftSec(resumed, now) };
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
    // roomId degli eventi: una delle stanze del gioco (o dev-1 per le partite vecchie)
    const rooms = isLegacySession(session) ? [getRoom(session.roomId)].filter((r): r is Room => !!r) : roleRooms(session.roomId);
    return ingestEvents(prisma, session.id, body.events, rooms);
  });

  // Questionario facoltativo: una volta sola, non entra nel punteggio e l'azienda non lo riceve mai
  app.post("/:token/feedback", cfg, async (request, reply) => {
    const { token } = request.params as { token: string };
    const body = parse(feedbackBody, request.body);
    const session = requireSession(await load(token));
    if (!coversV3Data(session.consentVersion)) {
      throw new AppError(403, "consent_required", "Il consenso dato non comprende il questionario");
    }
    if (!session.finishedAt) throw new AppError(409, "conflict", "La partita non è finita");
    try {
      await prisma.feedback.create({ data: { sessionId: session.id, ...body } });
    } catch (err) {
      // La chiave unica sulla sessione fa passare un solo invio anche se sono contemporanei
      if ((err as { code?: string }).code !== "P2002") throw err;
      throw new AppError(409, "conflict", "Questionario già inviato");
    }
    return reply.status(204).send();
  });

  // Che cosa vedrebbe l'azienda: solo a fine demo. Per ogni altro invito 404: il candidato vero non vede mai il risultato
  app.get("/:token/report", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const c = isValidInviteToken(token) && (await prisma.candidate.findUnique({ where: { inviteToken: token }, include: { company: true, session: true } }));
    const session = c && isDemo(c) && c.session ? await closeIfTimedOut(prisma, c.session) : null;
    if (!c || !session?.finishedAt) throw new AppError(404, "not_found", "Report non disponibile");
    const { res, puzzles, score, timeLimitSec, states } = await sessionDetail(session);
    return {
      role: roleOf(c),
      timeLimitSec,
      durationSec: durationSec(session),
      rooms: res.rooms,
      // Un campo alla volta: titoli e statistiche degli enigmi restano fuori
      puzzles: puzzles.map((p) => ({
        puzzleId: p.puzzleId,
        roomId: p.roomId,
        solvedAt: states.find((s) => s.puzzleId === p.puzzleId)?.solvedAt?.toISOString() ?? null,
        points: p.points,
        maxPoints: p.maxPoints,
      })),
      score,
    };
  });

  // I propri dati si chiedono sempre: anche con invito scaduto, azienda chiusa o gioco tolto
  async function forRequests(request: FastifyRequest) {
    const candidate = await loadInvite(prisma, (request.params as { token: string }).token, true);
    if (candidate.email.endsWith(DEMO_DOMAIN)) throw new AppError(409, "conflict", "Nelle partite di prova non si possono fare richieste");
    if (!candidate.session) throw new AppError(403, "consent_required", "Serve prima il consenso");
    return { candidate, session: await closeIfTimedOut(prisma, candidate.session) };
  }

  app.get("/:token/requests", cfg, async (request) => {
    const { candidate } = await forRequests(request);
    // Ad azienda chiusa le richieste le segue chi gestisce la piattaforma
    const companyName = isClosed(candidate.company) ? "SkillEscape" : candidate.company.name;
    return { companyName, requests: (await prisma.candidateRequest.findMany({ where: { candidateId: candidate.id }, ...byNewest })).map(requestView) };
  });

  app.post("/:token/requests", cfg, async (request, reply) => {
    const { kind } = parse(requestBody, request.body);
    const { candidate, session } = await forRequests(request);
    const res = await openRequest(candidate, session, kind);
    return reply.status(res.created ? 201 : 200).send({ request: res.request });
  });

  app.post("/:token/finish", cfg, async (request) => {
    const { token } = request.params as { token: string };
    const ctx = await load(token);
    let session = requireStarted(ctx);
    if (!session.finishedAt) {
      const now = new Date();
      session = await endPause(prisma, session, now);
      await prisma.session.updateMany({
        where: { id: session.id, finishedAt: null },
        data: { finishedAt: now, endReason: "finished" },
      });
      session = (await prisma.session.findUnique({ where: { id: session.id } })) ?? session;
    }
    const solvedCount = await prisma.puzzleState.count({ where: { sessionId: session.id, solvedAt: { not: null } } });
    let roomsSolved: number;
    let roomsTotal: number;
    let total: number;
    if (isLegacySession(session)) {
      const room = getRoom(session.roomId);
      total = room?.puzzles.length ?? 0;
      roomsTotal = 1;
      roomsSolved = total > 0 && solvedCount === total ? 1 : 0;
    } else {
      const rooms = await prisma.roomState.findMany({ where: { sessionId: session.id } });
      roomsTotal = roleRoomIds(session.roomId).length;
      roomsSolved = rooms.filter((r) => r.status === "solved").length;
      total = roleRoomIds(session.roomId).reduce((n, id) => n + roomSummaryBase(getRoom(id)!).puzzleCount, 0);
    }
    const firstName = ctx.candidate.name.trim().split(/\s+/)[0];
    return {
      roomsSolved,
      roomsTotal,
      solvedCount,
      totalPuzzles: total,
      durationSec: durationSec(session) ?? 0,
      message:
        `Grazie ${firstName}! Hai risolto ${solvedCount} ${solvedCount === 1 ? "enigma" : "enigmi"} su ${total} ` +
        `in ${roomsSolved} ${roomsSolved === 1 ? "stanza" : "stanze"} su ${roomsTotal}. ` +
        `${ctx.candidate.email.endsWith(DEMO_DOMAIN) ? DEMO_COMPANY_NAME : ctx.candidate.company.name} riceve il risultato e decide una persona. ` +
        "Per spiegazioni scrivi a chi ti ha mandato l'invito.",
    };
  });
}
