import { describe, expect, it } from "vitest";
import { fFigure, fSourceDate, isHttps } from "./fmt";

describe("contenuti admin", () => {
  it("distingue zero da cifra non trovata", () => {
    expect(fFigure(null, "EUR")).toBe("non trovato");
    expect(fFigure(0, "EUR")).toBe("0 EUR");
    expect(fFigure(12.5, "%")).toBe("12,5 %");
    expect(fFigure(3, "")).toBe("3");
  });
  it("non inventa giorno e mese se la fonte dà solo l'anno", () => {
    expect(fSourceDate("2025")).toBe("2025");
    expect(fSourceDate("")).toBe("non indicata");
    expect(fSourceDate("2026-12-22")).toContain("2026");
    expect(fSourceDate("2026-12-22")).not.toBe("2026-12-22");
  });
  it("accetta solo link https", () => {
    expect(isHttps("https://example.com")).toBe(true);
    expect(isHttps("http://example.com")).toBe(false);
    expect(isHttps("javascript:alert(1)")).toBe(false);
    expect(isHttps(null)).toBe(false);
  });
});
