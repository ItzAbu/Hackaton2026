// Posti dei componenti su pareti e soffitto (stanze dell'elettricista). Il layout del web è solo letto: se manca, la geometria si salta.
import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { getRoom, roleRoomIds, toPublicRoom } from "../catalog.js";
import type { NetworkMount, NetworkNode, NetworkPiece, NetworkPlace, Room } from "../types.js";
import { PARTS } from "./parts.js";

vi.mock("./enabled.js", () => ({ NETWORK_ENABLED: true }));

const url = new URL("../../../../web/src/game/engine/layouts.ts", import.meta.url);
const L_ENGINE: any = existsSync(url) ? await import(/* @vite-ignore */ url.href) : null;

const room = getRoom("el-apprendista")!;
const rooms = roleRoomIds("elettricista").map((id) => getRoom(id)!).filter((r) => r.places);
const view = (r: Room, ids: string[]) =>
  toPublicRoom(r, { puzzleIds: ids, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });
const mounts = (ids: string[]) => view(room, ids).puzzles[0].data.mounts as NetworkMount[];
const nodes = (ids: string[]) => view(room, ids).puzzles[0].data.nodes as NetworkNode[];

// Ingombri della stanza con il loro intervallo di altezza; teli, cartoni e nastro stanno a terra e non contano
function thingsOf(r: Room) {
  const L = L_ENGINE.LAYOUT_DEFS[r.scene.layout];
  return [
    // il faretto a luci spente di RoomLights.tsx sta al centro del soffitto
    { id: "faretto", box: L_ENGINE.footprint(0, 0, 0.16, 0.16, 0), low: L.height - 0.1, top: L.height },
    ...L.items.filter((it: any) => !["tarp", "cardboard", "tape"].includes(it.k)).map((it: any) => {
      const [w, d, h] = L_ENGINE.itemSize(it);
      // le prop appese hanno y al centro
      const low = it.y === undefined ? 0 : it.y - h / 2;
      const top = ["lamp", "hangcables", "vduct"].includes(it.k) ? L.height : it.y === undefined ? h : it.y + h / 2;
      return { id: it.k, box: L_ENGINE.footprint(it.x, it.z, w, d, it.ry ?? 0), low, top };
    }),
    ...r.scene.props.map((p) => {
      const [w, d] = L_ENGINE.PROP_SIZE[p.type] ?? [1.4, 0.2]; // la porta non ha ingombro
      return { id: p.id, box: L_ENGINE.footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0), low: 0, top: 2.3 };
    }),
  ];
}
const blocking = (r: Room, zone: any, low: number, high: number) => thingsOf(r)
  .filter(({ box, low: from, top }) => top > low && from < high && box.minX < zone.maxX && box.maxX > zone.minX && box.minZ < zone.maxZ && box.maxZ > zone.minZ)
  .map((b) => b.id);
const stockOf = (r: Room) => r.puzzles.flatMap((p) => (p.data.stock ?? []) as NetworkPiece[]);

describe.skipIf(!L_ENGINE).each(rooms)("posti liberi e raggiungibili: $id", (r) => {
  const L = L_ENGINE?.LAYOUT_DEFS[r.scene.layout];
  const [W, D, H] = [L?.width, L?.depth, L?.height];
  // a un punto di fissaggio si può mettere qualsiasi pezzo offerto: conta l'ingombro del più grande
  const largest = { w: Math.max(...stockOf(r).map((s) => s.w)), h: Math.max(...stockOf(r).map((s) => s.h)) };
  const places = Object.entries(r.places!).flatMap(([key, list]) => list.map((place) => ({ key, place, size: PARTS[key] ?? largest })));
  /** punto della stanza [x, z] di un posto */
  const at = ({ surface, x, y }: NetworkPlace): [number, number] =>
    surface === "ceiling" ? [x, y] : surface === "north" ? [x, -D / 2] : surface === "south" ? [-x, D / 2]
      : surface === "west" ? [-W / 2, -x] : [W / 2, x];

  it.each(places)("$key", ({ place, size: { w, h } }) => {
    const [x, z] = at(place);
    const ceiling = place.surface === "ceiling";
    const side = place.surface === "east" || place.surface === "west";
    expect(Math.abs(x) + (ceiling ? w / 2 : 0)).toBeLessThanOrEqual(W / 2);
    expect(Math.abs(z) + (ceiling ? h / 2 : 0)).toBeLessThanOrEqual(D / 2);
    if (!ceiling) expect(place.y - h / 2 > 0 && place.y + h / 2 < H).toBe(true);
    // ingombro del componente: sul soffitto il suo quadrato, sulla parete una fascia di 60 cm davanti
    const zone = ceiling ? L_ENGINE.footprint(x, z, w, h, 0)
      : L_ENGINE.footprint(x - (side ? Math.sign(x) * 0.3 : 0), z - (side ? 0 : Math.sign(z) * 0.3), w, 0.6, side ? Math.PI / 2 : 0);
    expect(blocking(r, zone, ceiling ? H - 0.3 : place.y - h / 2, ceiling ? H : place.y + h / 2)).toEqual([]);
    // qualche passo dalla parete di montaggio
    const wall = r.scene.props.find((p) => p.type === "install-wall")!.position;
    const steps = Math.hypot(x - wall[0], z - wall[2]);
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(11);
  });

  it("posti distanti tra loro almeno quanto i componenti", () => {
    for (const [i, a] of places.entries())
      for (const b of places.slice(i + 1).filter((o) => o.place.surface === a.place.surface)) {
        if (JSON.stringify(a.place) === JSON.stringify(b.place)) continue; // lo stesso posto in due impianti diversi: se ne estrae uno solo
        const gap = Math.hypot(a.place.x - b.place.x, a.place.y - b.place.y);
        expect(gap).toBeGreaterThanOrEqual(Math.max(a.size.w, b.size.w));
      }
  });
});

