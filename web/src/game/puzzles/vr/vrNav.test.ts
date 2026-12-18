import { describe, expect, it } from "vitest";
import type { Puzzle } from "../../../types/api";
import { createNav, getAnswer, navPress, type NavState, type NavResult } from "./vrNav";
import type { PadPress } from "../../engine/vr/vrState";

const base = { id: "p", level: 1, skill: "s", title: "t", prompt: "q", hintsAvailable: 1, hintsUsed: 0, solved: false, attempts: 0 };
const o = (id: string) => ({ id, text: id });

function run(s: NavState, ps: PadPress[]): NavResult {
  let r: NavResult = { state: s, effect: null, changed: false };
  for (const p of ps) r = navPress(r.state, p);
  return r;
}

describe("vrNav", () => {
  it("choice: sceglie una voce e poi invia", () => {
    const puzzle = { ...base, type: "choice", data: { options: [o("a"), o("b")] } } as Puzzle;
    const s = createNav(puzzle);
    expect(getAnswer(s)).toBeNull();
    const r = run(s, ["down", "use"]);
    expect(getAnswer(r.state)).toEqual({ optionId: "b" });
    expect(run(r.state, ["down", "use"]).effect).toBe("submit");
    expect(run(r.state, ["down", "down", "use"]).effect).toBe("hint");
    expect(navPress(s, "back").effect).toBe("close");
  });

  it("sequence: prende e sposta una voce", () => {
    const puzzle = { ...base, type: "sequence", data: { items: [o("a"), o("b"), o("c")] } } as Puzzle;
    const r = run(createNav(puzzle), ["use", "down", "down", "use"]);
    expect(getAnswer(r.state)).toEqual({ order: ["b", "c", "a"] });
  });

  it("numeric: digita con virgola e segno", () => {
    const puzzle = { ...base, type: "numeric", data: {} } as Puzzle;
    // cursore su 7 (0), giù fino a 1 (8), poi 2 col "use"
    let r = run(createNav(puzzle), ["down", "down", "use"]); // "1"
    r = run(r.state, ["right", "right", "right", "use"]); // dot (indice 11)
    r = run(r.state, ["left", "left", "left", "down", "use"]); // 0
    r = run(r.state, ["up", "up", "up", "right", "right", "right", "down", "use"]); // neg
    expect(r.state.text).toBe("-1,0");
    expect(getAnswer(r.state)).toEqual({ value: -1 });
  });

  it("match: prende a sinistra e abbina a destra", () => {
    const puzzle = { ...base, type: "match", data: { left: [o("a"), o("b")], right: [o("x"), o("y")] } } as Puzzle;
    let r = run(createNav(puzzle), ["use", "right", "down", "use"]); // a -> y
    expect(r.state.pairs).toEqual({ a: "y" });
    expect(getAnswer(r.state)).toBeNull();
    r = run(r.state, ["left", "use", "right", "up", "use"]); // b -> x
    expect(getAnswer(r.state)).toEqual({ pairs: [["a", "y"], ["b", "x"]] });
  });

  it("tipi a scrittura libera: Usa chiede di togliere il telefono", () => {
    const puzzle = { ...base, type: "code-fix", data: { code: ["x"], expects: "line" } } as Puzzle;
    expect(run(createNav(puzzle), ["use"]).effect).toBe("flat");
  });
});
