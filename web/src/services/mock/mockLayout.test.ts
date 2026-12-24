// Controlla che le prop del catalogo finto stiano bene nei layout del motore:
// dentro la stanza, non dentro i mobili, e raggiungibili a piedi dal punto di partenza.
import { describe, expect, it } from "vitest";
import { mockCatalog } from "./mockCatalog";
import { assistenzaCatalog } from "./assistenza/catalog";
import { contabileCatalog } from "./contabile/catalog";
import { elettricistaCatalog } from "./elettricista/catalog";
import { sistemistaCatalog } from "./sistemista/catalog";
import { LAYOUT_DEFS, NO_COLLIDE, PROP_SIZE, footprint, itemSize, type Box } from "../../game/engine/layouts";

const R = 0.3; // raggio del giocatore (Player.tsx)
const REACH = 2.3; // il dito arriva a 2.5 m: un po' di margine
const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

for (const room of [...mockCatalog, ...elettricistaCatalog, ...contabileCatalog, ...assistenzaCatalog, ...sistemistaCatalog]) {
  const L = LAYOUT_DEFS[room.layout];
  // Layout non ancora creato dal motore (es. cantiere-*): si salta con un messaggio, i controlli partono appena esiste.
  if (!L) {
    describe.skip(`${room.id} (${room.layout}) - layout non ancora nel motore`, () => {
      it("controlli saltati", () => {});
    });
    continue;
  }
  describe(`${room.id} (${room.layout})`, () => {
    const decor = L.items.filter((it) => !NO_COLLIDE.has(it.k)).map((it) => {
      const [w, d] = itemSize(it);
      return { name: it.k, box: footprint(it.x, it.z, w, d, it.ry ?? 0) };
    });
    const props = room.props.filter((p) => p.type !== "door").map((p) => {
      const [w, d] = PROP_SIZE[p.type] ?? [1, 1];
      return { id: p.id, p, box: footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0) };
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
      const boxes = [...decor.map((d) => d.box), ...props.map((p) => p.box)];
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
      const unreachable = room.props.filter((p) => !reachable(p.position[0], p.position[2])).map((p) => p.id);
      expect(unreachable).toEqual([]);
    });
  });
}
