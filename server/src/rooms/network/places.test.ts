// Posti dei componenti su pareti e soffitto (stanza el-apprendista). Il layout del web è solo letto: se manca, la geometria si salta.
import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { getRoom, toPublicRoom } from "../catalog.js";
import type { NetworkNode, NetworkPlace, Room } from "../types.js";
import { PARTS } from "./parts.js";

vi.mock("./enabled.js", () => ({ NETWORK_ENABLED: true }));

const url = new URL("../../../../web/src/game/engine/layouts.ts", import.meta.url);
const L_ENGINE: any = existsSync(url) ? await import(/* @vite-ignore */ url.href) : null;

const room = getRoom("el-apprendista")!;
const places = Object.entries(room.places!).flatMap(([type, list]) => list.map((place) => ({ type, place })));
const view = (r: Room, ids: string[]) =>
  toPublicRoom(r, { puzzleIds: ids, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });
const nodes = (ids: string[]) => view(room, ids).puzzles[0].data.nodes as NetworkNode[];

describe.skipIf(!L_ENGINE)("posti liberi e raggiungibili", () => {
  const L = L_ENGINE?.LAYOUT_DEFS[room.scene.layout];
  const [W, D, H] = [L?.width, L?.depth, L?.height];
  /** punto della stanza [x, z] di un posto */
  const at = ({ surface, x, y }: NetworkPlace): [number, number] =>
    surface === "ceiling" ? [x, y] : surface === "north" ? [x, -D / 2] : surface === "south" ? [-x, D / 2]
      : surface === "west" ? [-W / 2, -x] : [W / 2, x];
  // il faretto a luci spente di RoomLights.tsx sta al centro del soffitto
  const things = () => [
    { id: "faretto", box: L_ENGINE.footprint(0, 0, 0.16, 0.16, 0), top: H },
    ...L.items.map((it: any) => {
      const [w, d, h] = L_ENGINE.itemSize(it);
      // le prop appese hanno y al centro o in basso; i teli e il nastro stanno a terra
      const top = ["tarp", "cardboard", "tape"].includes(it.k) ? 0 : it.y !== undefined ? it.y + h / 2 : h;
      return { id: it.k, box: L_ENGINE.footprint(it.x, it.z, w, d, it.ry ?? 0), top: ["lamp", "hangcables", "vduct"].includes(it.k) ? H : top };
    }),
    ...room.scene.props.map((p) => {
      const [w, d] = L_ENGINE.PROP_SIZE[p.type] ?? [1.4, 0.2]; // la porta non ha ingombro
      return { id: p.id, box: L_ENGINE.footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0), top: 2.3 };
    }),
  ];

  it.each(places)("$type", ({ type, place }) => {
    const { w, h } = PARTS[type];
    const [x, z] = at(place);
    const ceiling = place.surface === "ceiling";
    const side = place.surface === "east" || place.surface === "west";
    expect(Math.abs(x) + (ceiling ? w / 2 : 0)).toBeLessThanOrEqual(W / 2);
    expect(Math.abs(z) + (ceiling ? h / 2 : 0)).toBeLessThanOrEqual(D / 2);
    if (!ceiling) expect(place.y - h / 2 > 0 && place.y + h / 2 < H).toBe(true);
    // ingombro del componente: sul soffitto il suo quadrato, sulla parete una fascia di 60 cm davanti
    const zone = ceiling ? L_ENGINE.footprint(x, z, w, h, 0)
      : L_ENGINE.footprint(x - (side ? Math.sign(x) * 0.3 : 0), z - (side ? 0 : Math.sign(z) * 0.3), w, 0.6, side ? Math.PI / 2 : 0);
    const low = ceiling ? H - 0.3 : place.y - h / 2;
    const blocking = things().filter(({ box, top }) =>
      top > low && box.minX < zone.maxX && box.maxX > zone.minX && box.minZ < zone.maxZ && box.maxZ > zone.minZ);
    expect(blocking.map((b) => b.id)).toEqual([]);
    // qualche passo dalla parete di montaggio
    const wall = room.scene.props.find((p) => p.type === "install-wall")!.position;
    const steps = Math.hypot(x - wall[0], z - wall[2]);
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(6);
  });

  it("posti distanti tra loro almeno quanto i componenti", () => {
    for (const [i, a] of places.entries())
      for (const b of places.slice(i + 1).filter((o) => o.place.surface === a.place.surface)) {
        const gap = Math.hypot(a.place.x - b.place.x, a.place.y - b.place.y);
        expect(gap).toBeGreaterThanOrEqual(Math.max(PARTS[a.type].w, PARTS[b.type].w));
      }
  });
});

it("solo i nodi dei tipi con un posto hanno place, e il catalogo non cambia", () => {
  for (const id of ["el-1-20", "el-1-21"]) {
    for (const n of nodes([id])) expect(n.place).toEqual(room.places![n.type]?.[0]);
    const puzzle = room.puzzles.find((p) => p.id === id)!;
    expect(JSON.stringify(puzzle.data)).not.toContain("place");
  }
  expect(nodes(["el-1-20"]).filter((n) => n.place).map((n) => n.type)).toEqual(["interruttore", "lampada"]);
  expect(JSON.stringify(view(room, ["el-1-20"]))).not.toContain("places");
});

it("i nodi in più restano sulla parete di montaggio", () => {
  const puzzle = room.puzzles.find((p) => p.id === "el-1-20")!;
  const list = puzzle.data.nodes as NetworkNode[];
  const lamp = list.find((n) => n.type === "lampada")!;
  const twice = { ...room, puzzles: [{ ...puzzle, data: { ...puzzle.data, nodes: [...list, { ...lamp, id: "l2" }] } }] };
  const out = view(twice, ["el-1-20"]).puzzles[0].data.nodes as NetworkNode[];
  expect(out.find((n) => n.id === "l2")!.place).toBeUndefined();
});

it("la risposta giusta resta giusta", () => {
  const F = "marrone";
  const links = [["q.L", "i.1", F], ["i.2", "l.L", F], ["q.N", "l.N", "blu"], ["q.PE", "l.PE", "giallo-verde"]]
    .map(([from, to, material]) => ({ from, to, material }));
  expect(evaluatePuzzle(room.puzzles.find((p) => p.id === "el-1-20")!, { links })).toEqual({ valid: true, correct: true });
});

it("tempi: 20 s a componente, sulla stanza quelli dell'impianto più lungo", () => {
  const sec = (id: string) => room.puzzles.find((p) => p.id === id)!.expectedSec;
  expect(room.timeLimitSec).toBe(400);
  expect(sec("el-1-20") - sec("el-1-21")).toBe(20);
});

it("spenti: stanza pubblica senza place e con il tempo di prima", async () => {
  vi.resetModules();
  vi.doMock("./enabled.js", () => ({ NETWORK_ENABLED: false }));
  const off = await import("../catalog.js");
  const r = off.getRoom("el-apprendista")!;
  expect(r.timeLimitSec).toBe(360);
  expect(JSON.stringify(view(r, r.puzzles.map((p) => p.id)))).not.toMatch(/"place|install-wall/);
});
