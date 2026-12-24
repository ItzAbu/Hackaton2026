// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearProgress, finish, isDue, isSaved, LAST, NOT_STARTED, reach, readProgress, review, saveLesson } from "./progress";

const KEY = "skillescape.learn";
beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); clearProgress(); });

it("ripassi dopo 2 e 7 giorni, contati a giorni di calendario; in ritardo restano distanti", () => {
  const end = new Date(2026, 11, 30, 23, 50);
  const done = finish(reach(NOT_STARTED, 4), end);
  expect(done).toEqual({ step: LAST, reviews: 0, next: "2027-01-01" });
  expect(isDue(done, new Date(2026, 11, 31, 23, 59))).toBe(false);
  expect(isDue(done, new Date(2027, 0, 1, 0, 1))).toBe(true);
  expect(finish(done, new Date(2027, 5, 1))).toBe(done);

  const first = review(done, new Date(2027, 0, 1, 8));
  expect(first.next).toBe("2027-01-06");
  expect(review(done, new Date(2027, 0, 20)).next).toBe("2027-01-25");
  const second = review(first, new Date(2027, 0, 6));
  expect(second).toEqual({ step: LAST, reviews: 2, next: null });
  expect(isDue(second, new Date(2030, 0, 1))).toBe(false);
});

it("si salva per lezione e si cancella", () => {
  saveLesson("a", { step: 2, reviews: 0, next: null });
  saveLesson("b", { step: LAST, reviews: 1, next: "2027-01-06" });
  expect(readProgress()).toEqual({ a: { step: 2, reviews: 0, next: null }, b: { step: LAST, reviews: 1, next: "2027-01-06" } });
  clearProgress();
  expect(localStorage.getItem(KEY)).toBeNull();
  expect(readProgress()).toEqual({});
});

it("dati rovinati o vecchi: si riparte, senza perdere le lezioni buone", () => {
  for (const bad of ["{", "null", "7", "[]", '{"v":0,"lessons":{"a":{"step":1}}}', '{"v":1}', '{"v":1,"lessons":null}']) {
    localStorage.setItem(KEY, bad);
    expect(readProgress(), bad).toEqual({});
  }
  const good = { step: 3, reviews: 0, next: null };
  localStorage.setItem(KEY, JSON.stringify({ v: 1, lessons: { good, a: null, b: { step: 9, reviews: 0 }, c: { step: LAST, reviews: 0, next: "domani" }, d: { step: LAST, reviews: 0, next: "2027-99-99" }, e: { step: "2" } } }));
  expect(readProgress()).toEqual({ good });
});

it("se il browser non permette di salvare vale finché la pagina è aperta", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("no"); });
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("no"); });
  expect(readProgress()).toEqual({});
  saveLesson("a", { step: 2, reviews: 0, next: null });
  expect(isSaved()).toBe(false);
  expect(readProgress().a.step).toBe(2);
  clearProgress();
  expect(readProgress()).toEqual({});
});
