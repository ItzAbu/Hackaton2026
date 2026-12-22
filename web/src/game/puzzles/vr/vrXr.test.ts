import { describe, expect, it } from "vitest";
import type { Puzzle } from "../../../types/api";
import { drawPanel, type PanelModel } from "./drawPanel";
import { createKb, KB_CHARS, KB_SPECIAL, kbPress } from "./vrKeyboard";
import { createNav, navPress, pointTo } from "./vrNav";

const base = { id: "p", level: 1, skill: "s", title: "t", prompt: "q", hintsAvailable: 1, hintsUsed: 0, solved: false, attempts: 0 };
const items = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((id) => ({ id, text: id }));
const seq = { ...base, type: "sequence", data: { items: items.slice(0, 3) } } as Puzzle;

describe("pointTo", () => {
  it("sposta il cursore senza cambiare la risposta", () => {
    const r = pointTo(createNav(seq), 2);
    expect(r.state.cursor).toBe(2);
    expect(r.changed).toBe(false);
  });

  it("trascina la voce presa fino alla riga puntata e ignora le righe non voce", () => {
    const grabbed = navPress(createNav(seq), "use").state;
    const r = pointTo(grabbed, 2);
    expect(r.state.order).toEqual(["b", "c", "a"]);
    expect(r.changed).toBe(true);
    for (const row of [-1, 3, 4]) expect(pointTo(r.state, row).state).toBe(r.state);
    expect(pointTo(r.state, 2).changed).toBe(false);
    expect(pointTo(r.state, 0).state.order).toEqual(["a", "b", "c"]);
  });

  it("match: cambia anche colonna", () => {
    const m = { ...base, type: "match", data: { left: items.slice(0, 2), right: items.slice(2, 4) } } as Puzzle;
    expect(pointTo(createNav(m), 1, 1).state).toMatchObject({ cursor: 1, col: 1 });
  });
});

// ctx finto: ogni metodo non fa nulla, il testo misura 20 px a carattere
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k === "measureText" ? (s: string) => ({ width: s.length * 20 }) : (t[k] ?? (() => {}))),
  set: (t, k, v) => { t[k] = v; return true; },
}) as unknown as CanvasRenderingContext2D;

describe("zone e scorrimento", () => {
  const puzzle = { ...base, type: "choice", data: { options: items } } as Puzzle;
  const model: PanelModel = { puzzle, nav: createNav(puzzle), status: null, hint: null, solved: false };
  const rows = (m: Partial<PanelModel>) => drawPanel(ctx, { ...model, ...m }).zones.map((z) => z.cursor);

  it("la lista dipende solo da scroll", () => {
    const nav = { ...model.nav, cursor: 9 };
    expect(rows({ nav })).toEqual(rows({}));
  });

  it("scorrendo si raggiungono tutte le voci, Invia e Chiedi aiuto", () => {
    const { maxScroll } = drawPanel(ctx, model);
    const seen = new Set<number>();
    for (let scroll = 0; scroll <= maxScroll; scroll++) rows({ scroll }).forEach((c) => seen.add(c));
    expect([...seen]).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(rows({ scroll: 99 })).toEqual(rows({ scroll: maxScroll }));
  });

  it("il codice più lungo dello spazio si legge tutto", () => {
    const code = Array.from({ length: 14 }, (_, i) => `riga ${i}`);
    const long = { ...base, type: "numeric", data: { code } } as Puzzle;
    const nav = createNav(long);
    expect(nav.hasMore).toBe(true);
    const drawn: string[] = [];
    const spy = new Proxy(ctx, { get: (o, k) => (k === "fillText" ? (s: string) => drawn.push(s) : Reflect.get(o, k)) });
    const read = (scroll: number) => drawPanel(spy, { ...model, puzzle: long, nav: { ...nav, reading: true }, scroll });
    for (let i = 0; i <= read(0).maxScroll; i++) read(i);
    for (const l of code) expect(drawn).toContain(l);
  });

  it("tastiera: un tasto per zona, nessuna con la tastiera di sistema", () => {
    const keyboard = { ...createKb("x = 1"), hover: null, system: false };
    const chars = KB_CHARS.reduce((n, [a]) => n + a.length, 0);
    expect(drawPanel(ctx, { ...model, keyboard }).zones).toHaveLength(chars + KB_SPECIAL.length);
    expect(drawPanel(ctx, { ...model, keyboard: { ...keyboard, system: true } }).zones).toHaveLength(0);
  });
});

describe("tastiera", () => {
  const type = (keys: string[], text = "") => keys.reduce(kbPress, createKb(text));

  it("inserisce e cancella al cursore", () => {
    expect(type(["left", "X", "space"], "ab")).toMatchObject({ text: "aX b", caret: 3 });
    expect(type(["left", "del"], "abc")).toMatchObject({ text: "ac", caret: 1 });
  });

  it("cursore fermo ai bordi", () => {
    expect(type(["right"], "a").caret).toBe(1);
    expect(type(["left", "left", "left", "del"], "a")).toMatchObject({ text: "a", caret: 0 });
  });

  it("Maiusc si attiva e si toglie", () => {
    expect(type(["shift"]).shift).toBe(true);
    expect(type(["shift", "shift"]).shift).toBe(false);
  });

  it("copre tutti i caratteri ASCII stampabili", () => {
    const all = new Set([" ", ...KB_CHARS.flatMap(([a, b]) => [...a, ...b])]);
    for (let c = 32; c <= 126; c++) expect(all.has(String.fromCharCode(c))).toBe(true);
    KB_CHARS.forEach(([a, b]) => expect(a.length).toBe(b.length));
  });
});
