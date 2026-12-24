// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { ApiError, type HintResult, type Room } from "../types/api";
import type { GameApi } from "../services";
import { englishApi } from "../services/englishApi";
import { EN } from "./en";
import { calcPress, CALC_START } from "./puzzles/calculator";
import { parseNumber, plainNumber } from "./puzzles/number";
import { setEnglish, tr } from "./text";

const sources = import.meta.glob<string>(["../game/**/*.{ts,tsx}", "../candidate/**/*.{ts,tsx}", "../services/*.ts", "!**/*.test.*"], { query: "?raw", import: "default", eager: true });
const keys = new Set(Object.values(sources).flatMap((code) => [...code.matchAll(/\btr(?:Key)?\(\s*("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]) as string)));
const slots = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join();

afterEach(() => setEnglish(false));

describe("dizionario inglese", () => {
  it("ha tutti i testi del gioco e nessuno in più", () => {
    expect(keys.size).toBeGreaterThan(400);
    expect([...keys].filter((k) => !(k in EN))).toEqual([]);
    expect(Object.keys(EN).filter((k) => !keys.has(k))).toEqual([]);
  });
  it("usa gli stessi valori dell'italiano", () => {
    expect(Object.entries(EN).filter(([it, en]) => slots(it) !== slots(en))).toEqual([]);
  });
});

describe("tr", () => {
  it("resta in italiano finché la partita non è in inglese", () => {
    expect(tr("Enigmi risolti {0} di {1}", 1, 4)).toBe("Enigmi risolti 1 di 4");
    setEnglish(true);
    expect(tr("Enigmi risolti {0} di {1}", 1, 4)).toBe("Puzzles solved: 1 of 4");
    expect(document.documentElement.lang).toBe("en");
  });
});

it("in inglese il punto è il segno dei decimali", () => {
  expect(parseNumber("1.300")).toBe(1300);
  setEnglish(true);
  expect(parseNumber("1.300")).toBe(1.3);
  expect(parseNumber("1,300")).toBe(1300);
  expect(parseNumber("1,300.5")).toBe(1300.5);
  expect(parseNumber("0,5")).toBe(0.5);
  expect(plainNumber(1.5)).toBe("1.5");
  expect(["1", ".", "5", "+", "1", "="].reduce(calcPress, CALC_START).text).toBe("2.5");
});

describe("englishApi", () => {
  const room = {
    title: "Stagista (prova)", scene: { props: [{ id: "porta", label: "Porta" }] },
    puzzles: [{ id: "p", title: "Uno", prompt: "Due", solved: false, type: "choice", data: { options: [{ id: "a", text: "Sì" }] } }],
    en: { title: "Intern (demo)", props: { porta: "Door" }, puzzles: { p: { title: "One", prompt: "Two", data: { options: [{ id: "a", text: "Yes" }] } } } },
  } as unknown as Room;
  const api = englishApi({
    getRoom: async () => room,
    hint: async (): Promise<HintResult> => ({ hint: "Aiuto", en: "Hint", hintNumber: 1, hintsLeft: 0 }),
    answer: async () => { throw new ApiError(429, "rate_limited", "Troppe richieste", 3); },
  } as unknown as GameApi);

  it("mette i testi inglesi al posto di quelli italiani", async () => {
    const r = await api.getRoom("t", "r");
    expect([r.title, r.scene.props[0].label, r.puzzles[0].title, r.puzzles[0].prompt]).toEqual(["Intern (demo)", "Door", "One", "Two"]);
    expect(r.puzzles[0]).toMatchObject({ solved: false, type: "choice", data: { options: [{ id: "a", text: "Yes" }] } });
    expect((await api.hint("t", "r", "p")).hint).toBe("Hint");
  });
  it("riscrive gli errori del server dal codice", async () => {
    setEnglish(true);
    await expect(api.answer("t", "r", "p", { value: 1 })).rejects.toMatchObject({ status: 429, message: "Wait a moment", retryAfterSec: 3 });
  });
});
