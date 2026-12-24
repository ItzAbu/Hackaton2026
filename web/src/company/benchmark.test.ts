import { describe, expect, it } from "vitest";
import { funnel, percentileOf, rankMap } from "./benchmark";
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

describe("confronto per ruolo", () => {
  it("classifica separata per ruolo, parità nella stessa posizione", () => {
    expect(Object.fromEntries(rankMap(all))).toEqual({ a: 1, b: 1, c: 3, x: 1, y: 2 });
  });
  it("percentile e n solo dentro il ruolo", () => {
    expect(percentileOf("a", all)).toEqual({ n: 3, percentile: 50, rank: 1 });
    expect(percentileOf("c", all)).toEqual({ n: 3, percentile: 0, rank: 3 });
  });
  it("niente percentile con meno di 3 conclusi nel ruolo", () => {
    expect(percentileOf("y", all)).toEqual({ n: 2, percentile: null, rank: 2 });
  });
});

it("chi esce dopo la prima stanza sta dietro a chi finisce, e non è tra gli arrivati alla fine", () => {
  const early = { ...item("presto", 300), score: { total: 300, max: 1800 }, endedEarly: true };
  const full = { ...item("tutto", 1620), score: { total: 1620, max: 1800 } };
  expect(Object.fromEntries(rankMap([early, full]))).toEqual({ presto: 2, tutto: 1 });
  const { steps, stops } = funnel([early, full]);
  expect(steps.map((s) => s.count)).toEqual([2, 2, 2, 1]);
  expect(stops).toEqual(["1 prova interrotta"]);
});
