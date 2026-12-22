import { describe, expect, it } from "vitest";
import { followHead, gazeMove, rigFor, snapTurn, stickWalk, toRoom, yawOf, type Area, type XrBody } from "./xrMotion";

const free: Area = { width: 10, depth: 10, boxes: [] };
const body = (x = 0, z = 0): XrBody => ({ rig: { x, z, yaw: 0 }, x, z, tx: x, tz: z });

describe("movimento nel visore", () => {
  it("lo scatto di 30 gradi non sposta la testa e gira lo sguardo a sinistra", () => {
    const rig = rigFor(0.4, 0.7, -0.3, 2, 1);
    expect(toRoom(rig, 0.7, -0.3).x).toBeCloseTo(2);
    const next = snapTurn(rig, 2, 1, Math.PI / 6);
    const h = toRoom(next, 0.7, -0.3);
    expect(h.x).toBeCloseTo(2);
    expect(h.z).toBeCloseTo(1);
    expect(next.yaw).toBeCloseTo(0.4 + Math.PI / 6);
  });

  it("avanti segue lo sguardo e la diagonale non è più veloce", () => {
    const m = gazeMove(Math.PI / 2, 1, 0, 1);
    expect(m.vx).toBeCloseTo(-1);
    expect(yawOf(m.vx, m.vz)).toBeCloseTo(Math.PI / 2);
    const d = gazeMove(0, 1, 1, 1);
    expect(Math.hypot(d.vx, d.vz)).toBeCloseTo(1);
  });

  it("i passi fisici muovono la testa ma mai la telemetria", () => {
    const b = body();
    followHead(b, 0.8, -0.5, free);
    expect([b.x, b.z]).toEqual([0.8, -0.5]);
    expect([b.tx, b.tz]).toEqual([0, 0]);
    expect(stickWalk(b, 0.1, 0, free)).toBe(true);
    expect(b.tx).toBeCloseTo(0.1);
    expect(b.tz).toBe(0);
  });

  it("contro un ostacolo la testa si ferma e il rig si sposta", () => {
    const a: Area = { ...free, boxes: [{ minX: 1, maxX: 2, minZ: -1, maxZ: 1 }] };
    const b = body(0.6, 0);
    followHead(b, 0.5, 0.2, a);
    expect([b.x, b.z]).toEqual([0.6, 0.2]);
    const h = toRoom(b.rig, 0.5, 0.2);
    expect(h.x).toBeCloseTo(0.6);
    expect(h.z).toBeCloseTo(0.2);
    expect(stickWalk(b, 0.2, 0, a)).toBe(false);
    expect(b.tx).toBe(0.6);
  });

  it("la telemetria resta nella stanza", () => {
    const b = body(4.5, 0);
    followHead(b, -3, 0, free);
    stickWalk(b, 2, 0, free);
    expect(b.tx).toBeCloseTo(4.65);
  });
});
