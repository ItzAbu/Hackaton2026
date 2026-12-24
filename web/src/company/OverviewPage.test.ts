import { expect, it } from "vitest";
import { completionOf, todosOf } from "./OverviewPage";
import type { CandidateListItem } from "./types";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const person = (id: string, day: number, more: Partial<CandidateListItem>): CandidateListItem => ({
  id, name: id, email: `${id}@example.com`, status: "invited", createdAt: `2026-12-${day}T10:00:00Z`, startedAt: null, finishedAt: null,
  durationSec: null, solvedCount: null, totalPuzzles: 5, score: null, inviteUrl: "https://x/play/1", ...more,
});
const done = { status: "finished", score: { total: 5, max: 10 }, inviteUrl: null } as const;

it("da fare: report non letti, inviti fermi e inviti scaduti, in quest'ordine", () => {
  const rows = [
    person("scaduto", 10, { inviteUrl: null, inviteExpiresAt: "2026-12-17T10:00:00Z" }),
    person("fermo", 15, {}),
    person("consenso", 14, { status: "consented" }),
    person("appena-invitato", 22, {}),
    person("in-gioco", 10, { status: "playing", inviteUrl: null }),
    person("letto", 10, done),
    person("nuovo", 10, { ...done, finishedAt: "2026-12-20T10:00:00Z" }),
    person("piu-nuovo", 10, { ...done, status: "expired", finishedAt: "2026-12-21T10:00:00Z" }),
  ];
  expect(todosOf(rows, new Set(["letto"]), NOW).map((t) => t.id)).toEqual(["piu-nuovo", "nuovo", "consenso", "fermo", "scaduto"]);
});

it("un invito scaduto non si ripete se la persona è già stata invitata di nuovo", () => {
  const rows = [person("vecchio", 10, { inviteUrl: null, inviteExpiresAt: "2026-12-17T10:00:00Z", email: "a@example.com" }), person("rifatto", 22, { email: "a@example.com" })];
  expect(todosOf(rows, new Set(), NOW)).toEqual([]);
});

it("tasso di completamento: le interrotte sono iniziate ma non completate", () => {
  const rows = [person("a", 10, done), person("b", 10, { ...done, endedEarly: true }), person("c", 10, {})];
  expect(completionOf(rows)).toMatchObject({ counts: { finished: 1, interrupted: 1, invited: 1 }, completion: 0.5 });
});
