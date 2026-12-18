import { describe, expect, it } from "vitest";
import { joystickVector } from "./touchInput";

describe("joystickVector", () => {
  it("al centro dà zero", () => {
    expect(joystickVector(0, 0, 100)).toEqual({ x: 0, y: 0 });
  });

  it("dentro la zona morta dà zero", () => {
    // 5 px su raggio 100 = 0.05, sotto la zona morta di default (0.12)
    expect(joystickVector(5, 0, 100)).toEqual({ x: 0, y: 0 });
    expect(joystickVector(0, -5, 100)).toEqual({ x: 0, y: 0 });
  });

  it("oltre il raggio la lunghezza è 1", () => {
    const v = joystickVector(300, 0, 100);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 6);
    expect(v.x).toBeCloseTo(1, 6);
    expect(v.y).toBeCloseTo(0, 6);
    const d = joystickVector(300, 400, 100);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 6);
  });

  it("trascinare verso l'alto dello schermo (dy negativo) dà y positivo", () => {
    const v = joystickVector(0, -50, 100);
    expect(v.y).toBeGreaterThan(0);
    expect(v.x).toBeCloseTo(0, 6);
  });

  it("a destra dà x positivo", () => {
    expect(joystickVector(50, 0, 100).x).toBeGreaterThan(0);
  });
});
