import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { quatFromOrientation } from "./gyro";

// direzione dello sguardo della camera (in three la camera guarda verso -Z)
const forward = (q: ReturnType<typeof quatFromOrientation>) => new Vector3(0, 0, -1).applyQuaternion(q);

describe("quatFromOrientation", () => {
  it("telefono verticale davanti agli occhi, alpha 0: la camera guarda avanti", () => {
    const f = forward(quatFromOrientation(0, 90, 0, 0));
    expect(f.x).toBeCloseTo(0, 6);
    expect(f.y).toBeCloseTo(0, 6);
    expect(f.z).toBeCloseTo(-1, 6);
  });

  it("alpha 90: girata di 90 gradi a sinistra", () => {
    const f = forward(quatFromOrientation(90, 90, 0, 0));
    expect(f.x).toBeCloseTo(-1, 6);
    expect(f.y).toBeCloseTo(0, 6);
    expect(f.z).toBeCloseTo(0, 6);
  });

  it("schermo in landscape (90 gradi): lo sguardo resta avanti", () => {
    const f = forward(quatFromOrientation(0, 90, 0, 90));
    expect(f.z).toBeCloseTo(-1, 6);
    expect(Math.abs(f.x)).toBeLessThan(1e-6);
  });

  it("valori mancanti o non finiti non producono NaN", () => {
    const q = quatFromOrientation(NaN, Infinity, 0, NaN);
    for (const v of [q.x, q.y, q.z, q.w]) expect(Number.isNaN(v)).toBe(false);
    const f = forward(q);
    expect(Number.isNaN(f.x) || Number.isNaN(f.y) || Number.isNaN(f.z)).toBe(false);
  });
});
