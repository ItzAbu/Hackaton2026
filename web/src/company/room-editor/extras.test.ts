import { describe, expect, it } from "vitest";
import { duplicate, estimatedMin, toKind } from "./draft";
import { DRAFT } from "./example";
import { placeOfChange, record, redo, startHistory, undo } from "./history";
import { pasteRows } from "./paste";
import type { RoomDraft } from "./types";

const named = (title: string): RoomDraft => ({ ...DRAFT, title });

describe("annulla e ripeti", () => {
  it("le battute di un campo sono un passo, un altro campo ne apre uno nuovo", () => {
    let h = record(record(startHistory(DRAFT), named("a")), named("ab"));
    h = record(h, { ...h.draft, timeLimitMin: 12 });
    expect(h.past).toHaveLength(2);
    expect(undo(h).draft.title).toBe("ab");
    expect(undo(undo(h)).draft).toBe(DRAFT);
    expect(redo(undo(h)).draft.timeLimitMin).toBe(12);
  });

  it("porta al punto cambiato, anche quando è un arredo tolto", () => {
    const less = { ...DRAFT, items: DRAFT.items.slice(1) };
    expect(placeOfChange(less, DRAFT)).toMatchObject({ step: 1, point: "sinistra-fondo" });
    expect(placeOfChange(DRAFT, named("x"))).toMatchObject({ step: 0 });
  });
});

describe("incolla un elenco", () => {
  it("riempie le righe vuote e dice perché scarta", () => {
    const { next, added, dropped } = pasteRows(toKind("wiring"), 'Blu\t"N"\nMarrone;L\nsolo\nBlu;altro\n\n' + "x".repeat(41) + ";y");
    expect(next).toMatchObject({ pairs: [{ left: "Blu", right: "N" }, { left: "Marrone", right: "L" }, { left: "", right: "" }] });
    expect(added.map((r) => r.at)).toEqual([0, 1]);
    expect(dropped.map((r) => r.reason)).toEqual(["Manca una delle due colonne", "C'è già un testo uguale", "Supera i 40 caratteri"]);
  });

  it("si ferma al massimo di righe", () => {
    const { added, dropped } = pasteRows(toKind("procedure"), "1\n2\n3\n4\n5\n6\n7");
    expect(added).toHaveLength(6);
    expect(dropped).toEqual([{ text: "7", reason: "L'elenco è pieno: al massimo 6 righe" }]);
  });
});

it("la copia di una stanza ha il nome entro 40 caratteri; la durata si somma per livello", () => {
  const copy = duplicate(named("Una stanza con un nome davvero molto lungo"));
  expect(copy.title.startsWith("Copia di Una stanza")).toBe(true);
  expect(copy.title.length).toBeLessThanOrEqual(40);
  expect(copy.items).toEqual(DRAFT.items);
  expect(estimatedMin(DRAFT)).toBe(4); // 60 + 90 + 90 secondi
});
