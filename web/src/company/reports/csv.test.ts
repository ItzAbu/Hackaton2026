import { describe, expect, it } from "vitest";
import { formatCell, toCsv } from "./csv";

describe("formatCell", () => {
  it("usa la virgola decimale per i numeri", () => {
    expect(formatCell(0.5)).toBe("0,5");
    expect(formatCell(12)).toBe("12");
    expect(formatCell(-3.25)).toBe("-3,25");
  });
  it("lascia vuoti null e undefined", () => {
    expect(formatCell(null)).toBe("");
    expect(formatCell(undefined)).toBe("");
  });
  it("mette tra virgolette e raddoppia le virgolette", () => {
    expect(formatCell('Mario "Rossi"')).toBe('"Mario ""Rossi"""');
    expect(formatCell("a;b")).toBe('"a;b"');
    expect(formatCell("a\nb")).toBe('"a\nb"');
  });
  it("blocca la CSV injection", () => {
    expect(formatCell("=SOMMA(A1)")).toBe("'=SOMMA(A1)");
    expect(formatCell("+39 333")).toBe("'+39 333");
    expect(formatCell("-1")).toBe("'-1");
    expect(formatCell("@cmd")).toBe("'@cmd");
    expect(formatCell("\tx")).toBe("'\tx");
    expect(formatCell("\rx")).toBe('"\'\rx"');
  });
});

describe("toCsv", () => {
  it("inizia con il BOM e usa ; e CRLF", () => {
    const csv = toCsv({ headers: ["a", "b"], rows: [["x", 1.5]] });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe("a;b\r\nx;1,5\r\n");
  });
});
