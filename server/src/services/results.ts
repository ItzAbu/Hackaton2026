// Risultati per le aziende: punteggi e stanze di una partita, sia v2 (5 stanze, enigmi estratti)
// sia vecchia (stanza singola dev-1, trattata come una sola stanza di livello 1).
import type { Prisma, PuzzleState, RoomState, Session } from "@prisma/client";
import { DEFAULT_ROOM_ID, customFlag, getRoom, roleRoomIds, roomSummaryBase } from "../rooms/catalog.js";
import type { Puzzle, Room } from "../rooms/types.js";
import { scoreGame, scoreSession, type SkillScore } from "../scoring/score.js";
import type { RoomLike } from "../telemetry/stats.js";
import { isLegacySession, parsePuzzleIds, sortRooms } from "./game.js";

export interface RoomResult {
  id: string;
  level: number;
  title: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationSec: number | null;
  solvedCount: number;
  totalPuzzles: number;
  score: number;
  maxScore: number;
  /** stanza scritta dall'azienda */
  custom?: true;
}

export interface GameResult {
  total: number;
  max: number;
  bySkill: SkillScore[];
  byPuzzle: Record<string, { points: number; maxPoints: number }>;
  rooms: RoomResult[];
  levelReached: number;
  /** conclusa dal candidato con stanze ancora da finire ("interrotta") */
  endedEarly: boolean;
  /** enigmi della partita (tutte le stanze) e risolti */
  totalPuzzles: number;
  solvedCount: number;
  /** vista per statistiche e metriche: solo enigmi estratti, prop delle stanze aperte */
  view: RoomLike;
  /** stanza di ogni enigma estratto */
  roomOfPuzzle: Map<string, string>;
}

const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
const secs = (a: Date | null | undefined, b: Date | null | undefined) =>
  a && b ? Math.max(0, Math.round((b.getTime() - a.getTime()) / 1000)) : null;

/** Totale degli enigmi di una partita v2 (somma dei `pick` delle stanze). */
export const roleTotalPuzzles = (roleId: string) =>
  roleRoomIds(roleId).reduce((n, id) => n + roomSummaryBase(getRoom(id)!).puzzleCount, 0);
export const ROLE_TOTAL_PUZZLES = roleTotalPuzzles("sviluppatore");

const isEndedEarly = (s: Pick<Session, "finishedAt"> & { endReason?: string | null }, rooms: RoomResult[]) =>
  !!s.finishedAt && s.endReason !== "timeout" && rooms.some((r) => r.status !== "solved" && r.status !== "timeout");

/** Stessa regola di `endedEarly` per i conteggi nel database, da unire a una sessione chiusa e non scaduta. */
export const endedEarlyWhere: Prisma.SessionWhereInput = {
  OR: [
    { rooms: { some: { status: { notIn: ["solved", "timeout"] } } } },
    // Le partite vecchie non hanno stanze salvate: contano gli enigmi
    {
      roomId: DEFAULT_ROOM_ID,
      OR: getRoom(DEFAULT_ROOM_ID)!.puzzles.map((p) => ({ puzzles: { none: { puzzleId: p.id, solvedAt: { not: null } } } })),
    },
  ],
};

