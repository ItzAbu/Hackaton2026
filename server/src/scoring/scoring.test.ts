import { describe, expect, it } from "vitest";
import { getRoom } from "../rooms/catalog.js";
import { toPublicRoom } from "../rooms/public.js";
import { checkAnswer } from "./check.js";
import { puzzlePoints, scoreBySkill, scoreGame, scoreRoomDrawn, scoreSession } from "./score.js";
import { pickPuzzleIds } from "../rooms/catalog.js";

const room = getRoom("dev-1")!;
const puz = (id: string) => room.puzzles.find((p) => p.id === id)!;

describe("checkAnswer", () => {
  it("accetta le soluzioni corrette", () => {
    const good: Record<string, unknown> = {
      p1: { optionId: "b" },
      p2: { line: 4, text: "i++;" },
      p3: { order: ["s1", "s2", "s3", "s4", "s5"] },
      p4: { value: 18 },
      p5: { pairs: [["l4", "r4"], ["l3", "r3"], ["l2", "r1"], ["l1", "r2"]] },
    };
    for (const [id, a] of Object.entries(good)) {
      expect(checkAnswer(puz(id), a)).toEqual({ valid: true, correct: true });
    }
    expect(checkAnswer(puz("p2"), { line: 4, text: " i ++ " }).correct).toBe(true);
  });

  it("riconosce le risposte sbagliate", () => {
    expect(checkAnswer(puz("p1"), { optionId: "a" })).toEqual({ valid: true, correct: false });
    expect(checkAnswer(puz("p2"), { line: 3, text: "i++" }).correct).toBe(false);
    expect(checkAnswer(puz("p2"), { line: 4, text: "i--" }).correct).toBe(false);
    expect(checkAnswer(puz("p3"), { order: ["s2", "s1", "s3", "s4", "s5"] }).correct).toBe(false);
    expect(checkAnswer(puz("p4"), { value: 17 })).toEqual({ valid: true, correct: false });
    expect(checkAnswer(puz("p5"), { pairs: [["l1", "r1"], ["l2", "r2"], ["l3", "r3"], ["l4", "r4"]] }).correct).toBe(false);
  });

  it("segnala i formati non validi", () => {
    const bad = { valid: false, correct: false };
    expect(checkAnswer(puz("p1"), { optionId: 3 })).toEqual(bad);
    expect(checkAnswer(puz("p2"), { line: 4 })).toEqual(bad);
    expect(checkAnswer(puz("p2"), "i++")).toEqual(bad);
    expect(checkAnswer(puz("p3"), { order: "s1" })).toEqual(bad);
    expect(checkAnswer(puz("p4"), { value: "18" })).toEqual(bad);
    expect(checkAnswer(puz("p5"), { pairs: [["l1"]] })).toEqual(bad);
    expect(checkAnswer(puz("p1"), null)).toEqual(bad);
  });
});

describe("toPublicRoom", () => {
  it("non espone soluzioni né aiuti", () => {
    const json = JSON.stringify(toPublicRoom(room, [], 1200));
    expect(json).not.toContain("solution");
    expect(json).not.toContain('hints"');
    expect(json).not.toContain("expectedSec");
    expect(json).not.toContain("role");
    for (const p of room.puzzles) for (const h of p.hints) expect(json).not.toContain(h);
  });

  it("riporta lo stato e apre la porta a enigmi risolti", () => {
    const open = toPublicRoom(room, [{ puzzleId: "p1", attempts: 2, hintsUsed: 1, solvedAt: new Date() }], 100);
    expect(open.puzzles[0]).toMatchObject({ hintsAvailable: 2, hintsUsed: 1, solved: true, attempts: 2 });
    expect(open.puzzles[1]).toMatchObject({ solved: false, attempts: 0 });
    expect(open.scene.props.find((p) => p.id === "porta")!.locked).toBe(true);
    const all = room.puzzles.map((p) => ({ puzzleId: p.id, attempts: 1, hintsUsed: 0, solvedAt: new Date() }));
    expect(toPublicRoom(room, all, 0).scene.props.find((p) => p.id === "porta")!.locked).toBe(false);
  });
});