// Il banco dei pezzi è appeso di fianco alla parete di montaggio: davanti ci si deve poter stare
const wallUrl = new URL("../../../../web/src/game/engine/impianti/wall.ts", import.meta.url);
const WALL_ENGINE: any = existsSync(wallUrl) ? await import(/* @vite-ignore */ wallUrl.href) : null;
const benches = rooms.flatMap((r) => r.puzzles.filter((p) => p.data.stock).map((p) => ({ id: p.id, r, count: (p.data.stock as NetworkPiece[]).length })));

it.skipIf(!L_ENGINE || !WALL_ENGINE).each(benches)("banco di $id: dentro la stanza e con 90 cm liberi davanti", ({ r, count }) => {
  const L = L_ENGINE.LAYOUT_DEFS[r.scene.layout];
  const { position: [px, , pz], rotationY = 0 } = r.scene.props.find((p) => p.type === "install-wall")!;
  const { x, y, w, h } = WALL_ENGINE.benchArea(count);
  // centro della fascia: la parete (dietro, a z -0.15) più 90 cm, nelle coordinate della parete
  const depth = 0.9, lz = -0.15 + depth / 2;
  const cx = px + x * Math.cos(rotationY) + lz * Math.sin(rotationY), cz = pz - x * Math.sin(rotationY) + lz * Math.cos(rotationY);
  const zone = L_ENGINE.footprint(cx, cz, w, depth, rotationY);
  expect(zone.minX >= -L.width / 2 - 0.01 && zone.maxX <= L.width / 2 + 0.01).toBe(true);
  expect(zone.minZ >= -L.depth / 2 - 0.01 && zone.maxZ <= L.depth / 2 + 0.01).toBe(true);
  expect(blocking({ ...r, scene: { ...r.scene, props: r.scene.props.filter((p) => p.type !== "install-wall") } }, zone, 0.05, y + h / 2)).toEqual([]);
});

it("solo i nodi dei tipi con un posto hanno place, e il catalogo non cambia", () => {
  for (const id of ["el-1-20", "el-1-21", "el-1-22"]) {
    for (const n of nodes([id])) expect(n.place).toEqual(room.places![n.type]?.[0]);
    const puzzle = room.puzzles.find((p) => p.id === id)!;
    expect(JSON.stringify(puzzle.data)).not.toContain("place");
    expect(JSON.stringify(view(room, [id]))).not.toContain("places");
  }
  expect(nodes(["el-1-21"]).filter((n) => n.place).map((n) => n.type)).toEqual(["presa"]);
});

it("i punti di fissaggio prendono il posto per id, anche quelli da lasciare liberi; gli altri restano sulla parete", () => {
  expect(mounts(["el-1-20"]).map((m) => [m.id, m.place?.surface])).toEqual([["parete", undefined], ["soffitto", "ceiling"], ["banco", "east"], ["basso", "south"]]);
  expect(mounts(["el-1-22"]).map((m) => [m.id, m.place?.surface])).toEqual([["parete", undefined], ["basso", "south"], ["banco", "east"]]);
});

it("i nodi in più restano sulla parete di montaggio", () => {
  const puzzle = room.puzzles.find((p) => p.id === "el-1-21")!;
  const list = puzzle.data.nodes as NetworkNode[];
  const socket = list.find((n) => n.type === "presa")!;
  const twice = { ...room, puzzles: [{ ...puzzle, data: { ...puzzle.data, nodes: [...list, { ...socket, id: "p2" }] } }] };
  const out = view(twice, ["el-1-21"]).puzzles[0].data.nodes as NetworkNode[];
  expect(out.find((n) => n.id === "p2")!.place).toBeUndefined();
});

it("la risposta giusta resta giusta", () => {
  const links = ["L", "N", "PE"].map((x, i) => ({ from: `q.${x}`, to: `p.${x}`, material: ["marrone-2.5", "blu-2.5", "giallo-verde-2.5"][i] }));
  expect(evaluatePuzzle(room.puzzles.find((p) => p.id === "el-1-21")!, { links })).toEqual({ valid: true, correct: true });
});

it("tempi: 20 s a componente da raggiungere e 20 a pezzo da montare, sulla stanza quelli dell'impianto più lungo", () => {
  const sec = (id: string) => room.puzzles.find((p) => p.id === id)!.expectedSec;
  expect(room.timeLimitSec).toBe(460);
  expect(["el-1-20", "el-1-21", "el-1-22"].map(sec)).toEqual([160, 80, 120]);
});

it("spenti: stanza pubblica senza place e con il tempo di prima", async () => {
  vi.resetModules();
  vi.doMock("./enabled.js", () => ({ NETWORK_ENABLED: false }));
  const off = await import("../catalog.js");
  const r = off.getRoom("el-apprendista")!;
  expect(r.timeLimitSec).toBe(360);
  expect(JSON.stringify(view(r, r.puzzles.map((p) => p.id)))).not.toMatch(/"place|install-wall/);
});
