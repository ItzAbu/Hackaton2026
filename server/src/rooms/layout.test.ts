// Controlla che le prop del catalogo stiano bene nei layout del motore (web/src/game/engine/layouts.ts):
// dentro la stanza, non dentro i mobili, e raggiungibili a piedi dal punto di partenza.
// Il file del frontend è solo letto (import dinamico): se manca, i test si saltano.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROLES, getRoom, roleRoomIds } from "./catalog.js";

const url = new URL("../../../web/src/game/engine/layouts.ts", import.meta.url);
const L_ENGINE: any = existsSync(url) ? await import(/* @vite-ignore */ url.href) : null;

// Misure di docs/room-schema.md per ciò che il motore non ha ancora: appena arriva nel web vale il motore.
const PLANNED_LAYOUTS = Object.fromEntries(
  Object.entries({
    "contabile-ingresso": [10, 8], "contabile-archivio": [12, 10], "contabile-ufficio": [12, 10], "contabile-riunioni": [10, 8], "contabile-direzione": [12, 10],
    "assistenza-accoglienza": [10, 8], "assistenza-resi": [12, 10], "assistenza-centralino": [12, 10], "assistenza-turni": [10, 8], "assistenza-direzione": [12, 10],
  }).map(([k, [width, depth]]) => [k, { width, depth, items: [] }]),
);
const PLANNED_PROPS = { "filing-cabinet": [1.0, 0.6], "ledger-shelf": [1.6, 0.4], "calculator-desk": [1.8, 0.8], safe: [0.8, 0.7] };

const R = 0.3; // raggio del giocatore
const REACH = 2.3; // il dito arriva a 2.5 m: un po' di margine
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

describe.skipIf(!L_ENGINE)("prop nei layout", () => {
  for (const roomId of Object.keys(ROLES).flatMap(roleRoomIds)) {
    const room = getRoom(roomId)!;
    describe(`${room.id} (${room.scene.layout})`, () => {
      const { NO_COLLIDE, footprint, itemSize } = L_ENGINE;
      const PROP_SIZE = { ...PLANNED_PROPS, ...L_ENGINE.PROP_SIZE };
      const L = { ...PLANNED_LAYOUTS, ...L_ENGINE.LAYOUT_DEFS }[room.scene.layout];
      const decor = L.items.filter((it: any) => !NO_COLLIDE.has(it.k)).map((it: any) => {
        const [w, d] = itemSize(it);
        return { name: it.k, box: footprint(it.x, it.z, w, d, it.ry ?? 0) as Box };
      });
      const props = room.scene.props.filter((p) => p.type !== "door").map((p) => {
        const [w, d] = PROP_SIZE[p.type] ?? [1, 1];
        return { id: p.id, box: footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0) as Box };
      });

      it("il layout esiste", () => expect(L).toBeTruthy());

      it("prop dentro la stanza e fuori dai mobili", () => {
        const problems: string[] = [];
        for (const { id, box } of props) {
          if (box.minX < -L.width / 2 || box.maxX > L.width / 2 || box.minZ < -L.depth / 2 || box.maxZ > L.depth / 2) problems.push(`${id} fuori stanza`);
          for (const d of decor) if (overlap(box, d.box)) problems.push(`${id} dentro ${d.name}`);
          for (const o of props) if (o.id < id && overlap(box, o.box)) problems.push(`${id} sovrapposta a ${o.id}`);
        }
        expect(problems).toEqual([]);
      });

      it("tutte le prop e la porta raggiungibili dalla partenza", () => {
        const step = 0.2;
        const boxes: Box[] = [...decor.map((d: any) => d.box), ...props.map((p) => p.box)];
        const nx = Math.floor(L.width / step), nz = Math.floor(L.depth / step);
        const cx = (i: number) => -L.width / 2 + (i + 0.5) * step;
        const cz = (j: number) => -L.depth / 2 + (j + 0.5) * step;
        const free = (x: number, z: number) =>
          Math.abs(x) <= L.width / 2 - R && Math.abs(z) <= L.depth / 2 - R &&
          !boxes.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R);
        const seen = new Set<number>();
        const si = Math.floor((0 + L.width / 2) / step), sj = Math.floor((L.depth / 2 - 1.2 + L.depth / 2) / step);
        expect(free(cx(si), cz(sj))).toBe(true);
        const q = [[si, sj]];
        seen.add(sj * nx + si);
        while (q.length) {
          const [i, j] = q.pop()!;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = i + di, b = j + dj;
            if (a < 0 || b < 0 || a >= nx || b >= nz || seen.has(b * nx + a) || !free(cx(a), cz(b))) continue;
            seen.add(b * nx + a);
            q.push([a, b]);
          }
        }
        const reachable = (x: number, z: number) =>
          [...seen].some((k) => Math.hypot(cx(k % nx) - x, cz(Math.floor(k / nx)) - z) <= REACH);
        const unreachable = room.scene.props.filter((p) => !reachable(p.position[0], p.position[2])).map((p) => p.id);
        expect(unreachable).toEqual([]);
      });
    });
  }
});
