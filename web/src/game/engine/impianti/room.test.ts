import { Mesh, Raycaster, Vector3, type Intersection } from "three";
import { describe, expect, it } from "vitest";
import type { NetworkData, NetworkLink, NetworkPlace } from "../../../types/api";
import { cableRay, devicePicker, placePose, roomCables, roomPicker, roomSpots, toWorld } from "./room";
import { cableRoutes } from "./route";
import { controlPicker, LEVER } from "./wall";

// la stanza el-apprendista: parete di montaggio sul muro sud, porta a nord
const room = { width: 10, depth: 8, height: 3 }, board = { position: [2.2, 0, 3.85] as [number, number, number], rotationY: Math.PI };
const lnpe = (y: number) => [["L", -0.15], ["N", 0], ["PE", 0.15]].map(([id, x]) => ({ id: `${id}`, label: `${id}`, x: +x, y }));
const poles = [{ id: "1", label: "1", x: -0.08, y: -0.13 }, { id: "2", label: "2", x: 0.08, y: -0.13 }];
const data = (places: Record<string, NetworkPlace> = {}): NetworkData => ({
  system: "electric",
  nodes: [
    { id: "q", type: "quadro", label: "Quadro", x: -1.15, y: 1.75, w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
    { id: "i", type: "interruttore", label: "Interruttore", x: -0.38, y: 0.95, w: 0.34, h: 0.4, terminals: poles, place: { surface: "east", x: 2.2, y: 1.1 } },
    { id: "l", type: "lampada", label: "Lampada", x: 0.38, y: 1.75, w: 0.44, h: 0.44, terminals: lnpe(0.13), place: { surface: "ceiling", x: 0.9, y: 0.2 } },
    { id: "p", type: "presa", label: "Presa", x: 0.38, y: 0.95, w: 0.44, h: 0.4, terminals: lnpe(-0.13), place: { surface: "south", x: 2, y: 0.45 } },
  ].map((n) => ({ ...n, place: places[n.id] ?? (n.place as NetworkPlace | undefined) })),
  materials: [{ id: "f", label: "Filo", color: "#7a4522", size: 0.018 }],
});
const link = (from: string, to: string): NetworkLink => ({ from, to, material: "f" });
const all = [link("q.L", "i.1"), link("i.2", "l.L"), link("q.N", "l.N"), link("q.PE", "l.PE"), link("q.L", "p.L"), link("q.N", "p.N"), link("p.PE", "q.PE")];
const base = data(), cables = roomCables(base, all, room, board), spots = roomSpots(base, room, board);
const at = (ref: string) => spots.find((t) => t.ref === ref)!.at;
const near = (corners: Vector3[], test: (p: Vector3) => boolean) => corners.some(test);

/** Lunghezza in cui due cavi stanno a meno di 1,5 cm uno dall'altro. */
function overlap(a: Vector3[], b: Vector3[]): number {
  const walk = (line: Vector3[]) => line.slice(1).flatMap((p, i) => {
    const n = Math.ceil(p.distanceTo(line[i]) / 0.01);
    return Array.from({ length: n }, (_, k) => line[i].clone().lerp(p, k / n));
  });
  const other = walk(b);
  return walk(a).filter((p) => other.some((q) => q.distanceToSquared(p) < 0.015 ** 2)).length * 0.01;
}

describe("posto dei componenti", () => {
  it.each([
    ["north", [1, 1.1, -4], [1.1, 1.1, -4]], ["south", [-1, 1.1, 4], [-1.1, 1.1, 4]],
    ["east", [5, 1.1, 1], [5, 1.1, 1.1]], ["west", [-5, 1.1, -1], [-5, 1.1, -1.1]],
  ] as const)("%s: x cresce verso destra di chi guarda da dentro, il fronte è verso la stanza", (surface, centre, right) => {
    const pose = placePose({ surface, x: 1, y: 1.1 }, room, board);
    expect(toWorld(pose, new Vector3()).distanceTo(new Vector3(...centre))).toBeLessThan(1e-6);
    expect(toWorld(pose, new Vector3(0.1, 0, 0)).distanceTo(new Vector3(...right))).toBeLessThan(1e-6);
    const front = toWorld(pose, new Vector3(0, 0, 0.5));
    expect(Math.abs(front.x) < 5 && Math.abs(front.z) < 4 && Math.max(Math.abs(front.x) - 4.5, Math.abs(front.z) - 3.5)).toBeCloseTo(0);
  });
  it("soffitto: guarda in basso, l'alto è verso la parete di montaggio, non è specchiato", () => {
    const pose = placePose({ surface: "ceiling", x: 0.9, y: 0.2 }, room, board);
    const local = (v: Vector3) => toWorld(pose, v).sub(new Vector3(0.9, 3, 0.2)).toArray().map((n) => Math.round(n * 1e6) / 1e6 + 0);
    expect(local(new Vector3(0, 0, 1))).toEqual([0, -1, 0]);
    expect(local(new Vector3(0, 1, 0))).toEqual([0, 0, 1]);
    // chi sta alla parete sud e guarda a nord ha l'est (+x) a destra
    expect(local(new Vector3(1, 0, 0))).toEqual([1, 0, 0]);
  });
});

describe("cavi nella stanza", () => {
  it("vanno da morsetto a morsetto; dalla parete di montaggio partono dal bordo in alto", () => {
    expect(cables.map((c) => c.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cables[1].corners[0].distanceTo(at("i.2"))).toBeLessThan(1e-6);
    expect(cables[1].corners.at(-1)!.distanceTo(at("l.L"))).toBeLessThan(1e-6);
    expect(cables[0].corners.at(-1)!.distanceTo(at("i.1"))).toBeLessThan(1e-6);
    expect(cables[0].corners[0].y).toBeGreaterThan(2.2);
    expect(cables.every((c) => c.corners.every((p) => Math.abs(p.x) < 5 && Math.abs(p.z) < 4 && p.y > 0 && p.y < 3))).toBe(true);
  });
  it("la fascia passa per l'angolo sud-est, sopra la porta e sotto il soffitto", () => {
    const corner = cables[0].corners.filter((p) => p.x > 4.9 && p.z > 3.9);
    expect(corner).toHaveLength(1);
    expect(corner[0].y).toBeGreaterThan(2.3);
    expect(corner[0].y).toBeLessThan(2.75);
  });
  it("gira dalla parte più corta", () => {
    const west = (x: number) => roomCables(data({ i: { surface: "west", x, y: 1.1 } }), [link("q.L", "i.1")], room, board)[0].corners;
    expect(near(west(-3.5), (p) => p.x < -4.9 && p.z > 3.9)).toBe(true); // da sud, senza passare dalla porta
    expect(near(west(-3.5), (p) => p.z < -3.9)).toBe(false);
    const north = roomCables(data({ i: { surface: "north", x: 4, y: 1.1 } }), [link("q.L", "i.1")], room, board)[0].corners;
    expect(near(north, (p) => p.x > 4.9 && p.z < -3.9)).toBe(true); // da est
    expect(near(north, (p) => p.x < 0)).toBe(false);
  });
  it("a soffitto va ad angoli retti e arriva dritto ai morsetti", () => {
    const top = cables[2].corners.filter((p) => p.y > 2.9);
    expect(top.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...top.map((p) => p.x)) - Math.min(...top.map((p) => p.x))).toBeLessThan(0.05);
    expect(Math.max(...top.map((p) => p.z))).toBeGreaterThan(3.9);
  });
  it("nella fascia ogni cavo ha la sua corsia, e uno in più non sposta gli altri", () => {
    cables.forEach((a, i) => cables.slice(0, i).forEach((b) => expect(overlap(a.corners, b.corners), `${i} su ${b.index}`).toBeLessThan(0.05)));
    expect(roomCables(base, all.slice(0, 3), room, board)).toEqual(cables.slice(0, 3));
  });
  it("non attraversa il componente: sotto la placca gira di lato", () => {
    for (const { points } of cableRoutes(base, all, base.nodes[3])) points.slice(1).forEach((p, k) => {
      const q = points[k]; // tratto verticale lungo: fuori dalla presa (larga 0,44)
      if (Math.abs(p[1] - q[1]) > 0.25) expect(Math.abs(p[0])).toBeGreaterThan(0.21);
    });
  });
  it("senza place non c'è nulla nella stanza; un morsetto sconosciuto si salta", () => {
    const flat = { ...base, nodes: base.nodes.map((n) => ({ ...n, place: undefined })) };
    expect(roomCables(flat, all, room, board)).toEqual([]);
    expect(roomCables(base, [link("q.L", "x.1")], room, board)).toEqual([]);
  });
});

describe("mirino nella stanza", () => {
  const pick = roomPicker("e1", spots, cables);
  it("morsetto della lampada, cavo, placca", () => {
    expect(pick(at("l.N"))).toEqual({ puzzleId: "e1", terminal: "l.N" });
    expect(pick(new Vector3(0.9, 2.95, 1.5))).toEqual({ puzzleId: "e1", link: 2 });
    expect(pick(new Vector3(0.9, 2.95, 0.1))).toBeNull();
    expect(pick(at("l.N"))).toBe(pick(at("l.N")));
  });
  it("il raggio prende un filo sottile anche a 2 cm, non a 10", () => {
    const from = new Vector3(0.9, 1.6, 2);
    const hit = (dx: number) => {
      const hits: Intersection[] = [], ray = new Raycaster(from, new Vector3(0.9 + dx, 2.95, 1.5).sub(from).normalize(), 0, 2.5);
      cableRay([cables[2]]).call(new Mesh(), ray, hits);
      return hits;
    };
    expect(pick(hit(0.02)[0].point)).toEqual({ puzzleId: "e1", link: 2 });
    expect(hit(0.1)).toHaveLength(0);
  });
  it("apparato di rete sulla parete e sul soffitto: un clic apre la sua scheda, la porta viene prima", () => {
    const host = (id: string, type: string, place: NetworkPlace) => ({ id, type, label: id, x: 0.38, y: 1.75, w: 0.44, h: 0.5, terminals: [{ id: "lan", label: "Porta", x: 0, y: -0.17 }], place, fields: [{ id: "ip", label: "IP", kind: "ip" as const, value: "" }] });
    const lan: NetworkData = { system: "lan", nodes: [host("a", "pc", { surface: "east", x: 0, y: 1.2 }), host("w", "access-point", { surface: "ceiling", x: 0, y: 0 })], materials: base.materials };
    const ports = roomSpots(lan, room, board), choose = roomPicker("e1", ports, [], devicePicker("e1", lan, room, board));
    expect(choose(new Vector3(4.96, 1.3, 0.1))).toEqual({ puzzleId: "e1", node: "a" });
    expect(choose(new Vector3(0, 2.96, 0))).toEqual({ puzzleId: "e1", node: "w" });
    expect(choose(ports[1].at)).toEqual({ puzzleId: "e1", terminal: "w.lan" });
    expect(choose(new Vector3(4.96, 2.2, 0))).toBeNull();
  });
  it("leva del quadro prima della prova, interruttore dopo", () => {
    expect(controlPicker("e1", base, false)(-1.15 + LEVER.x, 1.75 + LEVER.y)).toEqual({ puzzleId: "e1", breaker: true });
    expect(controlPicker("e1", base, false)(-1.3, 1.53)).toBeNull();
    expect(controlPicker("e1", base, true)(-1.15 + LEVER.x, 1.75 + LEVER.y)).toBeNull();
  });
});
