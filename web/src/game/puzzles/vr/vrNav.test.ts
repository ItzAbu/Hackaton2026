import { describe, expect, it } from "vitest";
import type { Puzzle } from "../../../types/api";
import { applyEdit, createNav, getAnswer, navPress, type NavState, type NavResult } from "./vrNav";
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

  const fix = (expects: string) =>
    ({ ...base, type: "code-fix", data: { code: ["a", "b", "c"], expects } }) as Puzzle;

  it("code-fix line: marca la riga (1-based) e invia", () => {
    const s = createNav(fix("line"));
    expect(getAnswer(s)).toBeNull();
    const r = run(s, ["down", "use"]);
    expect(getAnswer(r.state)).toEqual({ line: 2 });
    expect(run(r.state, ["down", "down", "use"]).effect).toBe("submit");
  });

  it("code-fix line+text: edit, Invia bloccato senza testo", () => {
    const r = run(createNav(fix("line+text")), ["down", "use"]);
    expect(r.effect).toBe("edit");
    expect(r.edit).toEqual({ line: 2, text: "b" });
    expect(getAnswer(r.state)).toBeNull();
    expect(getAnswer(applyEdit(r.state, 2, "  "))).toBeNull();
    const s2 = applyEdit(r.state, 2, "B2");
    expect(getAnswer(s2)).toEqual({ line: 2, text: "B2" });
    expect(s2.edited).toEqual([1]);
  });

  it("code-fix code: edit su una riga, Invia manda il codice aggiornato", () => {
    const r = run(createNav(fix("code")), ["use"]);
    expect(r.effect).toBe("edit");
    expect(r.edit).toEqual({ line: 1, text: "a" });
    expect(getAnswer(applyEdit(r.state, 1, "z"))).toEqual({ code: ["z", "b", "c"] });
  });

  it("priority: Usa chiede di togliere il telefono", () => {
    const puzzle = { ...base, type: "priority", data: {} } as Puzzle;
    expect(run(createNav(puzzle), ["use"]).effect).toBe("flat");
  });
});

describe("Leggi tutto", () => {
  const long = { ...base, prompt: "x".repeat(200), type: "choice" as const, data: { options: [{ id: "a", text: "A" }, { id: "b", text: "B" }] } };
  it("voce in cima, apre la pagina intera e si torna con Usa o Indietro", () => {
    let r = run(createNav(long as never), ["up"]);
    expect(r.state.cursor).toBe(-1);
    r = run(r.state, ["use"]);
    expect(r.state.reading).toBe(true);
    r = run(r.state, ["back"]);
    expect(r.state.reading).toBe(false);
    expect(r.effect).toBeNull();
    r = run(r.state, ["down"]);
    expect(r.state.cursor).toBe(0);
  });
  it("testo breve: nessuna voce", () => {
    const s = createNav({ ...long, prompt: "breve" } as never);
    expect(s.hasMore).toBe(false);
    expect(navPress(s, "up").state.cursor).toBe(0);
  });
});
