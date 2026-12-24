import { describe, expect, it } from "vitest";
import type { NetworkData, NetworkLink } from "../../../types/api";
import { rounded, wallCablePoints } from "./geometry";
import { pluggedShapes } from "./rack";
import { cableRoutes } from "./route";
import { cableAimed, reelX, REEL_Y, targetPicker, terminalSpots, type Route } from "./wall";

const lnpe = (y: number) => [{ id: "L", label: "L", x: -0.15, y }, { id: "N", label: "N", x: 0, y }, { id: "PE", label: "PE", x: 0.15, y }];
const poles = [["in-L", -0.08, 0.2], ["in-N", 0.08, 0.2], ["out-L", -0.08, -0.2], ["out-N", 0.08, -0.2]].map(([id, x, y]) => ({ id: `${id}`, label: `${id}`, x: +x, y: +y }));
const data: NetworkData = {
  system: "electric",
  nodes: [
    { id: "q", type: "quadro", label: "Quadro", x: -1.15, y: 1.75, w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
    { id: "m", type: "magnetotermico", label: "Magnetotermico", x: -0.38, y: 1.75, w: 0.36, h: 0.56, terminals: poles },
    { id: "b", type: "magnetotermico", label: "Magnetotermico prese", x: -0.38, y: 0.95, w: 0.36, h: 0.56, terminals: poles },
    { id: "l", type: "lampada", label: "Lampada", x: 1.15, y: 1.75, w: 0.44, h: 0.44, terminals: lnpe(0.13) },
    { id: "p", type: "presa", label: "Presa", x: 1.15, y: 0.95, w: 0.44, h: 0.4, terminals: lnpe(-0.13) },
  ],
  materials: [{ id: "marrone", label: "Filo marrone", color: "#7a4522", size: 0.018 }, { id: "blu", label: "Filo blu", color: "#2b6fd4", size: 0.028 }, { id: "tubo", label: "Tubo", color: "#747c84", size: 0.09 }],
};
const link = (from: string, to: string, material = "blu"): NetworkLink => ({ from, to, material });
const links = [
  link("q.L", "m.in-L"), link("q.L", "b.in-L"), link("q.N", "m.in-N"), link("q.N", "b.in-N"), link("m.out-L", "l.L"),
  link("m.out-N", "l.N"), link("b.out-L", "p.L"), link("b.out-N", "p.N"), link("q.PE", "l.PE"), link("l.PE", "p.PE"),
];
const routes = cableRoutes(data, links);

/** Lunghezza in cui due cavi corrono uno sull'altro. */
function overlap(a: Route, b: Route): number {
  let sum = 0;
  const runs = (r: Route) => r.points.slice(1).map((p, i) => [r.points[i], p]);
  for (const [p, q] of runs(a)) for (const [s, t] of runs(b)) for (const k of [0, 1]) {
    const flat = [p, q, s, t].every((v) => Math.abs(v[k] - p[k]) < 0.012), o = 1 - k;
    if (flat) sum += Math.max(0, Math.min(Math.max(p[o], q[o]), Math.max(s[o], t[o])) - Math.max(Math.min(p[o], q[o]), Math.min(s[o], t[o])));
  }
  return sum;
}

describe("tracciato dei cavi", () => {
  it("va da morsetto a morsetto ad angoli retti", () => {
    const spots = terminalSpots(data), at = (ref: string) => spots.find((t) => t.ref === ref)!;
    routes.forEach(({ points }, i) => {
      expect(points[0]).toEqual([at(links[i].from).x, at(links[i].from).y]);
      expect(points.at(-1)).toEqual([at(links[i].to).x, at(links[i].to).y]);
      points.slice(1).forEach((p, k) => expect(Math.min(Math.abs(p[0] - points[k][0]), Math.abs(p[1] - points[k][1]))).toBeLessThan(1e-9));
    });
  });
  it("dieci cavi: ognuno ha la sua corsia", () => {
    routes.forEach((a, i) => routes.slice(0, i).forEach((b) => expect(overlap(a, b), `${i} su ${b.index}`).toBeLessThan(0.05)));
  });
  it("non passa sopra i morsetti degli altri", () => {
    for (const { index, points } of routes) for (const t of terminalSpots(data)) {
      if ([links[index].from, links[index].to].includes(t.ref)) continue;
      points.slice(1).forEach((p, k) => {
        const q = points[k];
        const dx = Math.max(Math.min(p[0], q[0]) - t.x, 0, t.x - Math.max(p[0], q[0])), dy = Math.max(Math.min(p[1], q[1]) - t.y, 0, t.y - Math.max(p[1], q[1]));
        expect(Math.hypot(dx, dy), `${index} su ${t.ref}`).toBeGreaterThan(0.035);
      });
    }
  });
  it("un cavo in più non sposta quelli già posati; un morsetto sconosciuto si salta", () => {
    expect(cableRoutes(data, links.slice(0, 6))).toEqual(routes.slice(0, 6));
    expect(cableRoutes(data, [link("q.L", "x.1"), link("q.N", "l.N")]).map((r) => r.index)).toEqual([1]);
  });
  it("i cavi passano davanti agli scarichi grossi", () => {
    const [pipe, wire] = cableRoutes(data, [link("q.L", "p.L", "tubo"), link("q.N", "p.N")]);
    const mid = (r: Route) => wallCablePoints(r, 0.09, [0, 0]).slice(1, -1).map((p) => p.z);
    expect(Math.min(...mid(wire)) - 0.014).toBeGreaterThan(Math.max(...mid(pipe)) + 0.04);
  });
  it("gli spigoli arrotondati tengono gli estremi", () => {
    const pts = wallCablePoints(routes[0], 0, [0.04, 0.04]), line = rounded(pts, 0.03);
    expect([line[0], line.at(-1)]).toEqual([pts[0], pts.at(-1)]);
    expect(line.every((p) => [p.x, p.y, p.z].every(Number.isFinite))).toBe(true);
  });
});

describe("mirino sulla parete", () => {
  const pick = targetPicker("e1", data, routes);
  it("bobina, morsetto, cavo, parete", () => {
    expect(pick(reelX(1, 3) + 0.05, REEL_Y)).toEqual({ puzzleId: "e1", material: "blu" });
    expect(pick(-1.15 - 0.14, 1.75 - 0.21)).toEqual({ puzzleId: "e1", terminal: "q.L" });
    const [a, b] = routes[8].points.slice(1).map((p, i) => [routes[8].points[i], p]).sort((s, t) => Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1]) - Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]))[0];
    expect(pick((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).toEqual({ puzzleId: "e1", link: 8 });
    expect(pick(-1.15, 1.85)).toBeNull();
  });
  it("stesso punto, stesso oggetto: il mirino fermo non avvisa di nuovo", () => {
    expect(pick(-1.29, 1.53)).toBe(pick(-1.3, 1.53));
  });
});

