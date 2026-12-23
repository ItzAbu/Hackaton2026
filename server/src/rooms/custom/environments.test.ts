// Ogni arredo ammesso, in ogni punto, deve stare bene nel layout vero del motore, qualunque cosa ci sia negli altri punti.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NETWORK_ENABLED } from "../network/enabled.js";
import { ACTIVITY_KINDS, ENVIRONMENTS, findEnvironment, propPosition, type EnvironmentPoint } from "./environments.js";
import { decorBoxes, overlap, placementProblems, unreachable, type Box, type Placed } from "./layout-rules.js";

const url = new URL("../../../../web/src/game/engine/layouts.ts", import.meta.url);
const ENGINE: any = existsSync(url) ? await import(/* @vite-ignore */ url.href) : null;

it("sei ambienti con sei punti, id unici e ogni attività possibile in almeno un ambiente", () => {
  expect(ENVIRONMENTS.map((e) => e.id)).toEqual(["cantiere", "ufficio", "archivio", "assistenza", "magazzino", "negozio"]);
  for (const e of ENVIRONMENTS) {
    expect(new Set(e.points.map((p) => p.id)).size).toBe(6);
    for (const p of e.points) expect(new Set(p.props.map((x) => x.type)).size).toBe(p.props.length);
  }
  const kinds = new Set(ENVIRONMENTS.flatMap((e) => e.points.flatMap((p) => p.props.flatMap((x) => x.kinds))));
  expect([...kinds].sort()).toEqual(ACTIVITY_KINDS.filter((k) => NETWORK_ENABLED || k !== "network").sort());
});

describe.skipIf(!ENGINE)("arredi nei layout", () => {
  const boxOf = (envId: string, p: EnvironmentPoint, type: string): Box => {
    const [x, , z] = propPosition(findEnvironment(envId)!, p, type);
    const [w, d] = ENGINE.PROP_SIZE[type];
    return ENGINE.footprint(x, z, w, d, p.rotationY);
  };
  /** Ingombro che contiene tutti gli arredi ammessi nel punto: se regge questo, regge ogni combinazione. */
  const envelope = (envId: string, p: EnvironmentPoint): Placed => {
    const b = p.props.map((x) => boxOf(envId, p, x.type));
    return { id: p.id, box: {
      minX: Math.min(...b.map((x) => x.minX)), maxX: Math.max(...b.map((x) => x.maxX)),
      minZ: Math.min(...b.map((x) => x.minZ)), maxZ: Math.max(...b.map((x) => x.maxZ)),
    } };
  };

  for (const env of ENVIRONMENTS) {
    describe(env.id, () => {
      const L = ENGINE.LAYOUT_DEFS[env.layout];
      it("il layout esiste e ha le misure dichiarate", () => expect([L?.width, L?.depth]).toEqual([env.width, env.depth]));

      for (const p of env.points) for (const { type } of p.props) {
        it(`${p.id}: ${type}, con gli altri punti al massimo ingombro`, () => {
          expect(ENGINE.PROP_SIZE[type]).toBeTruthy();
          const box = boxOf(env.id, p, type);
          const decor = decorBoxes(ENGINE, L);
          const props = [{ id: p.id, box }, ...env.points.filter((o) => o !== p).map((o) => envelope(env.id, o))];
          expect(placementProblems(L, decor, props)).toEqual([]);
          const targets = [...env.points, { id: "porta", x: 0, z: -L.depth / 2 + 0.1 }];
          expect(unreachable(L, [...decor, ...props].map((x) => x.box), targets)).toEqual([]);
          // il passaggio davanti alla porta resta libero
          expect(overlap(box, { minX: -1, maxX: 1, minZ: -L.depth / 2, maxZ: -L.depth / 2 + 1.5 })).toBe(false);
          // vicino al muro: ciò che è appeso non deve restare sospeso in aria (la lavagna ha i piedi)
          const gap = Math.min(box.minX + L.width / 2, L.width / 2 - box.maxX, box.minZ + L.depth / 2);
          const max = ["electrical-panel", "junction-box", "install-wall"].includes(type) ? 0.01 : type === "whiteboard" ? 0.3 : 0.17;
          expect(gap).toBeLessThan(max);
        });
      }
    });
  }
});
