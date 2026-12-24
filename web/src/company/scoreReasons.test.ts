import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import serverScore from "../../../server/src/scoring/score.ts?raw";
import { ScoreExplanation } from "./ScoreExplanation";
import { explainScore, puzzleFacts } from "./scoreReasons";
import type { CandidateDetail, PuzzleResult } from "./types";

const puzzle = (puzzleId: string, skill: string, over: Partial<PuzzleResult> = {}): PuzzleResult => ({
  puzzleId, title: `Enigma ${puzzleId}`, level: 1, type: "code", skill, solved: true, timeMs: null, activeMs: null,
  attempts: 1, wrongAttempts: 0, answerChanges: 0, hintsUsed: 0, points: 100, maxPoints: 100, ...over,
});
const detail: CandidateDetail = {
  candidate: { id: "c", name: "n", email: "e", status: "finished", createdAt: "" },
  session: null,
  score: { total: 170, max: 300, bySkill: [{ skill: "debug", score: 70, max: 200 }, { skill: "logica", score: 100, max: 100 }] },
  puzzles: [
    puzzle("a", "debug", { wrongAttempts: 1, hintsUsed: 1, points: 70 }),
    puzzle("b", "logica"),
    puzzle("c", "debug", { solved: false, wrongAttempts: 2, points: 0 }),
  ],
  metrics: null,
  timeline: [],
};
const render = (data: CandidateDetail) => renderToStaticMarkup(createElement(ScoreExplanation, { data }));

describe("perché questo punteggio", () => {
  it("raggruppa gli enigmi per competenza, con i totali del server", () => {
    const groups = explainScore(detail)!;
    expect(groups.map((g) => [g.skill, g.score, g.max, g.puzzles.map((p) => p.puzzleId)])).toEqual([
      ["debug", 70, 200, ["a", "c"]],
      ["logica", 100, 100, ["b"]],
    ]);
    for (const g of groups) expect(g.puzzles.reduce((n, p) => n + p.points, 0)).toBe(g.score);
  });

  it("descrive esito, errori e aiuti", () => {
    expect(detail.puzzles!.map(puzzleFacts)).toEqual([
      "risolto, 1 risposta errata, 1 aiuto",
      "risolto, 0 risposte errate, 0 aiuti",
      "non risolto, 2 risposte errate, 0 aiuti",
    ]);
  });

  it("mostra punti e nota, e un messaggio se la partita non è conclusa", () => {
    const done = render(detail);
    expect(done).toContain("70 punti su 100");
    expect(done).toContain("anche se la stanza non è stata aperta");
    expect(done).toContain("Contano solo gli enigmi che il candidato ha visto");
    expect(done).toContain("Il punteggio è un supporto, decide una persona");
    const open = render({ ...detail, score: null });
    expect(open).toContain("La partita non è conclusa");
    expect(open).not.toContain("punti su");
  });

  it("le regole descritte sono ancora quelle del server", () => {
    expect(serverScore).toContain("if (!o.solved) return 0;");
    expect(serverScore).toContain("Math.max(0.3, 1 - 0.1 * o.wrongAttempts - 0.2 * o.hintsUsed)");
    expect(serverScore).toContain("1 - o.wrongAttempts / Math.max(1, o.options - 1) - 0.2 * o.hintsUsed");
  });
});
