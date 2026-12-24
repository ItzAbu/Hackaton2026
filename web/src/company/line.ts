// La linea della partita: stanze in scala con i minuti e un segno per ogni enigma. Usa solo dati già presenti nel dettaglio.
import { DEV_ROOMS } from "./rooms";
import type { CandidateDetail, RoomResult } from "./types";

export interface LineDot {
  puzzleId: string;
  title: string;
  solved: boolean;
  /** Momento in ms dall'inizio della partita: soluzione, oppure prima apertura se non risolto. */
  t: number;
  /** Posizione nel tratto, 0..1. */
  pos: number;
  /** Piano: i segni troppo vicini si impilano invece di coprirsi. */
  lane: number;
}

export interface LineRoom {
  room: RoomResult;
  /** Parte della linea occupata dalla stanza, 0..1. */
  share: number;
  /** Quanto del tratto è stato giocato, 0..1. */
  run: number;
  dots: LineDot[];
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Tempi massimi delle stanze in secondi, solo se tornano con il limite della partita. */
function roomLimits(rooms: RoomResult[], totalSec: number | undefined, { customGame: custom, extraTimePct = 0 }: CandidateDetail["candidate"]): number[] | null {
  if (!totalSec) return null;
  if (rooms.length === 1) return [totalSec];
  const limits = rooms.map((r) => custom?.rooms.find((x) => x.id === r.id)?.timeSec ?? (DEV_ROOMS.find((d) => d.level === r.level)?.timeMin ?? 0) * 60);
  const sum = limits.reduce((a, b) => a + b, 0);
  if (sum === totalSec) return limits;
  // tempo in più: ogni stanza si allunga in proporzione, arrotondata al secondo
  const longer = 1 + extraTimePct / 100;
  return extraTimePct && Math.abs(sum * longer - totalSec) <= rooms.length ? limits.map((s) => s * longer) : null;
}

/** `limits` dice se i tratti seguono il tempo massimo; altrimenti sono tutti uguali. */
export function buildLine(d: CandidateDetail): { rooms: LineRoom[]; lanes: number; limits: boolean } {
  const rooms = d.rooms ?? [];
  const limits = roomLimits(rooms, d.session?.timeLimitSec, d.candidate);
  const total = limits?.reduce((a, b) => a + b, 0) ?? rooms.length;
  const start = Date.parse(d.session?.startedAt ?? "");
  const gap = 0.14 / Math.max(1, rooms.length); // un segno (circa 18 px) in proporzione alla linea
  const placed: { at: number; lane: number }[] = [];
  let offset = 0;

  const out = rooms.map((room, i): LineRoom => {
    const share = (limits?.[i] ?? 1) / total;
    const from = room.startedAt ? Date.parse(room.startedAt) - start : NaN;
    const wall = room.startedAt && room.finishedAt ? Date.parse(room.finishedAt) - Date.parse(room.startedAt) : NaN;
    const played = room.durationSec ?? (wall > 0 ? wall / 1000 : 0);
    const run = limits ? clamp(played / limits[i]) : played > 0 ? 1 : 0;

    const dots = (d.puzzles ?? [])
      .filter((p) => p.roomId === room.id)
      .flatMap((p) => {
        const e = d.timeline?.find((x) => x.puzzleId === p.puzzleId && (p.solved ? x.type === "answer_submit" && x.correct : x.type === "puzzle_open"));
        const pos = e ? clamp((e.t - from) / wall) * run : NaN;
        return e && Number.isFinite(pos) ? [{ puzzleId: p.puzzleId, title: p.title, solved: p.solved, t: e.t, pos }] : [];
      })
      .sort((a, b) => a.t - b.t)
      .map((dot): LineDot => {
        const at = offset + dot.pos * share;
        let lane = 0;
        while (placed.some((q) => q.lane === lane && Math.abs(q.at - at) < gap)) lane += 1;
        placed.push({ at, lane });
        return { ...dot, lane };
      });
    offset += share;
    return { room, share, run, dots };
  });
  return { rooms: out, lanes: placed.reduce((m, q) => Math.max(m, q.lane + 1), 0), limits: limits !== null };
}
