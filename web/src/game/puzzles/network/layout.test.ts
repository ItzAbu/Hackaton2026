import { expect, it } from "vitest";
import type { NetworkData, NetworkTerminal } from "../../../types/api";
import { boardLayout, wireRoutes } from "./layout";

const t = (id: string, x: number, y: number, label = id): NetworkTerminal => ({ id, label, x, y });
const lnpe = (y: number) => [t("L", -0.15, y), t("N", 0, y), t("PE", 0.15, y)];
const data: NetworkData = {
  system: "electric", materials: [],
  nodes: [
    { id: "q", type: "quadro", label: "Quadro", x: -1.15, y: 1.75, w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
    { id: "m", type: "magnetotermico", label: "Magnetotermico", x: -0.38, y: 1.75, w: 0.36, h: 0.56, terminals: [t("in-L", -0.08, 0.2, "Ingresso L"), t("out-L", -0.08, -0.2, "Uscita L")] },
    { id: "l", type: "lampada", label: "Lampada", x: 0.38, y: 1.75, w: 0.44, h: 0.44, terminals: lnpe(0.13) },
    { id: "i", type: "interruttore", label: "Interruttore", x: -0.38, y: 0.95, w: 0.34, h: 0.4, terminals: [t("1", -0.08, -0.13), t("2", 0.08, -0.13)] },
  ],
};
const link = (from: string, to: string) => ({ from, to, material: "blu" });
const board = boardLayout(data);

it("i morsetti sono di almeno 44 px, non si sovrappongono e stanno nello schema", () => {
  for (const a of board.terminals) {
    expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(44);
    expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= board.width && a.y + a.h <= board.height).toBe(true);
    for (const b of board.terminals) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.ref} ${b.ref}`).toBe(true);
  }
});

it("i componenti restano nell'ordine della parete", () => {
  const at = (id: string) => board.nodes.find((n) => n.node.id === id)!;
  expect(at("q").x).toBeLessThan(at("m").x);
  expect(at("m").x).toBeLessThan(at("l").x);
  expect(at("i").y).toBeGreaterThan(at("q").y);
});

it("ogni cavo va da morsetto a morsetto e non copre gli altri", () => {
  const links = [link("q.L", "m.in-L"), link("m.out-L", "i.1"), link("i.2", "l.L"), link("q.N", "l.N"), link("q.PE", "l.PE"), link("q.N", "i.1")];
  const wires = wireRoutes(board, links);
  expect(wires).toHaveLength(links.length);
  const used = new Set<string>();
  for (const { d, link: l } of wires) {
    const steps = d.match(/[MHV][^MHV]+/g)!;
    const [x, y] = steps[0].slice(1).split(" ").map(Number);
    const from = board.terminals.find((q) => q.ref === l.from)!, to = board.terminals.find((q) => q.ref === l.to)!;
    expect(y).toBe(from.exitY);
    expect(x > from.x && x < from.x + from.w).toBe(true);
    expect(Number(steps.at(-1)!.slice(1))).toBe(to.exitY);
    // le quote dei tratti orizzontali sono tutte diverse
    for (const v of steps.slice(1, -1).filter((s) => s[0] === "V")) { expect(used.has(v)).toBe(false); used.add(v); }
  }
});

it("un collegamento verso un morsetto che non c'è non si disegna", () => {
  expect(wireRoutes(board, [link("q.L", "x.1")])).toEqual([]);
});

it("uno switch ha le porte su due file, anche se sulla parete stanno tutte sotto il centro", () => {
  const ports = Array.from({ length: 8 }, (_, i) => t(String(i + 1), (i % 4) * 0.14 - 0.21, i < 4 ? 0 : -0.15, `Porta ${i + 1}`));
  const { nodes: [box], terminals } = boardLayout({ system: "lan", materials: [], nodes: [{ id: "s", type: "switch", label: "Switch", x: 0, y: 1, w: 0.58, h: 0.44, terminals: ports, fields: [{ id: "vlan.1", label: "Porta 1", kind: "vlan", value: "1" }] }] });
  expect(terminals.filter((x) => x.up).map((x) => x.terminal.id)).toEqual(["1", "2", "3", "4"]);
  expect(box.w).toBeLessThan(220);
});
