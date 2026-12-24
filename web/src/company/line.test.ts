import { describe, expect, it } from "vitest";
import { buildLine } from "./line";
import type { CandidateDetail, RoomResult } from "./types";

const T0 = Date.parse("2026-12-22T10:00:00Z");
const iso = (sec: number) => new Date(T0 + sec * 1000).toISOString();
const room = (level: number, from: number | null, to: number | null, status: RoomResult["status"]): RoomResult => ({
  id: `r${level}`, level, title: `Stanza ${level}`, status,
  startedAt: from == null ? null : iso(from), finishedAt: to == null ? null : iso(to),
  durationSec: from == null || to == null ? null : to - from, solvedCount: 0, totalPuzzles: 1, score: 0, maxScore: 100,
});
const detail = (rooms: RoomResult[], timeLimitSec: number, extra: Partial<CandidateDetail> = {}) =>
  ({ candidate: {}, session: { startedAt: iso(0), timeLimitSec }, rooms, puzzles: [], timeline: [], ...extra }) as unknown as CandidateDetail;
const puzzle = (id: string, roomId: string, solved: boolean) => ({ puzzleId: id, roomId, title: id, solved });

describe("linea della partita", () => {
  it("tratti in scala con i minuti e segni nel momento giusto", () => {
    const line = buildLine(detail([room(1, 0, 180, "solved"), room(2, 200, 680, "timeout")], 14 * 60, {
      puzzles: [puzzle("a", "r1", true), puzzle("b", "r2", false), puzzle("c", "r2", false)],
      timeline: [
        { t: 90_000, type: "answer_submit", puzzleId: "a", correct: true },
        { t: 440_000, type: "puzzle_open", puzzleId: "b" },
      ],
    } as Partial<CandidateDetail>));
    expect(line.limits).toBe(true);
    expect(line.rooms[0].share).toBeCloseTo(6 / 14);
    expect(line.rooms[0].run).toBeCloseTo(0.5);
    expect(line.rooms[0].dots[0]).toMatchObject({ solved: true, pos: 0.25, lane: 0 });
    // "b" aperto a metà della seconda stanza; "c" mai aperto, quindi nessun segno
    expect(line.rooms[1].dots).toHaveLength(1);
    expect(line.rooms[1].dots[0].pos).toBeCloseTo(0.5);
    expect(line.rooms[1].run).toBe(1);
  });

  it("i segni vicini si impilano", () => {
    const line = buildLine(detail([room(1, 0, 300, "solved")], 300, {
      puzzles: [puzzle("a", "r1", true), puzzle("b", "r1", true)],
      timeline: [
        { t: 100_000, type: "answer_submit", puzzleId: "a", correct: true },
        { t: 101_000, type: "answer_submit", puzzleId: "b", correct: true },
      ],
    } as Partial<CandidateDetail>));
    expect(line.rooms[0].dots.map((x) => x.lane)).toEqual([0, 1]);
    expect(line.lanes).toBe(2);
  });

  it("senza tempi coerenti i tratti sono uguali; senza stanze la linea è vuota", () => {
    const line = buildLine(detail([room(1, null, null, "locked"), room(2, null, null, "locked")], 999));
    expect(line.limits).toBe(false);
    expect(line.rooms.map((r) => [r.share, r.run])).toEqual([[0.5, 0], [0.5, 0]]);
    expect(buildLine(detail([], 300)).rooms).toEqual([]);
  });

  it("con il tempo in più la scala resta, con le stanze più lunghe", () => {
    const rooms = [room(1, 0, 225, "solved"), room(2, null, null, "locked")];
    const line = buildLine(detail(rooms, 14 * 60 * 1.25, { candidate: { extraTimePct: 25 } } as Partial<CandidateDetail>));
    expect(line.limits).toBe(true);
    expect(line.rooms[0].share).toBeCloseTo(6 / 14);
    expect(line.rooms[0].run).toBeCloseTo(0.5);
  });
});
