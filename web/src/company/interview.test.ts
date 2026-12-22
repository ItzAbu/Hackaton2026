import { describe, expect, it } from "vitest";
import { SKILL_LABEL } from "./format";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { levelLabel, roomTitle } from "./rooms";
import type { CandidateDetail, PuzzleResult, RoleId } from "./types";

const DEV_SKILLS = ["lettura-codice", "debug", "logica", "sicurezza", "complessita", "git", "asincrono", "sql", "http", "concorrenza", "architettura", "incidenti"];
const ELECTRIC_SKILLS = ["sicurezza", "circuiti", "logica", "calcolo", "normativa", "diagnosi"];

const ACCOUNTANT_SKILLS = ["precisione", "calcolo", "controllo", "normativa", "priorita", "logica"];

const SUPPORT_SKILLS = ["comprensione", "controllo", "precisione", "priorita", "calcolo", "normativa", "logica"];

const detail = (role: RoleId, skills: string[], solved: boolean): CandidateDetail => ({
  candidate: { id: "c", name: "Prova", email: "p@example.com", status: "finished", createdAt: "2026-12-01", role },
  session: null,
  score: { total: 0, max: 10, bySkill: [] },
  puzzles: skills.map((skill, i) => ({ puzzleId: `x-${i}`, title: `Prova ${i}`, skill, level: 1, solved, attempts: 1, wrongAttempts: 0, hintsUsed: 0 }) as PuzzleResult),
  metrics: { hintsAvailable: 0, hintsUsed: 0, anomalies: { focusLostCount: 1, pasteCount: 1, pasteChars: 5 } } as CandidateDetail["metrics"],
  timeline: null,
  levelReached: 2,
});

describe("sintesi e colloquio per ruolo", () => {
  it("usa i titoli del ruolo, e prima quelli di d.rooms", () => {
    expect(roomTitle(2)).toBe("Junior Developer");
    expect(levelLabel(3, "elettricista")).toBe("3/5 · Elettricista qualificato");
    expect(levelLabel(5, "contabile")).toBe("5/5 · Responsabile amministrativo");
    expect(levelLabel(4, "assistenza")).toBe("4/5 · Referente di turno");
    const d = detail("elettricista", [], true);
    expect(buildInsights(d).toExplore.join()).toContain("Aiuto elettricista");
    expect(buildInterviewQuestions(d)[0].text).toContain("Aiuto elettricista");
    d.rooms = [{ level: 2, title: "Dal server" }] as CandidateDetail["rooms"];
    expect(buildInsights(d).toExplore.join()).toContain("Dal server");
    expect(buildInterviewQuestions(d)[0].text).toContain("Dal server");
  });

  it.each([
    ["elettricista", ELECTRIC_SKILLS],
    ["sviluppatore", DEV_SKILLS],
    ["contabile", ACCOUNTANT_SKILLS],
    ["assistenza", SUPPORT_SKILLS],
  ] as const)("%s: una domanda per ogni competenza, risolta o no", (role, skills) => {
    for (const solved of [true, false]) {
      const links = buildInterviewQuestions(detail(role, [...skills], solved)).map((q) => q.link);
      for (const s of skills) expect(links.some((l) => l.endsWith(`(${SKILL_LABEL[s]})`)), s).toBe(true);
    }
  });
});
