import { describe, expect, it } from "vitest";
import { roomsText } from "../candidate/roomsText";
import type { RoomSummary } from "../types/api";
import { positions } from "./benchmark";
import { gameOptions, ownRoomsNote, withLatest } from "./customGames";
import { buildInsights } from "./insights";
import { buildInterview } from "./interview";
import { buildInviteMessage } from "./invite";
import { listTable } from "./listCsv";
import { reportTable } from "./reports/csv";
import { buildLine } from "./line";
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
    expect(positions(all).size).toBe(0);
    expect(Object.fromEntries(positions([...all, item("ab3", 45, game([A, B]))]))).toEqual({ ab: { rank: 1, n: 3 }, ab3: { rank: 2, n: 3 }, ab2: { rank: 3, n: 3 } });
    expect(gameOptions(all).map((o) => o.label)).toEqual([
      "Sviluppatore", "Prova breve (Stagista, Tech Lead)", "Prova breve (Tech Lead, Stagista)", "Prova breve (Stagista, Tech Lead)",
    ]);
  });

  it("nome del gioco e stanze del gioco nei CSV", () => {
    const row = listTable([{ ...item("x", 50, game([B, A])), roomsSolved: 1, roomsTotal: 2 }]).rows[0]!;
    expect(row[2]).toBe("Prova breve");
    expect(row.slice(-4, -2)).toEqual([1, 2]);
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
    expect(buildInsights(d("timeout"))).toEqual({ strengths: [], toExplore: ["Ha risolto 1 stanza su 2. Non risolte: Stagista."] });
    expect(buildInsights(d("solved")).strengths).toEqual(["Ha risolto tutte le 2 stanze."]);
    expect(buildInterview(d("timeout")).personal[0]!.text).toContain("Non hai risolto la stanza Stagista");
    expect(JSON.stringify(buildInterview(d("solved")))).not.toContain("livello");
  });

  it("testi con il numero vero di stanze", () => {
    const base = { name: "Ada", company: "Alfa", url: "u", expiresAt: "2026-12-30T10:00:00Z", role: "sviluppatore", roomsTotal: 5, timeSec: 3000 };
    expect(buildInviteMessage(base)).toContain("Durata massima: 50 minuti. Stanze: 5.");
    // 2 stanze: i suoi minuti, non 50; il link all'informativa resta
    const two = buildInviteMessage({ ...base, url: "https://x.it/play/abc", roomsTotal: 2, timeSec: 960 });
    expect(two).toContain("Durata massima: 16 minuti. Stanze: 2.");
    for (const line of ["Si fa in una volta sola: il tempo non si ferma.", "browser aggiornato", "provare i comandi", "Il tempo non entra nel punteggio", "scrivi a chi ti ha invitato", "https://x.it/privacy"]) expect(two).toContain(line);
    expect(two).not.toMatch(/breve|50 minuti/);
    const rooms = (...levels: number[]) => levels.map((level) => ({ level }) as RoomSummary);
    expect([roomsText(rooms(1, 2, 3)), roomsText(rooms(5, 1)), roomsText(rooms(3))]).toEqual(["3 stanze di difficoltà crescente", "2 stanze", "1 stanza"]);
  });
});

describe("stanze scritte dall'azienda", () => {
  const own = { id: "az-1", title: "Il mio quadro", timeSec: 600, custom: true as const };

  it("CSV e invito non usano titoli o argomenti di altre stanze", () => {
    const row = listTable([{ ...item("x", 50, game([own])), role: "personalizzato" }]).rows[0]!;
    expect(row[2]).toBe("Prova breve");
    const report = { role: "personalizzato", byRoom: [{ roomId: own.id, title: own.title, custom: true }], rows: [{ candidateId: "x", name: "X", status: "finished", score: 1, rooms: [] }] } as unknown as Report;
    expect(reportTable(report).headers).toContain("Il mio quadro (scritta dall'azienda) - stato");
    expect(reportTable(report).rows[0]![0]).toBe("Un altro mestiere");
    const text = buildInviteMessage({ name: "Ada", company: "Alfa", url: "u", expiresAt: "2026-12-30T10:00:00Z", role: "personalizzato", roomsTotal: 1, timeSec: 600, customGame: game([own]) });
    expect(text).toContain("una prova online.");
    expect(text).toContain("con attività interattive preparate");
    expect(text).toContain("Durata massima: 10 minuti. Stanze: 1.");
  });

  it("l'avviso nomina le stanze solo se il gioco ne ha anche di pronte", () => {
    expect(ownRoomsNote([A, B])).toBeNull();
    expect(ownRoomsNote([own])).toBe("Attività scritte dalla tua azienda, non verificate da SkillEscape.");
    expect(ownRoomsNote([A, own])).toBe("Attività scritte dalla tua azienda, non verificate da SkillEscape: Il mio quadro.");
  });

  it("colloquio: domande adatte a ogni mestiere solo per gli enigmi delle stanze proprie", () => {
    const puzzle = (roomId: string) => ({ puzzleId: `${roomId}-p1`, title: "T", level: 1, skill: "sicurezza", solved: false, wrongAttempts: 0, hintsUsed: 0, roomId });
    const d = (roomId: string) => ({
      candidate: { id: "c", name: "C", role: "sviluppatore", customGame: game([A, own]) }, puzzles: [puzzle(roomId)], rooms: [],
    }) as unknown as CandidateDetail;
    expect(JSON.stringify(buildInterview(d(own.id)))).toContain("Prima di iniziare un lavoro");
    expect(JSON.stringify(buildInterview(d(A.id)))).toContain("una funzione che riceve dati");
  });

  it("la linea usa i tempi veri delle stanze proprie", () => {
    const d = {
      candidate: { customGame: game([A, own]) }, session: { timeLimitSec: 960, startedAt: null },
      rooms: [{ id: A.id, level: 1 }, { id: own.id, level: 1 }],
    } as unknown as CandidateDetail;
    expect(buildLine(d).limits).toBe(true);
    expect(buildLine(d).rooms.map((r) => r.share)).toEqual([360 / 960, 600 / 960]);
  });

  it("aggiorna le versioni vecchie lasciandole al loro posto", () => {
    expect(withLatest(["stagista", "az-1"], [A, { ...own, latestId: "az-2" }])).toEqual(["stagista", "az-2"]);
  });
});
