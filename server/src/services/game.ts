// Logica della partita a più stanze (contratto v2): stato delle stanze, sblocco, tempo per stanza, pausa.
// Il tempo si calcola al momento delle richieste: nessun timer sul server.
import type { Prisma, RoomState, Session } from "@prisma/client";
import type { Db } from "../db/client.js";
import { DEFAULT_ROOM_ID, gameRole, getRoom, roleRoomIds } from "../rooms/catalog.js";
import type { Room } from "../rooms/types.js";

/** Session.roomId per le partite v2 = id del gioco (ruolo o gioco composto); "dev-1" = partita vecchia. */
/** Secondi di pausa disponibili in tutta la partita. */
export const PAUSE_BUDGET_SEC = 300;

export type RoomStatus = "locked" | "available" | "playing" | "solved" | "timeout";
type Tx = Prisma.TransactionClient | Db;

export const isLegacySession = (s: { roomId: string }) => !gameRole(s.roomId);

export function roleRooms(roleId = "sviluppatore"): Room[] {
  return roleRoomIds(roleId).map((id) => getRoom(id)!);
}

/** Tempo di una stanza (secondi) con il tempo in più dell'invito. Si arrotonda solo qui: la partita è la somma delle stanze. */
export const roomTimeSec = (roomId: string, extraTimePct: number) => Math.round(((getRoom(roomId)?.timeLimitSec ?? 0) * (100 + extraTimePct)) / 100);
/** Somma dei tempi delle stanze del ruolo (secondi), senza pause. */
export const roleTimeSec = (roleId: string, extraTimePct: number) => roleRoomIds(roleId).reduce((s, id) => s + roomTimeSec(id, extraTimePct), 0);
/** Durata massima di una partita v2: tempi delle stanze più il budget di pausa. */
export const roleMaxSec = (roleId: string, extraTimePct: number) => roleTimeSec(roleId, extraTimePct) + PAUSE_BUDGET_SEC;
export const ROLE_ROOMS_TIME_SEC = roleTimeSec("sviluppatore", 0);
export const GAME_MAX_SEC = roleMaxSec("sviluppatore", 0);

type Timed = Pick<Session, "roomId" | "extraTimePct">;

/** Tempo massimo (s) di una sessione: per le vecchie quello della stanza singola. */
export function sessionMaxSec(s: Timed): number | undefined {
  if (gameRole(s.roomId)) return roleMaxSec(s.roomId, s.extraTimePct);
  return getRoom(s.roomId) && roomTimeSec(s.roomId, s.extraTimePct);
}

/** Tempo limite da mostrare all'azienda: somma dei tempi delle stanze (v2) o tempo della stanza (vecchie). */
export function sessionTimeLimitSec(s: Timed): number {
  if (gameRole(s.roomId)) return roleTimeSec(s.roomId, s.extraTimePct);
  return roomTimeSec(s.roomId ?? DEFAULT_ROOM_ID, s.extraTimePct);
}

/** Stanze della partita nell'ordine del suo gioco (Session.roomId). */
export function sortRooms<T extends { roomId: string }>(rooms: T[], gameId: string): T[] {
  const order = roleRoomIds(gameId);
  return [...rooms].sort((a, b) => order.indexOf(a.roomId) - order.indexOf(b.roomId));
}