describe("rete informatica", () => {
  const ports = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `${i + 1}`, label: `Porta ${i + 1}`, x: -0.21 + (i % 4) * 0.14, y: i < 4 ? 0 : -0.15 }));
  const field = { id: "vlan.1", label: "Porta 1: VLAN", kind: "vlan" as const, value: "1" };
  const lan: NetworkData = {
    system: "lan",
    nodes: [
      { id: "net", type: "internet", label: "Arrivo fibra", x: -1.15, y: 1.75, w: 0.34, h: 0.34, terminals: [{ id: "out", label: "Uscita fibra", x: 0, y: -0.08 }] },
      { id: "s", type: "switch", label: "Switch", x: -0.38, y: 0.95, w: 0.58, h: 0.44, terminals: ports(8), fields: [field] },
      { id: "t", type: "switch", label: "Switch 2", x: -0.38, y: 1.75, w: 0.58, h: 0.44, terminals: ports(8), fields: [field] },
    ],
    materials: [{ id: "cat6", label: "Cavo di rete", color: "#9aa3ab", size: 0.018 }],
  };
  const cords = Array.from({ length: 8 }, (_, i) => link(`s.${i + 1}`, `t.${i + 1}`, "cat6")), laid = cableRoutes(lan, cords);
  const pick = targetPicker("e1", lan, laid);

  it("clic sull'apparato: porte e cavi vengono prima, l'arrivo fibra non ha una scheda", () => {
    expect(pick(-0.38, 0.95 + 0.18)).toEqual({ puzzleId: "e1", node: "s" });
    expect(pick(-0.38, 0.95 + 0.18)).toBe(pick(-0.3, 0.95 + 0.18));
    expect(pick(-0.38 - 0.21, 0.95)).toEqual({ puzzleId: "e1", terminal: "s.1" });
    expect(pick(-1.15, 1.85)).toBeNull();
    const through: Route = { index: 0, material: "cat6", size: 0.018, points: [[-1, 1.13], [1, 1.13]] };
    expect(targetPicker("e1", lan, [through])(-0.38, 1.13)).toEqual({ puzzleId: "e1", link: 0 });
  });
  it("un impianto elettrico non ha apparati da configurare", () => {
    expect(targetPicker("e1", { ...lan, system: "electric" }, [])(-0.38, 0.95 + 0.18)).toBeNull();
  });
  it("i cavi non coprono i nomi degli apparati", () => {
    for (const { index, points } of laid) for (const n of lan.nodes) points.slice(1).forEach((p, k) => {
      const q = points[k], y = n.y + n.h / 2 - 0.04, near = (a: number, b: number, v: number, half: number) => Math.max(a, b) > v - half && Math.min(a, b) < v + half;
      expect(near(p[0], q[0], n.x, 0.25) && near(p[1], q[1], y, 0.02), `cavo ${index} su ${n.label}`).toBe(false);
    });
  });
  it("spie accese solo dove c'è un cavo posato; il connettore anche sul cavo in mano", () => {
    const none = pluggedShapes(lan.nodes, [], lan.materials, { from: "s.1", material: "cat6" });
    expect([none.leds.length, none.plugs.length > 0]).toEqual([0, true]);
    const { leds } = pluggedShapes(lan.nodes, cords.slice(0, 1), lan.materials);
    expect(leds.map((l) => [l.p[0].toFixed(3), l.p[1].toFixed(3)])).toEqual([["-0.539", "0.970"], ["-0.539", "1.770"]]);
  });
  it("la porta puntata accende il suo cavo, solo nelle reti", () => {
    const aim = { puzzleId: "e1", terminal: "t.2" };
    expect(cords.map((c, i) => cableAimed("lan", aim, c, i)).indexOf(true)).toBe(1);
    expect(cableAimed("electric", aim, cords[1], 1)).toBe(false);
  });
});
