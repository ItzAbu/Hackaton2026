import { describe, expect, it } from "vitest";
import { nextQuality, SCALES, type Quality } from "./quality";

const run = (fps: number[], from: Quality = { level: 0, low: -1 }) => fps.reduce(nextQuality, from);

describe("nextQuality", () => {
  it("scende un gradino solo dopo due finestre lente di fila, senza contare l'avvio", () => {
    expect(run([5]).level).toBe(0);
    expect(run([5, 5]).level).toBe(0);
    expect(run([5, 5, 5]).level).toBe(1);
  });
  it("un rallentamento breve non cambia nulla", () => {
    expect(run([60, 5, 60, 5, 20, 5, 60]).level).toBe(0);
  });
  it("dopo un gradino aspetta di nuovo, poi si ferma all'ultimo", () => {
    expect(run([5, 5, 5, 5, 5]).level).toBe(1);
    expect(run([5, 5, 5, 5, 5, 5]).level).toBe(2);
    expect(run(Array(50).fill(5)).level).toBe(SCALES.length - 1);
  });
  it("non risale: nessuna oscillazione attorno alla soglia", () => {
    expect(run([5, 5, 5, 60, 60, 60, 60]).level).toBe(1);
  });
});
