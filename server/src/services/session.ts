// Logica di sessione: stato del candidato, scadenza del tempo (misurato dal server), caricamento invito
import { createHash } from "node:crypto";
import type { Candidate, Company, Session } from "@prisma/client";
import { isClosed } from "../auth/password.js";
import { prisma, type Db } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { isValidInviteToken } from "../middleware/rate-limit.js";
import { getRoom } from "../rooms/catalog.js";
import type { Room } from "../rooms/types.js";
import { isLegacySession, refreshGame, roomTimeSec } from "./game.js";

export type CandidateStatus = "invited" | "consented" | "playing" | "finished" | "expired";

export function candidateStatus(_candidate: unknown, session: Session | null): CandidateStatus {
  if (!session) return "invited";
  if (session.finishedAt) return session.endReason === "timeout" ? "expired" : "finished";
  if (session.startedAt) return "playing";
  return "consented";
}

export function remainingSec(session: Session, room: Room, now = new Date()): number {
  const limit = roomTimeSec(room.id, session.extraTimePct);
  if (!session.startedAt) return limit;
  if (session.finishedAt) return 0;
  const left = limit - (now.getTime() - session.startedAt.getTime()) / 1000;
  return Math.max(0, Math.ceil(left));
}

// Chiude la sessione se il tempo è scaduto; da chiamare a ogni richiesta del candidato
// Partite v2: aggiorna stanze, pausa e fine partita (services/game.ts).
export async function closeIfTimedOut(db: Db, session: Session, now = new Date()): Promise<Session> {
  if (!session.startedAt || session.finishedAt) return session;
  if (!isLegacySession(session)) return (await refreshGame(db, session, now)).session;
  const room = getRoom(session.roomId);
  if (!room) return session;
  const deadline = session.startedAt.getTime() + roomTimeSec(room.id, session.extraTimePct) * 1000;
  if (now.getTime() <= deadline) return session;
  const result = await db.session.updateMany({
    where: { id: session.id, finishedAt: null },
    data: { finishedAt: new Date(deadline), endReason: "timeout" },
  });
  if (result.count === 0) {
    return (await db.session.findUnique({ where: { id: session.id } })) ?? session;
  }
  return { ...session, finishedAt: new Date(deadline), endReason: "timeout" };
}

// Chiude in blocco le sessioni scadute: selezione in memoria, una sola transazione per aggiornarle
export async function closeExpiredSessions(
  client: { session: Db["session"]; $transaction: (ops: any[]) => Promise<unknown> },
  sessions: Session[],
  now = new Date(),
): Promise<Map<string, Session>> {
  const closed = new Map<string, Session>();
  const ops: unknown[] = [];
  const pending: Session[] = [];
  for (const s of sessions) {
    if (!s.startedAt || s.finishedAt) continue;
    if (!isLegacySession(s)) {
      // Partite v2: lo stato dipende dalle stanze, si aggiorna una sessione aperta alla volta
      const fresh = (await refreshGame(client as unknown as Db, s, now)).session;
      if (fresh.finishedAt) closed.set(s.id, fresh);
      continue;
    }
    const room = getRoom(s.roomId);
    if (!room) continue;
    const deadline = s.startedAt.getTime() + roomTimeSec(room.id, s.extraTimePct) * 1000;
    if (now.getTime() <= deadline) continue;
    const finishedAt = new Date(deadline);
    ops.push(client.session.updateMany({ where: { id: s.id, finishedAt: null }, data: { finishedAt, endReason: "timeout" } }));
    pending.push({ ...s, finishedAt, endReason: "timeout" });
  }
  if (ops.length > 0) {
    await client.$transaction(ops);
    for (const s of pending) closed.set(s.id, s);
  }
  return closed;
}

export type LoadedInvite = Candidate & { company: Company; session: Session | null };

/** `anytime`: anche con invito scaduto o azienda chiusa, per chi vuole vedere o cancellare i propri dati. */
export async function loadInvite(db: Db, token: string, anytime = false): Promise<LoadedInvite> {
  if (!isValidInviteToken(token)) throw new AppError(404, "not_found", "Invito non trovato");
  const candidate = await db.candidate.findUnique({
    where: { inviteToken: token },
    include: { company: true, session: true },
  });
  if (!candidate) {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const deleted = await db.deletedInvite.findUnique({ where: { tokenHash } });
    if (deleted) throw new AppError(410, "invite_expired", "I dati di questo invito sono stati cancellati");
    throw new AppError(404, "not_found", "Invito non trovato");
  }
  if (anytime) return candidate;
  if (candidate.inviteExpiresAt.getTime() < Date.now() && !candidate.session?.startedAt) {
    throw new AppError(410, "invite_expired", "L'invito è scaduto");
  }
  // 403 e non 410: il gioco mostra questo messaggio, mentre per un 410 ha un testo suo. Una partita già iniziata può finire
  if (isClosed(candidate.company) && !candidate.session?.startedAt) {
    throw new AppError(403, "company_closed", "L'azienda che ti ha invitato non è più attiva su SkillEscape: questa prova non si può più iniziare");
  }
  return candidate;
}

export function durationSec(session: Session): number | null {
  if (!session.startedAt || !session.finishedAt) return null;
  return Math.round((session.finishedAt.getTime() - session.startedAt.getTime()) / 1000);
}

/** Cancella il candidato con tutti i suoi dati; del link resta solo l'impronta, per dire che i dati non ci sono più. */
export async function deleteCandidate(c: { id: string; inviteToken: string }): Promise<void> {
  const tokenHash = createHash("sha256").update(c.inviteToken).digest("hex");
  // Prima il candidato: una seconda cancellazione insieme aspetta qui e poi trova la riga già scritta (su Postgres altrimenti dà 500)
  await prisma.$transaction([
    prisma.candidate.deleteMany({ where: { id: c.id } }),
    prisma.deletedInvite.upsert({ where: { tokenHash }, create: { tokenHash }, update: {} }),
  ]);
}
