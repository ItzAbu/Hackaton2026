// Controlli sui cinque layout del cantiere: dimensioni, corridoio e zona di partenza liberi, niente mobili sovrapposti.
import { describe, expect, it } from "vitest";
import { assistenzaCatalog } from "../../../services/mock/assistenza/catalog";
import { contabileCatalog } from "../../../services/mock/contabile/catalog";
import { elettricistaCatalog } from "../../../services/mock/elettricista/catalog";
import { mockCatalog } from "../../../services/mock/mockCatalog";
import { footprint, itemSize, LAYOUT_DEFS, LAYOUTS, NO_COLLIDE, resolveLayout, type Box } from "../layouts";

const EXPECTED: Record<string, [number, number]> = {
  "cantiere-ingresso": [10, 8],
  "cantiere-openspace": [14, 10],
  "cantiere-riunioni": [10, 8],
  "cantiere-locale-tecnico": [12, 10],
  "cantiere-direzione": [10, 10],
};
const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

for (const [id, [w, d]] of Object.entries(EXPECTED)) {
  describe(id, () => {
    const L = LAYOUT_DEFS[id];
    const solid = L.items
      .filter((it) => !NO_COLLIDE.has(it.k))
      .map((it) => {
        const [iw, id2] = itemSize(it);
        return { k: it.k, box: footprint(it.x, it.z, iw, id2, it.ry ?? 0) };
      });

    it("dimensioni e registro", () => {
      expect(LAYOUTS[id]).toMatchObject({ width: w, depth: d, doorWall: "north" });
      expect(L.height).toBeGreaterThanOrEqual(3);
      expect(L.height).toBeLessThanOrEqual(3.2);
      expect(resolveLayout(id).id).toBe(id);
    });

    it("mobili dentro la stanza e non sovrapposti", () => {
      const bad: string[] = [];
      solid.forEach((s, i) => {
        const b = s.box;
        if (b.minX < -w / 2 || b.maxX > w / 2 || b.minZ < -d / 2 || b.maxZ > d / 2) bad.push(`${s.k}#${i} fuori stanza`);
        solid.forEach((o, j) => {
          if (j < i && overlap(b, o.box)) bad.push(`${s.k}#${i} su ${o.k}#${j}`);
        });
      });
      expect(bad).toEqual([]);
    });

    it("corridoio centrale e zona di partenza liberi", () => {
      const corridor: Box = { minX: -0.9, maxX: 0.9, minZ: -d / 2, maxZ: d / 2 };
      const start: Box = { minX: -2.5, maxX: 2.5, minZ: d / 2 - 2, maxZ: d / 2 };
      const bad = solid.filter((s) => overlap(s.box, corridor) || overlap(s.box, start)).map((s) => s.k);
      expect(bad).toEqual([]);
    });

    it("stampa le fasce libere lungo le pareti (profondità 1.5 m)", () => {
      const band = 1.5;
      const free = (axis: "x" | "z", lo: number, hi: number, mk: (a: number, b: number) => Box) => {
        const out: string[] = [];
        let from: number | null = null;
        for (let t = lo; t <= hi + 1e-6; t += 0.1) {
          const ok = !solid.some((s) => overlap(s.box, mk(t, t + 0.1)));
          if (ok && from === null) from = t;
          if ((!ok || t >= hi - 1e-6) && from !== null) {
            const end = ok ? hi : t;
            if (end - from >= 1) out.push(`${from.toFixed(1)}..${end.toFixed(1)}`);
            from = null;
          }
        }
        return `${axis}: ${out.join("  ")}`;
      };
      const lines = [
        "nord (z=-d/2) " + free("x", -w / 2, w / 2, (a, b) => ({ minX: a, maxX: b, minZ: -d / 2, maxZ: -d / 2 + band })),
        "sud  (z=+d/2) " + free("x", -w / 2, w / 2, (a, b) => ({ minX: a, maxX: b, minZ: d / 2 - band, maxZ: d / 2 })),
        "ovest (x=-w/2) " + free("z", -d / 2, d / 2, (a, b) => ({ minX: -w / 2, maxX: -w / 2 + band, minZ: a, maxZ: b })),
        "est (x=+w/2) " + free("z", -d / 2, d / 2, (a, b) => ({ minX: w / 2 - band, maxX: w / 2, minZ: a, maxZ: b })),
      ];
      console.log(`\n[${id}] ${w}x${d}\n  ` + lines.join("\n  "));
      expect(lines.length).toBe(4);
    });
  });
}

// RoomScene spegne le luci in base a def.site, non al ruolo: per i quattro giochi deve voler dire "solo l'elettricista"
it("cantiere: tutte e sole le stanze dell'elettricista", () => {
  const site = (rooms: { layout: string }[]) => rooms.map((r) => !!resolveLayout(r.layout).def.site);
  expect(site(elettricistaCatalog)).toEqual(elettricistaCatalog.map(() => true));
  expect(site([...mockCatalog, ...contabileCatalog, ...assistenzaCatalog, { layout: "reception" }])).not.toContain(true);
});
