import { describe, expect, it } from "vitest";
import {
  applyEdit, changedLines, enterWithIndent, indentSelection, indentUnit, insertTab, lineStart, normalizeForSubmit,
} from "./editing";

const run = (v: string, a: number, b: number, outdent = false, unit = 4) => {
  const e = indentSelection(v, a, b, unit, outdent);
  if (!e) return null;
  return { text: applyEdit(v, e), a: e.selStart, b: e.selEnd };
};

describe("lineStart", () => {
  it("gestisce posizione 0 con prima riga vuota", () => {
    expect(lineStart("\nabc", 0)).toBe(0);
    expect(lineStart("a\nbc", 3)).toBe(2);
    expect(lineStart("a\nbc", 2)).toBe(2);
  });
});

describe("insertTab", () => {
  it("arriva alla prossima colonna multipla", () => {
    expect(insertTab("ab", 2, 4).text).toBe("  ");
    expect(indentUnit(["a", "  b", "    c"])).toBe(2);
    expect(indentUnit(["a", "    b"])).toBe(4);
    expect(insertTab("", 0, 4).text).toBe("    ");
    expect(insertTab("\nx", 0, 4).text).toBe("    ");
  });
});

describe("indentSelection", () => {
  it("indenta più righe e mantiene la selezione", () => {
    const r = run("a\nb\nc", 0, 5)!;
    expect(r.text).toBe("    a\n    b\n    c");
    expect([r.a, r.b]).toEqual([0, 17]);
  });
  it("selezione che parte a metà riga: inizio spostato", () => {
    const r = run("ab\ncd", 1, 4)!;
    expect(r.text).toBe("    ab\n    cd");
    expect(r.text.slice(r.a, r.b)).toBe("b\n    c");
  });
  it("non indenta la riga dove la selezione finisce a inizio riga", () => {
    const r = run("a\nb\nc", 0, 4)!; // "a\nb\n"
    expect(r.text).toBe("    a\n    b\nc");
    expect(r.b).toBe(r.text.indexOf("c"));
  });
  it("non indenta le righe vuote", () => {
    expect(run("a\n\nb", 0, 4)!.text).toBe("    a\n\n    b");
  });
  it("ultima riga senza a-capo e prima riga", () => {
    expect(run("x\ny", 2, 3)!.text).toBe("x\n    y");
    expect(run("\nx", 0, 2)!.text).toBe("\n    x");
  });
  it("outdent toglie fino a unit spazi, nessun carattere perso", () => {
    const r = run("      a\n  b\nc", 0, 13, true)!;
    expect(r.text).toBe("  a\nb\nc");
    expect([r.a, r.b]).toEqual([0, r.text.length]);
  });
  it("outdent con cursore dentro l'indentazione resta a inizio riga", () => {
    const r = run("    a", 2, 2, true)!;
    expect(r.text).toBe("a");
    expect(r.a).toBe(0);
  });
  it("outdent senza nulla da togliere = null", () => {
    expect(run("a\nb", 0, 3, true)).toBeNull();
  });
  it("outdent toglie anche una tabulazione", () => {
    expect(run("\ta", 0, 2, true)!.text).toBe("a");
  });
  it("unit 2", () => {
    expect(run("a\nb", 0, 3, false, 2)!.text).toBe("  a\n  b");
  });
  it("indentare e de-indentare è reversibile", () => {
    const v = "if x:\n    y\n\nz";
    const i = run(v, 0, v.length)!;
    const o = run(i.text, i.a, i.b, true)!;
    expect(o.text).toBe(v);
  });
});

describe("enterWithIndent", () => {
  it("copia l'indentazione fino al cursore", () => {
    const e = enterWithIndent("    foo", 7, 7);
    expect(applyEdit("    foo", e)).toBe("    foo\n    ");
    expect(e.selStart).toBe(12);
  });
  it("cursore dentro l'indentazione: copia solo la parte prima", () => {
    expect(enterWithIndent("    foo", 2, 2).text).toBe("\n  ");
  });
  it("sostituisce la selezione", () => {
    expect(applyEdit("ab cd", enterWithIndent("ab cd", 2, 3))).toBe("ab\ncd");
  });
  it("prima riga vuota, posizione 0", () => {
    expect(enterWithIndent("\n  x", 0, 0).text).toBe("\n");
  });
});

describe("changedLines", () => {
  const o = ["a", "b", "c"];
  it("nessuna modifica", () => expect(changedLines(o, o)).toEqual([false, false, false]));
  it("riga modificata", () => expect(changedLines(o, ["a", "X", "c"])).toEqual([false, true, false]));
  it("riga inserita", () => expect(changedLines(o, ["a", "b", "n", "c"])).toEqual([false, false, true, false]));
  it("riga rimossa", () => expect(changedLines(o, ["a", "c"])).toEqual([false, false]));
  it("vuoto", () => expect(changedLines(o, [""])).toEqual([true]));
  it("oltre il limite non esplode", () => {
    const big = Array.from({ length: 5000 }, (_, i) => String(i));
    expect(changedLines(big, big).every(Boolean)).toBe(true);
  });
});

describe("normalizeForSubmit", () => {
  const o = ["a", "b"];
  it("identico = null", () => expect(normalizeForSubmit("a\nb", o)).toBeNull());
  it("rimuove \\r", () => expect(normalizeForSubmit("a\r\nc", o)).toEqual(["a", "c"]));
  it("riga vuota finale mantenuta", () => expect(normalizeForSubmit("a\nb\n", o)).toEqual(["a", "b", ""]));
  it("troppe righe = null", () => expect(normalizeForSubmit("x\n".repeat(250), o)).toBeNull());
  it("troppi byte = null", () => expect(normalizeForSubmit("é".repeat(6000), o)).toBeNull());
});
