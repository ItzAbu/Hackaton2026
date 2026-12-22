import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameApi } from "../../gameApi";
import { isSiteKind, itemSize, LAYOUT_DEFS, NO_COLLIDE, PROP_SIZE } from "../../../game/engine/layouts";
import { OFFICE_KINDS } from "../../../game/engine/ufficio/layouts";
import { mockSecrets } from "../mockCatalog";
import { assistenzaCatalog } from "../assistenza/catalog";
import { contabileCatalog } from "./catalog";

// I due giochi d'ufficio hanno le stesse regole: arredi solo a parete, prove pratiche e teoriche, niente linguaggio.
const GAMES = [["contabile", "Contabile", contabileCatalog], ["assistenza", "Assistenza clienti", assistenzaCatalog]] as const;
const VIEWS = { ledger: "match", documents: "choice", calculator: "numeric", procedure: "sequence" } as const;

describe.each(GAMES)("catalogo %s", (_role, _title, catalog) => {
  it("5 stanze con prove pratiche e teoriche, soluzioni accettate, viste coerenti con il tipo", () => {
    const pool = catalog.flatMap((r) => r.pool);
    expect(new Set(pool.map((p) => p.id)).size).toBe(pool.length);
    for (const r of catalog) {
      expect(r.pool.length).toBeGreaterThan(r.pick);
      expect(r.props.filter((p) => p.slot)).toHaveLength(r.pick);
      expect(new Set(r.pool.map((p) => "view" in p.data && !!p.data.view)).size, r.id).toBe(2);
    }
    for (const p of pool) {
      expect(mockSecrets[p.id].check(mockSecrets[p.id].solutionFor()), p.id).toBe(true);
      const view = "view" in p.data ? p.data.view : undefined;
      if (view) expect(p.type, p.id).toBe(VIEWS[view as keyof typeof VIEWS]);
    }
  });
});

it("nessun arredo d'ufficio ha il nome di uno del cantiere", () => expect(OFFICE_KINDS.filter(isSiteKind)).toEqual([]));

// Altezza delle prop che coprono il muro alle loro spalle
const TALL: Record<string, number> = { "filing-cabinet": 1.62, "ledger-shelf": 2.12, "calculator-desk": 1.2, safe: 1.12, whiteboard: 2.42, desk: 1.38, cabinet: 1.42, plant: 1.6, terminal: 1.5, "log-monitor": 2.45 };

describe.each([...contabileCatalog, ...assistenzaCatalog].map((r) => [r.layout, r] as const))("arredi di %s", (layout, room) => {
  it("niente ingombri a terra e niente oggetti a parete sovrapposti tra loro, alle prop o alla porta", () => {
    const L = LAYOUT_DEFS[layout];
    expect(L.items.filter((i) => !NO_COLLIDE.has(i.k))).toEqual([]);
    // [parete, inizio, fine, basso, alto] lungo la parete
    type Span = [string, number, number, number, number, string];
    const side = (x: number, z: number, ry: number) => (Math.abs(Math.sin(ry)) > 0.5 ? (x < 0 ? "O" : "E") : z < 0 ? "N" : "S");
    const spans: Span[] = [["N", -0.65, 0.65, 0, 2.25, "porta"]];
    for (const p of room.props) {
      const [x, , z] = p.position;
      if (p.type === "door") continue;
      const s = side(x, z, p.rotationY ?? 0);
      const c = s === "O" || s === "E" ? z : x;
      const w = PROP_SIZE[p.type][0];
      const nearWall = s === "N" ? z < -L.depth / 2 + 1 : true; // la pianta in un angolo a sud non copre la parete nord
      if (nearWall) spans.push([s, c - w / 2, c + w / 2, 0, TALL[p.type], p.id]);
    }
    for (const i of L.items) {
      if (i.k === "rug") continue;
      const [w, , h] = itemSize(i);
      const s = side(i.x, i.z, i.ry ?? 0);
      const c = s === "O" || s === "E" ? i.z : i.x;
      const y = i.y ?? 1.8;
      expect(Math.abs(c) + w / 2, `${i.k} esce dalla parete`).toBeLessThanOrEqual((s === "O" || s === "E" ? L.depth : L.width) / 2);
      expect(y + h / 2, `${i.k} tocca il soffitto`).toBeLessThan(L.height);
      spans.push([s, c - w / 2, c + w / 2, y - h / 2, y + h / 2, `${i.k}@${c}`]);
    }
    const bad: string[] = [];
    spans.forEach((a, i) => spans.slice(0, i).forEach((b) => {
      if (a[0] === b[0] && a[1] < b[2] && a[2] > b[1] && a[3] < b[4] && a[4] > b[3]) bad.push(`${a[0]}: ${a[5]} su ${b[5]}`);
    }));
    expect(bad).toEqual([]);
  });
});

describe.each(GAMES)("mockApi con token demo-%s", (role, title, catalog) => {
  const T = `demo-${role}`;
  let api: GameApi;
  beforeEach(async () => {
    vi.resetModules();
    api = (await import("../mockApi")).mockApi;
  });
  it("si gioca fino in fondo, senza linguaggio e senza soluzioni nella risposta", async () => {
    expect((await api.getPlay(T)).role).toEqual({ id: role, title, usesLanguages: false });
    await api.consent(T, "2026-12-17");
    await api.start(T);
    for (const c of catalog) {
      const room = await api.getRoom(T, c.id);
      expect(room.role).toBe(role);
      expect(JSON.stringify(room)).not.toContain("solution");
      for (const p of room.puzzles) await api.devSolve!(T, c.id, p.id);
    }
    expect(await api.finish(T)).toMatchObject({ roomsSolved: 5, totalPuzzles: 18 });
  }, 60000);
});