export function parsePuzzleIds(rs: { puzzleIds: string }): string[] {
  try {
    const v = JSON.parse(rs.puzzleIds);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type PauseState = Pick<Session, "pausedAt" | "pauseUsedSec">;
type Clock = PauseState & Pick<Session, "extraTimePct">;

/** Millisecondi di pausa usati finora; la pausa in corso conta solo fino a esaurimento del budget. */
export function pauseUsedMs(s: PauseState, now = new Date()): number {
  const running = s.pausedAt ? Math.max(0, now.getTime() - s.pausedAt.getTime()) : 0;
  return Math.min(PAUSE_BUDGET_SEC * 1000, s.pauseUsedSec * 1000 + running);
}

export function pauseLeftSec(s: PauseState, now = new Date()): number {
  return Math.max(0, Math.ceil((PAUSE_BUDGET_SEC * 1000 - pauseUsedMs(s, now)) / 1000));
}

/** La partita è in pausa (e il budget non è finito). */
export function isPaused(s: PauseState, now = new Date()): boolean {
  return !!s.pausedAt && pauseUsedMs(s, now) < PAUSE_BUDGET_SEC * 1000;
}

/** Secondi rimasti nella stanza, escluse le pause dopo la sua apertura. */
export function roomRemainingSec(rs: RoomState, s: Clock, now = new Date()): number {
  const limit = roomTimeSec(rs.roomId, s.extraTimePct);
  if (rs.status === "solved" || rs.status === "timeout") return 0;
  if (!rs.startedAt) return limit;
  const paused = pauseUsedMs(s, now) - rs.pauseAtStartSec * 1000;
  const elapsed = now.getTime() - rs.startedAt.getTime() - paused;
  return Math.max(0, limit - Math.floor(elapsed / 1000));
}

/** Secondi da mostrare al client: il minore tra tempo della stanza e tempo massimo residuo della partita. */
export function shownRemainingSec(rs: RoomState, s: Clock & Pick<Session, "roomId" | "startedAt">, now = new Date()): number {
  const gameLeft = Math.ceil((s.startedAt!.getTime() + roleMaxSec(s.roomId, s.extraTimePct) * 1000 - now.getTime()) / 1000);
  return Math.max(0, Math.min(roomRemainingSec(rs, s, now), gameLeft));
}

/** Momento in cui scade la stanza, con le pause usate finora (valido se è già scaduta o non è in pausa). */
function roomExpiry(rs: RoomState, s: Clock, now: Date): Date {
  const limit = roomTimeSec(rs.roomId, s.extraTimePct);
  const paused = pauseUsedMs(s, now) - rs.pauseAtStartSec * 1000;
  return new Date(rs.startedAt!.getTime() + limit * 1000 + paused);
}

/** Id della stanza successiva nel gioco (null all'ultima). */
export function nextRoomIdOf(gameId: string, roomId: string): string | null {
  const ids = roleRoomIds(gameId);
  const i = ids.indexOf(roomId);
  return i >= 0 && i + 1 < ids.length ? ids[i + 1]! : null;
}

/** Stanza da cui riprendere: la prima disponibile o in corso, altrimenti l'ultima. */
export function currentRoomId(rooms: RoomState[], gameId: string): string {
  const open = sortRooms(rooms, gameId).find((r) => r.status === "available" || r.status === "playing");
  const ids = roleRoomIds(gameId);
  return open?.roomId ?? ids[ids.length - 1]!;
}

/** Righe iniziali delle stanze: la prima disponibile, le altre bloccate. */
export function initialRoomRows(sessionId: string, roleId = "sviluppatore") {
  return roleRoomIds(roleId).map((roomId, i) => ({ sessionId, roomId, status: i === 0 ? "available" : "locked" }));
}

/** Chiude la pausa in corso sommando il tempo usato (con tetto al budget). */
export async function endPause(db: Tx, s: Session, now = new Date()): Promise<Session> {
  if (!s.pausedAt) return s;
  const used = Math.min(PAUSE_BUDGET_SEC, Math.round(pauseUsedMs(s, now) / 1000));
  const r = await db.session.updateMany({
    where: { id: s.id, pausedAt: s.pausedAt },
    data: { pausedAt: null, pauseUsedSec: used },
  });
  if (r.count === 0) return (await db.session.findUnique({ where: { id: s.id } })) ?? s;
  return { ...s, pausedAt: null, pauseUsedSec: used };
}

/**
 * Chiude una stanza (solved o timeout) e sblocca la successiva. Aggiornamento condizionale:
 * se la stanza era già chiusa non fa nulla. Restituisce l'id della stanza sbloccata (o null).
 */
export async function closeRoom(
  db: Tx,
  session: Pick<Session, "id" | "roomId">,
  roomId: string,
  status: "solved" | "timeout",
  at: Date,
): Promise<{ closed: boolean; nextRoomId: string | null }> {
  const sessionId = session.id;
  const r = await db.roomState.updateMany({
    where: { sessionId, roomId, status: "playing" },
    data: { status, finishedAt: at },
  });
  const next = nextRoomIdOf(session.roomId, roomId);
  if (r.count === 0) return { closed: false, nextRoomId: null };
  if (next) {
    await db.roomState.updateMany({ where: { sessionId, roomId: next, status: "locked" }, data: { status: "available" } });
  }
  return { closed: true, nextRoomId: next };
}

/**
 * Chiude la partita se tutte le stanze sono chiuse. endReason: "timeout" se tutte le stanze sono scadute
 * per tempo, altrimenti "finished" (almeno una risolta). finishedAt = chiusura dell'ultima stanza.
 */
export async function finishIfAllClosed(db: Tx, s: Session, rooms: RoomState[]): Promise<Session> {
  if (s.finishedAt || rooms.length === 0) return s;
  if (!rooms.every((r) => r.status === "solved" || r.status === "timeout")) return s;
  const allTimeout = rooms.every((r) => r.status === "timeout");
  const last = Math.max(...rooms.map((r) => r.finishedAt?.getTime() ?? 0));
  const finishedAt = new Date(last > 0 ? last : Date.now());
  const endReason = allTimeout ? "timeout" : "finished";
  const ended = await endPause(db, s, finishedAt);
  const r = await db.session.updateMany({ where: { id: s.id, finishedAt: null }, data: { finishedAt, endReason } });
  if (r.count === 0) return (await db.session.findUnique({ where: { id: s.id } })) ?? ended;
  return { ...ended, finishedAt, endReason };
}

export interface GameState {
  session: Session;
  rooms: RoomState[];
}

/**
 * Aggiorna lo stato in base all'ora attuale (da chiamare a ogni richiesta):
 * pausa esaurita -> ripresa; stanze con tutti gli enigmi risolti -> solved + sblocco; stanze scadute -> timeout + sblocco; tutte chiuse -> fine partita;
 * oltre il tempo massimo della partita (stanze + pausa) -> fine per tempo.
 */
export async function refreshGame(db: Db, session: Session, now = new Date()): Promise<GameState> {
  let s = session;
  let rooms = sortRooms(await db.roomState.findMany({ where: { sessionId: s.id } }), s.roomId);
  if (!s.startedAt || s.finishedAt || rooms.length === 0) return { session: s, rooms };

  // Budget di pausa esaurito: si riprende da solo
  if (s.pausedAt && pauseUsedMs(s, now) >= PAUSE_BUDGET_SEC * 1000) s = await endPause(db, s, now);

  let changed = false;
  for (const rs of rooms) {
    if (rs.status !== "playing" || !rs.startedAt) continue;
    // Due risposte giuste in parallelo possono non vedersi a vicenda e lasciare aperta una stanza già risolta
    const ids = parsePuzzleIds(rs);
    const solved = await db.puzzleState.findMany({
      where: { sessionId: s.id, puzzleId: { in: ids }, solvedAt: { not: null } },
      select: { solvedAt: true },
    });
    if (ids.length > 0 && solved.length === ids.length) {
      await closeRoom(db, s, rs.roomId, "solved", new Date(Math.max(...solved.map((p) => p.solvedAt!.getTime()))));
      changed = true;
      continue;
    }
    if (roomRemainingSec(rs, s, now) > 0) continue;
    const at = roomExpiry(rs, s, now);
    await closeRoom(db, s, rs.roomId, "timeout", at > now ? now : at);
    changed = true;
  }
  if (changed) rooms = sortRooms(await db.roomState.findMany({ where: { sessionId: s.id } }), s.roomId);
  s = await finishIfAllClosed(db, s, rooms);

  // Tempo massimo della partita superato (es. stanze sbloccate e mai aperte)
  const deadline = s.startedAt!.getTime() + roleMaxSec(s.roomId, s.extraTimePct) * 1000;
  if (!s.finishedAt && now.getTime() > deadline) {
    const at = new Date(deadline);
    await db.roomState.updateMany({ where: { sessionId: s.id, status: "playing" }, data: { status: "timeout", finishedAt: at } });
    s = await endPause(db, s, at);
    const r = await db.session.updateMany({ where: { id: s.id, finishedAt: null }, data: { finishedAt: at, endReason: "timeout" } });
    s = r.count === 0 ? ((await db.session.findUnique({ where: { id: s.id } })) ?? s) : { ...s, finishedAt: at, endReason: "timeout" };
    rooms = sortRooms(await db.roomState.findMany({ where: { sessionId: s.id } }), s.roomId);
  }
  return { session: s, rooms };
}
