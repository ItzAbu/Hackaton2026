import { describe, expect, it } from "vitest";
import { SKILL_LABEL } from "./format";
import { buildInsights } from "./insights";
import { buildInterview } from "./interview";
import { buildReply } from "./reply";
import draft from "../../../server/src/rooms/custom/draft.ts?raw";
import { skillAreas } from "./scoreReasons";
import { detailRoomTitle, roomTitle } from "./rooms";
import type { CandidateDetail, PuzzleResult, RoleId, RoomStatus } from "./types";

const DEV_SKILLS = ["lettura-codice", "debug", "logica", "sicurezza", "complessita", "git", "asincrono", "sql", "http", "concorrenza", "architettura", "incidenti"];
const ELECTRIC_SKILLS = ["sicurezza", "circuiti", "logica", "calcolo", "normativa", "diagnosi"];

const ACCOUNTANT_SKILLS = ["precisione", "calcolo", "controllo", "normativa", "priorita", "logica"];

const SUPPORT_SKILLS = ["comprensione", "controllo", "precisione", "priorita", "calcolo", "normativa", "logica"];

const all = (d: CandidateDetail) => {
  const g = buildInterview(d);
  return [...g.personal, ...g.other, ...g.common];
};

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
  it("titoli delle stanze: prima quelli di d.rooms, poi quelli del ruolo", () => {
    expect(roomTitle(2)).toBe("Junior Developer");
    const d = detail("elettricista", [], true);
    expect(detailRoomTitle(d, 2)).toBe("Aiuto elettricista");
    d.rooms = [{ level: 2, title: "Dal server" }] as CandidateDetail["rooms"];
    expect(detailRoomTitle(d, 2)).toBe("Dal server");
  });

  const withRooms = (...status: RoomStatus[]): CandidateDetail => ({
    ...detail("sviluppatore", [], true), levelReached: 5,
    rooms: status.map((s, i) => ({ id: `r${i}`, level: i + 1, title: roomTitle(i + 1), status: s })) as CandidateDetail["rooms"],
  });

  it("stanze 1 e 5 risolte, le altre scadute: 2 su 5, mai tutte", () => {
    const d = withRooms("solved", "timeout", "timeout", "timeout", "solved");
    const { strengths, toExplore } = buildInsights(d);
    expect(toExplore).toContain("Ha risolto 2 stanze su 5. Non risolte: Junior Developer, Mid Developer, Senior Developer.");
    const question = all(d)[0].text;
    expect(question).toContain("Non hai risolto la stanza Junior Developer");
    expect([...strengths, question].join()).not.toMatch(/tutte|livello/);
    expect(buildInsights(withRooms("solved", "solved")).strengths).toContain("Ha risolto tutte le 2 stanze.");
  });

  it("prova chiusa prima: non si dice che la stanza era difficile", () => {
    expect(all(withRooms("solved", "playing", "locked"))[0].text).toBe("La prova si è chiusa nella stanza Junior Developer: che cosa è successo?");
    expect(all(withRooms("solved", "available", "locked"))[0].text).toContain("prima della stanza Junior Developer");
  });

  it("una competenza è un punto forte solo da 3 enigmi in su; lo sviluppatore ha tre gruppi", () => {
    const scored = (role: RoleId, skills: string[]): CandidateDetail => {
      const d = detail(role, skills, true);
      return { ...d, score: { total: 0, max: 0, bySkill: [...new Set(skills)].map((skill) => {
        const n = skills.filter((s) => s === skill).length * 100;
        return { skill, score: n, max: n };
      }) } };
    };
    const names = (d: CandidateDetail) => skillAreas(d).map((s) => `${s.skill} ${s.puzzles.length}`);
    const one = scored("elettricista", ["logica", "circuiti", "circuiti", "circuiti"]);
    expect(names(one)).toEqual(["Logica 1", "Circuiti 3"]);
    const text = buildInsights(one).strengths.join();
    expect(text).toContain("Circuiti: 300 punti su 300 (100%) in 3 enigmi.");
    expect(text).not.toContain("Logica");
    expect(names(scored("sviluppatore", [...DEV_SKILLS, "strutture-dati", "algoritmi", "ricorsione", "diagnosi"]))).toEqual([
      "Leggere e correggere codice 2", "Logica e algoritmi 5", "Sistemi: dati, servizi, sicurezza, progetto 8", "Diagnosi 1",
    ]);
  });

  it.each([
    ["elettricista", ELECTRIC_SKILLS],
    ["sviluppatore", DEV_SKILLS],
    ["contabile", ACCOUNTANT_SKILLS],
    ["assistenza", SUPPORT_SKILLS],
  ] as const)("%s: una domanda per ogni competenza, risolta o no", (role, skills) => {
    for (const solved of [true, false]) {
      const links = all(detail(role, [...skills], solved)).map((q) => q.link);
      for (const s of skills) expect(links.some((l) => l.endsWith(`(${SKILL_LABEL[s]})`)), s).toBe(true);
    }
  });
});

describe("scheda del colloquio e risposta", () => {
  // le competenze vengono dal catalogo del server, non da un elenco copiato
  const skills = [...draft.match(/export const SKILLS = \[([^\]]*)\]/)![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);

  it("ogni competenza del catalogo ha domande e segni suoi", () => {
    expect(skills).toContain("ricorsione");
    for (const solved of [true, false]) {
      for (const skill of skills) {
        const q = all(detail("sviluppatore", [skill], solved)).find((x) => x.link.endsWith(`(${SKILL_LABEL[skill]})`));
        expect(q?.listen.length, skill).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("le prime tre domande sono identiche per due candidati dello stesso gioco, poi tre personali", () => {
    const a = buildInterview(detail("sviluppatore", DEV_SKILLS, false));
    const b = buildInterview(detail("sviluppatore", ["git"], true));
    expect(a.common).toHaveLength(3);
    expect(a.common).toEqual(b.common);
    expect(a.personal).toHaveLength(3);
    expect(a.other.length).toBeGreaterThan(0);
  });

  it("la risposta al candidato non ha punti, percentuali, posizione o confronti", () => {
    const d = detail("sviluppatore", ["git", "debug"], true);
    d.score = { total: 87, max: 99, bySkill: [] };
    d.session = { durationSec: 750 } as CandidateDetail["session"];
    d.rooms = [{ status: "solved", totalPuzzles: 2 }, { status: "timeout", totalPuzzles: 1 }] as CandidateDetail["rooms"];
    for (const kind of ["yes", "no"] as const) {
      const text = buildReply(d, "Alfa", kind);
      expect(text).toContain("Stanze superate: 1 su 2. Enigmi risolti: 2 su 3. Durata: 12:30.");
      expect(text).toContain("Puoi chiedere una spiegazione o una revisione rispondendo a questo messaggio.");
      expect(text).not.toMatch(/punt|%|posizione|classifica|altri candidati|87|99/i);
    }
  });
});
