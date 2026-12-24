import { expect, it } from "vitest";
import { addLink, linkError, linkName, MAX_LINKS, removeLink, sameLink, terminalName } from "./links";
import type { NetworkData } from "../../../types/api";

const node = (id: string, label: string, terminal: string) =>
  ({ id, type: id, label, x: 0, y: 0, w: 0.3, h: 0.3, terminals: [{ id: terminal, label: terminal, x: 0, y: 0 }] });
const lamp: NetworkData = {
  system: "electric",
  nodes: [node("q", "Quadro", "L"), node("i", "Interruttore", "1")],
  materials: [{ id: "marrone", label: "marrone", color: "#7a4522", size: 0.018 }],
};

const a = { from: "q.L", to: "i.1", material: "marrone" };

it("due morsetti già collegati non si collegano due volte, neanche al contrario o con un altro cavo", () => {
  const links = addLink("electric", [], a);
  expect(links).toEqual([a]);
  for (const again of [a, { ...a, material: "nero" }, { from: a.to, to: a.from, material: "blu" }]) {
    expect(sameLink(a, again)).toBe(true);
    expect(addLink("electric", links, again)).toBe(links);
    expect(linkError("electric", links, again)).toMatch(/già collegati/);
  }
  expect(addLink("electric", links, { ...a, to: "i.2" })).toHaveLength(2);
});

it("un morsetto non si collega con sé stesso", () => {
  expect(addLink("electric", [], { ...a, to: a.from })).toEqual([]);
});

it(`al massimo ${MAX_LINKS} collegamenti`, () => {
  let links = [a].slice(1);
  for (let i = 0; i < MAX_LINKS + 3; i++) links = addLink("electric", links, { ...a, to: `n${i}.1` });
  expect(links).toHaveLength(MAX_LINKS);
  expect(addLink("electric", removeLink(links, 3), a)).toHaveLength(MAX_LINKS);
});

it("un collegamento si legge a parole", () => {
  expect(linkName(lamp, a)).toBe("Quadro L con Interruttore 1, marrone");
  expect(linkName(lamp, { ...a, to: "x.9" })).toBe("Quadro L con x.9, marrone");
});

it("due componenti con lo stesso nome si distinguono", () => {
  const two = { ...lamp, nodes: [...lamp.nodes, node("b", "Quadro", "L")] };
  expect([terminalName(two, "q.L"), terminalName(two, "b.L"), terminalName(two, "i.1")]).toEqual(["Quadro (1) L", "Quadro (2) L", "Interruttore 1"]);
});
