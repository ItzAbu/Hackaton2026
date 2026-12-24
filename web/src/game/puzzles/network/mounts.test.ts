import { expect, it } from "vitest";
import type { NetworkData } from "../../../types/api";
import { LEVER, stockNodes, stockPicker, targetPicker } from "../../engine/impianti/wall";
import { devicePicker, placePose } from "../../engine/impianti/room";
import { Vector3 } from "three";
import { networkAnswer } from "./config";
import { boardLayout } from "./layout";
import { builtData, FREE, mountPiece } from "./mounts";

const t = (id: string, x: number) => ({ id, label: id, x, y: -0.13 });
const stock = [
  { type: "quadro", label: "Quadro", w: 0.5, h: 0.6, terminals: [t("L", 0)] },
  { type: "presa", label: "Presa", w: 0.44, h: 0.4, terminals: [t("L", 0)] },
  { type: "valvola", label: "Valvola", w: 0.4, h: 0.3, terminals: [t("1", 0)] },
];
const data: NetworkData = {
  system: "electric", nodes: [], materials: [{ id: "blu", label: "blu", color: "#00f", size: 0.02 }], stock,
  mounts: [{ id: "a", label: "In alto", x: -1.15, y: 1.75 }, { id: "a2", label: "Vicino al banco", x: 0.38, y: 0.95, place: { surface: "east", x: 2.2, y: 1.1 } }],
};
const plain: NetworkData = { system: "electric", nodes: [{ id: "q", x: 0, y: 1, ...stock[0] }], materials: data.materials };
const link = (from: string, to: string) => ({ from, to, material: "blu" });

it("senza punti di fissaggio dati e risposta restano quelli di prima", () => {
  expect(builtData(plain, { a: "quadro" })).toBe(plain);
  expect(networkAnswer(plain, [link("q.L", "q.N")])).toEqual({ links: [link("q.L", "q.N")] });
});

it("un pezzo montato diventa un componente con l'id e il posto del suo punto", () => {
  const { nodes } = builtData(data, { a2: "presa" });
  expect(nodes.map((n) => [n.id, n.type, n.terminals.length])).toEqual([["a", FREE, 0], ["a2", "presa", 1]]);
  expect(nodes[1]).toMatchObject({ label: "Presa", w: 0.44, x: 0.38, place: { surface: "east" } });
  expect(networkAnswer(data, [link("a.L", "a2.L")], {}, { a2: "presa" })).toEqual({ links: [link("a.L", "a2.L")], mounted: { a2: "presa" } });
});

it("smontare toglie solo i cavi di quel pezzo", () => {
  const build = { links: [link("a.L", "a2.L"), link("a2.L", "b.L")], mounted: { a: "quadro", a2: "presa" } };
  expect(mountPiece(build, "a", "")).toEqual({ links: [link("a2.L", "b.L")], mounted: { a2: "presa" } });
  expect(mountPiece(build, "a", "presa").mounted).toEqual({ a: "presa", a2: "presa" });
});

it("schema 2D: un punto libero si può toccare e resta nello stesso posto dello schema", () => {
  const free = boardLayout(builtData(data)), full = boardLayout(builtData(data, { a: "quadro" }));
  for (const n of free.nodes) expect(Math.min(n.w, n.h)).toBeGreaterThanOrEqual(44);
  expect(full.nodes.map((n) => n.node.id)).toEqual(free.nodes.map((n) => n.node.id));
});

it("mirino: pezzi del banco, punti sulla parete e nella stanza, leva di un quadro montato fuori posto", () => {
  const nodes = stockNodes(stock), bench = stockPicker("e", nodes);
  nodes.forEach((n, i) => {
    expect(bench(n.x, n.y)).toEqual({ puzzleId: "e", stock: n.type });
    expect(n.x - n.w / 2, "fuori dalla parete di montaggio").toBeGreaterThan(1.6);
    for (const o of nodes.slice(i + 1)) expect(Math.abs(n.x - o.x) >= (n.w + o.w) / 2 || Math.abs(n.y - o.y) >= (n.h + o.h) / 2, `${n.type} ${o.type}`).toBe(true);
  });
  expect(targetPicker("e", builtData(data), [])(-1.15, 1.75)).toEqual({ puzzleId: "e", mount: "a" });

  const room = { width: 10, depth: 8, height: 3 }, board = { position: [2.2, 0, 3.85] as [number, number, number] };
  const { position, quaternion } = placePose(data.mounts![1].place!, room, board);
  const at = (x: number, y: number) => new Vector3(x, y, 0.05).applyQuaternion(quaternion).add(position);
  expect(devicePicker("e", builtData(data), room, board)(at(0.1, 0))).toEqual({ puzzleId: "e", mount: "a2" });
  const wrong = devicePicker("e", builtData(data, { a2: "quadro" }), room, board);
  expect(wrong(at(LEVER.x, LEVER.y))).toEqual({ puzzleId: "e", breaker: true });
  expect(wrong(at(-0.1, 0))).toEqual({ puzzleId: "e", mount: "a2" });
});