describe("punteggio", () => {
  it("applica la formula", () => {
    const b = { maxPoints: 100 };
    expect(puzzlePoints({ solved: false, wrongAttempts: 0, hintsUsed: 0, ...b })).toBe(0);
    expect(puzzlePoints({ solved: true, wrongAttempts: 0, hintsUsed: 0, ...b })).toBe(100);
    expect(puzzlePoints({ solved: true, wrongAttempts: 2, hintsUsed: 1, ...b })).toBe(60);
    expect(puzzlePoints({ solved: true, wrongAttempts: 9, hintsUsed: 2, ...b })).toBe(30);
  });

  it("somma per competenza", () => {
    const now = new Date();
    const r = scoreSession(room, [
      { puzzleId: "p1", wrongAttempts: 0, hintsUsed: 0, solvedAt: now },
      { puzzleId: "p2", wrongAttempts: 1, hintsUsed: 0, solvedAt: now },
      { puzzleId: "p5", wrongAttempts: 3, hintsUsed: 2, solvedAt: null },
    ]);
    expect(r.total).toBe(190);
    expect(r.max).toBe(500);
    expect(r.byPuzzle.p2).toEqual({ points: 90, maxPoints: 100 });
    expect(r.bySkill).toEqual([
      { skill: "lettura-codice", score: 100, max: 200 },
      { skill: "debug", score: 90, max: 200 },
      { skill: "logica", score: 0, max: 100 },
    ]);
  });
});

describe("punteggio sugli enigmi estratti", () => {
  const ids = pickPuzzleIds("mid-dev", () => 0.42);
  const states = (n: number) =>
    ids.slice(0, n).map((puzzleId) => ({ puzzleId, wrongAttempts: 0, hintsUsed: 0, solvedAt: new Date() }));

  it("massimo = 100 x enigmi estratti, anche se non risolti", () => {
    const s = scoreRoomDrawn(ids, states(2));
    expect(s.max).toBe(100 * ids.length);
    expect(s.total).toBe(200);
    expect(s.percent).toBe(Math.round(20000 / s.max));
    expect(Object.keys(s.byPuzzle)).toEqual(ids);
  });

  it("tentativi e aiuti riducono il punteggio (stessa formula)", () => {
    const s = scoreRoomDrawn(ids.slice(0, 1), [{ puzzleId: ids[0], wrongAttempts: 2, hintsUsed: 1, solvedAt: new Date() }]);
    expect(s.total).toBe(60);
  });

  it("per competenza e per partita", () => {
    const room2 = pickPuzzleIds("stagista", () => 0.1);
    const g = scoreGame([
      { roomId: "mid-dev", puzzleIds: ids, states: states(ids.length) },
      { roomId: "stagista", puzzleIds: room2, states: [] },
    ]);
    expect(g.max).toBe(100 * (ids.length + room2.length));
    expect(g.total).toBe(100 * ids.length);
    expect(g.byRoom["mid-dev"].percent).toBe(100);
    expect(g.byRoom["stagista"].total).toBe(0);
    expect(g.bySkill.reduce((n, k) => n + k.max, 0)).toBe(g.max);
    expect(scoreBySkill([{ roomId: "mid-dev", puzzleIds: ids, states: states(ids.length) }]).every((k) => k.score === k.max)).toBe(true);
    expect(scoreGame([]).percent).toBe(0);
  });
});

describe("domande a scelta", () => {
  const b = { solved: true, hintsUsed: 0, maxPoints: 100 };
  const run = (options: number) => Array.from({ length: options + 1 }, (_, wrongAttempts) => puzzlePoints({ ...b, wrongAttempts, options }));
  const choice = (id: string, n: number) => ({
    id, level: 1, type: "choice" as const, skill: "logica", title: id, prompt: "", hints: [], solution: { optionId: "a" }, expectedSec: 1, points: 100,
    data: { options: Array.from({ length: n }, (_, i) => ({ id: String(i) })) },
  });
  const solved = (puzzleId: string, wrongAttempts: number) => ({ puzzleId, wrongAttempts, hintsUsed: 0, solvedAt: new Date() });

  it("l'errore toglie i punti divisi per le altre risposte, senza minimo e mai sotto zero", () => {
    expect(run(3)).toEqual([100, 50, 0, 0]);
    expect(run(4)).toEqual([100, 67, 33, 0, 0]);
    expect(puzzlePoints({ ...b, wrongAttempts: 0, hintsUsed: 1, options: 4 })).toBe(80);
    expect(puzzlePoints({ ...b, wrongAttempts: 3, hintsUsed: 2, options: 4 })).toBe(0);
    expect(puzzlePoints({ ...b, wrongAttempts: 2 })).toBe(80);
  });

  it("conta le risposte della variante giocata; la somma è il totale e la porta si apre comunque", () => {
    const [py, java] = [choice("v", 3), choice("v", 5)];
    const v = { ...py, variants: { python: py, java } as never };
    const r = { ...room, puzzles: [v, choice("c", 4)] };
    const states = [solved("v", 2), solved("c", 3)];
    expect(scoreSession(r, states).total).toBe(0);
    const sc = scoreSession(r, states, "java");
    expect(sc.byPuzzle.v.points).toBe(50);
    expect(sc.total).toBe(Object.values(sc.byPuzzle).reduce((n, p) => n + p.points, 0));
    const door = toPublicRoom(r, states.map((s) => ({ ...s, attempts: 4 })), 0);
    expect(door.scene.props.find((p) => p.type === "door")!.locked).toBe(false);
  });
});
