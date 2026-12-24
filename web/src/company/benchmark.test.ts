import { describe, expect, it } from "vitest";
import { funnel, positions } from "./benchmark";
import type { CandidateListItem } from "./types";

function item(id: string, total: number, role?: CandidateListItem["role"]): CandidateListItem {
  return {
    id, name: id, email: `${id}@example.com`, status: "finished", role,
    createdAt: "", startedAt: null, finishedAt: null, durationSec: null,
    solvedCount: null, totalPuzzles: 10, score: { total, max: 100 },
  };
}

// "a" non ha ruolo: vale come sviluppatore.
const all = [
  item("a", 80), item("b", 80, "sviluppatore"), item("c", 40, "sviluppatore"),
  item("x", 90, "elettricista"), item("y", 50, "elettricista"),
];
const ranks = (list: CandidateListItem[]) => Object.fromEntries([...positions(list)].map(([id, p]) => [id, `${p.rank}/${p.n}`]));

describe("confronto per ruolo", () => {
  it("posizione dentro il ruolo, parità nella stessa posizione, niente con meno di 3 conclusi", () => {
    expect(ranks(all)).toEqual({ a: "1/3", b: "1/3", c: "3/3" });
    expect(ranks([...all, item("z", 60, "elettricista")])).toMatchObject({ x: "1/3", z: "2/3", y: "3/3" });
  });
});

it("chi esce dopo la prima stanza sta dietro a chi finisce, e non è tra gli arrivati alla fine", () => {
  const early = { ...item("presto", 300), score: { total: 300, max: 1800 }, endedEarly: true };
  const full = { ...item("tutto", 1620), score: { total: 1620, max: 1800 } };
  expect(ranks([early, full, { ...full, id: "altro" }])).toMatchObject({ presto: "3/3", tutto: "1/3" });
  const { steps, stops } = funnel([early, full]);
  expect(steps.map((s) => s.count)).toEqual([2, 2, 2, 1]);
  expect(stops).toEqual(["1 prova interrotta"]);
});
