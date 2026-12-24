import { expect, test } from "vitest";
import { listTable } from "./listCsv";
import { toCsv } from "./reports/csv";
import type { CandidateListItem } from "./types";

const base: CandidateListItem = {
  id: "1", name: "=Mario", email: "m@example.test", status: "finished", role: "elettricista",
  createdAt: "2026-12-22T09:00:00.000Z", startedAt: "2026-12-22T10:00:00.000Z", finishedAt: "2026-12-22T10:30:00.000Z",
  durationSec: 1830, solvedCount: 9, totalPuzzles: 18, score: { total: 900, max: 1800 }, levelReached: 5, roomsSolved: 2, roomsTotal: 5,
  inviteUrl: "https://example.test/play/segreto",
};

test("elenco in CSV: valori leggibili, formule neutralizzate, mai il link d'invito", () => {
  const t = listTable([base]);
  expect(t.rows[0]).toHaveLength(t.headers.length);
  const csv = toCsv(t);
  expect(csv).toContain("'=Mario;m@example.test;Elettricista");
  // due stanze risolte, la quinta compresa: si contano, il livello non compare
  expect(csv).toContain(";30,5;9;18;50;;2;5");
  expect(csv).not.toContain("segreto");
});

test("invito non iniziato: celle vuote o trattino, non zero", () => {
  const row = listTable([{ ...base, status: "invited", startedAt: null, finishedAt: null, durationSec: null, solvedCount: 0, score: null, levelReached: 0 }]).rows[0];
  expect([row[5], row[6], row[9]].every((x) => x == null)).toBe(true);
  expect([row[7], row[11]]).toEqual(["–", "–"]);
});

test("partita conclusa prima della fine: interrotta, non completata", () => {
  expect(listTable([{ ...base, endedEarly: true }]).rows[0][3]).toBe("interrotta");
});

test("tempo in più accanto al punteggio, poi decisione e sole richieste aperte", () => {
  const asked = (kind: "review" | "deletion", status: "open" | "done") => ({ kind, status, createdAt: "2026-12-23T10:00:00Z", closedAt: null });
  const t = listTable([{ ...base, extraTimePct: 25, decision: "stop", requests: [asked("review", "done"), asked("deletion", "open")] }]);
  const cell = (h: string) => t.rows[0][t.headers.indexOf(h)];
  expect(t.headers.indexOf("Tempo in più (%)")).toBe(t.headers.indexOf("Punteggio (%)") + 1);
  expect([cell("Tempo in più (%)"), cell("Decisione"), cell("Richieste aperte")]).toEqual([25, "Non prosegue", "Cancellazione dei dati"]);
});