export function gameResult(
  session: Pick<Session, "roomId" | "startedAt" | "finishedAt" | "language"> & { endReason?: string | null },
  roomStates: RoomState[],
  puzzleStates: Pick<PuzzleState, "puzzleId" | "wrongAttempts" | "hintsUsed" | "solvedAt">[],
): GameResult {
  if (isLegacySession(session)) return legacyResult(session, puzzleStates);
  const rows = sortRooms(roomStates, session.roomId);
  const drawn = rows.map((rs) => ({ roomId: rs.roomId, puzzleIds: parsePuzzleIds(rs), states: puzzleStates }));
  const sc = scoreGame(drawn, session.language);
  const byPuzzle: GameResult["byPuzzle"] = {};
  for (const r of Object.values(sc.byRoom)) Object.assign(byPuzzle, r.byPuzzle);
  const solvedIds = new Set(puzzleStates.filter((s) => s.solvedAt).map((s) => s.puzzleId));
  const roomOfPuzzle = new Map<string, string>();
  const puzzles: Puzzle[] = [];
  const areas: NonNullable<RoomLike["areas"]> = [];
  let levelReached = 0;
  const rooms = roleRoomIds(session.roomId).map((id) => {
    const room = getRoom(id)!;
    const base = roomSummaryBase(room);
    const rs = rows.find((r) => r.roomId === id);
    const ids = rs ? parsePuzzleIds(rs) : [];
    for (const pid of ids) {
      const p = room.puzzles.find((x) => x.id === pid);
      if (p) {
        puzzles.push(p);
        roomOfPuzzle.set(pid, id);
      }
    }
    if (rs?.startedAt) areas.push({ roomId: id, props: room.scene.props });
    const status = rs?.status ?? "locked";
    if (status === "solved") levelReached = Math.max(levelReached, base.level);
    const end = rs?.finishedAt ?? (rs?.startedAt ? session.finishedAt : null);
    const rsc = sc.byRoom[id];
    return {
      id,
      level: base.level,
      title: base.title,
      status,
      startedAt: iso(rs?.startedAt),
      finishedAt: iso(rs?.finishedAt),
      durationSec: secs(rs?.startedAt, end),
      solvedCount: ids.filter((pid) => solvedIds.has(pid)).length,
      totalPuzzles: ids.length > 0 ? ids.length : base.puzzleCount,
      score: rsc?.total ?? 0,
      maxScore: rsc?.max ?? 0,
      ...customFlag(room),
    };
  });
  return {
    total: sc.total,
    // Una stanza mai aperta conta per gli enigmi che avrebbe estratto (100 punti l'uno)
    max: rooms.reduce((n, r) => n + (r.maxScore || r.totalPuzzles * 100), 0),
    bySkill: sc.bySkill,
    byPuzzle,
    rooms,
    levelReached,
    endedEarly: isEndedEarly(session, rooms),
    totalPuzzles: roleTotalPuzzles(session.roomId),
    solvedCount: [...roomOfPuzzle.keys()].filter((pid) => solvedIds.has(pid)).length,
    view: { puzzles, scene: { props: areas.flatMap((a) => a.props) }, areas },
    roomOfPuzzle,
  };
}

const NO_ROOM: Room = { id: "", role: "", title: "", timeLimitSec: 0, skills: [], scene: { layout: "", props: [] }, puzzles: [] };

function legacyResult(
  session: Pick<Session, "roomId" | "startedAt" | "finishedAt" | "language"> & { endReason?: string | null },
  puzzleStates: Pick<PuzzleState, "puzzleId" | "wrongAttempts" | "hintsUsed" | "solvedAt">[],
): GameResult {
  // Id di un gioco non valido o di stanze tolte dal catalogo: risultato vuoto, mai un errore
  const room: Room = getRoom(session.roomId) ?? NO_ROOM;
  const sc = scoreSession(room, puzzleStates, session.language);
  const solvedCount = puzzleStates.filter((s) => s.solvedAt && room.puzzles.some((p) => p.id === s.puzzleId)).length;
  const allSolved = room.puzzles.length > 0 && solvedCount === room.puzzles.length;
  const r: GameResult = {
    total: sc.total,
    max: sc.max,
    bySkill: sc.bySkill,
    byPuzzle: sc.byPuzzle,
    rooms: [],
    levelReached: allSolved ? 1 : 0,
    endedEarly: false,
    totalPuzzles: room.puzzles.length,
    solvedCount,
    view: room,
    roomOfPuzzle: new Map(room.puzzles.map((p) => [p.id, room.id])),
  };
  r.rooms = legacyRooms(session, r);
  r.endedEarly = isEndedEarly(session, r.rooms);
  return r;
}

/** Stanza singola delle partite vecchie, nella stessa forma delle stanze v2. */
function legacyRooms(
  session: Pick<Session, "roomId" | "startedAt" | "finishedAt" | "language"> & { endReason?: string | null },
  r: GameResult,
): RoomResult[] {
  const room = getRoom(session.roomId);
  if (!room || !session.startedAt) return [];
  // Come nelle partite v2: risolta, scaduta per tempo, altrimenti rimasta aperta (uscita con "finish")
  const status = r.levelReached > 0 ? "solved" : session.endReason === "timeout" ? "timeout" : "playing";
  return [
    {
      id: room.id,
      level: 1,
      title: room.title,
      status,
      startedAt: iso(session.startedAt),
      finishedAt: iso(session.finishedAt),
      durationSec: secs(session.startedAt, session.finishedAt),
      solvedCount: r.solvedCount,
      totalPuzzles: r.totalPuzzles,
      score: r.total,
      maxScore: r.max,
    },
  ];
}
