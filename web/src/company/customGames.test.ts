import { describe, expect, it } from "vitest";
import { roomsText } from "../candidate/roomsText";
import type { RoomSummary } from "../types/api";
import { percentileOf, rankMap } from "./benchmark";
import { gameOptions } from "./customGames";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { buildInviteMessage } from "./invite";
import { listTable } from "./listCsv";
import { reportTable } from "./reports/csv";
import type { CandidateDetail, CandidateListItem, CustomGameInfo, Report } from "./types";

const A = { id: "stagista", title: "Stagista", timeSec: 360 };
const B = { id: "tech-lead", title: "Tech Lead", timeSec: 840 };
const game = (rooms: CustomGameInfo["rooms"], id = "g1", name = "Prova breve"): CustomGameInfo => ({ id, name, rooms });
const item = (id: string, total: number, customGame?: CustomGameInfo): CandidateListItem => ({
  id, name: id, email: `${id}@example.com`, status: "finished", role: "sviluppatore", customGame,
  createdAt: "", startedAt: null, finishedAt: null, durationSec: null,
  solvedCount: 1, totalPuzzles: 7, score: { total, max: 100 }, levelReached: 5,
});

describe("giochi composti", () => {
  it("il confronto non mescola standard, giochi diversi ed elenchi diversi dello stesso gioco", () => {
    const all = [item("std", 90), item("ab", 50, game([A, B])), item("ba", 60, game([B, A])), item("altro", 70, game([A, B], "g2")), item("ab2", 40, game([A, B]))];
    expect(Object.fromEntries(rankMap(all))).toEqual({ std: 1, ab: 1, ba: 1, altro: 1, ab2: 2 });
    expect(percentileOf("ab", all)?.n).toBe(2);
    expect(gameOptions(all).map((o) => o.label)).toEqual([
      "Sviluppatore", "Prova breve (Stagista, Tech Lead)", "Prova breve (Tech Lead, Stagista)", "Prova breve (Stagista, Tech Lead)",
    ]);
  });

  it("nome del gioco nei CSV e livello senza «su 5»", () => {
    const row = listTable([item("x", 50, game([B, A]))]).rows[0]!;
    expect(row[2]).toBe("Prova breve");
    expect(row.at(-1)).toBe("5 · Tech Lead");
    const report = { role: "sviluppatore", byRoom: [], rows: [{ candidateId: "x", name: "X", status: "finished", score: 1, rooms: [] }] } as unknown as Report;
    expect(reportTable(report, [], "Prova breve").headers.slice(0, 3)).toEqual(["Ruolo", "Gioco", "Nome"]);
    expect(reportTable(report, [], "Prova breve").rows[0]!.slice(0, 3)).toEqual(["Sviluppatore", "Prova breve", "X"]);
  });

  it("sintesi e colloquio contano le stanze risolte, non il livello", () => {
    const d = (second: string) => ({
      candidate: { id: "c", name: "C", role: "sviluppatore", customGame: game([B, A]) },
      score: { total: 1, max: 2, bySkill: [] }, puzzles: [], metrics: null, session: null, timeline: null, levelReached: 5,
      rooms: [{ id: B.id, level: 5, title: B.title, status: "solved" }, { id: A.id, level: 1, title: A.title, status: second }],
    }) as unknown as CandidateDetail;
    expect(buildInsights(d("timeout"))).toEqual({ strengths: [], toExplore: ["Stanze non risolte: 1 su 2 (Stagista)."] });
    expect(buildInsights(d("solved")).strengths).toEqual(["Ha risolto tutte le 2 stanze."]);
    expect(buildInterviewQuestions(d("timeout"))[0]!.text).toContain("Non hai risolto la stanza Stagista");
    expect(JSON.stringify(buildInterviewQuestions(d("solved")))).not.toContain("livello");
  });

  it("testi con il numero vero di stanze", () => {
    const base = { name: "Ada", company: "Alfa", url: "u", expiresAt: "2026-12-30T10:00:00Z", role: "sviluppatore" };
    expect(buildInviteMessage(base)).toContain("ha 5 stanze di difficoltà crescente (fino a 50 minuti in tutto) con");
    expect(buildInviteMessage({ ...base, customGame: game([B]) })).toContain("ha 1 stanza (fino a 14 minuti in tutto) con");
    const rooms = (...levels: number[]) => levels.map((level) => ({ level }) as RoomSummary);
    expect([roomsText(rooms(1, 2, 3)), roomsText(rooms(5, 1)), roomsText(rooms(3))]).toEqual(["3 stanze di difficoltà crescente", "2 stanze", "1 stanza"]);
  });
});
