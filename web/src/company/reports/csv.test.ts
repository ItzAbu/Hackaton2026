import { describe, expect, it } from "vitest";
import { formatCell, reportTable, toCsv } from "./csv";
import type { CandidateListItem, Report } from "../types";

describe("formatCell", () => {
  it("usa la virgola decimale per i numeri", () => {
    expect(formatCell(0.5)).toBe("0,5");
    expect(formatCell(12)).toBe("12");
    expect(formatCell(-3.25)).toBe("-3,25");
  });
  it("lascia vuoti null e undefined", () => {
    expect(formatCell(null)).toBe("");
    expect(formatCell(undefined)).toBe("");
  });
  it("mette tra virgolette e raddoppia le virgolette", () => {
    expect(formatCell('Mario "Rossi"')).toBe('"Mario ""Rossi"""');
    expect(formatCell("a;b")).toBe('"a;b"');
    expect(formatCell("a\nb")).toBe('"a\nb"');
  });
  it("blocca la CSV injection", () => {
    expect(formatCell("=SOMMA(A1)")).toBe("'=SOMMA(A1)");
    expect(formatCell("+39 333")).toBe("'+39 333");
    expect(formatCell("-1")).toBe("'-1");
    expect(formatCell("@cmd")).toBe("'@cmd");
    expect(formatCell("\tx")).toBe("'\tx");
    expect(formatCell("\rx")).toBe('"\'\rx"');
  });
});

describe("toCsv", () => {
  it("inizia con il BOM e usa ; e CRLF", () => {
    const csv = toCsv({ headers: ["a", "b"], rows: [["x", 1.5]] });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe("a;b\r\nx;1,5\r\n");
  });
});

describe("reportTable", () => {
  it("una riga per candidato, con ruolo e risultati per stanza", () => {
    const report: Report = {
      role: "elettricista",
      candidates: 1,
      completionRate: 1,
      avgScore: 80,
      bySkill: [],
      byRoom: [
        { roomId: "apprendista", title: "Apprendista", avgScore: 80, completionRate: 1 },
        { roomId: "aiuto", title: "Aiuto", avgScore: null, completionRate: 0 },
      ],
      rows: [
        { candidateId: "c1", name: "Mario Rossi", status: "finished", score: 80, rooms: [{ roomId: "apprendista", score: 75.5, status: "solved" }] },
      ],
    };
    expect(toCsv(reportTable(report))).toBe(
      "\uFEFFRuolo;Nome;Email;Stato;Invitato il;Concluso il;Durata (min);Punteggio (%);Stanze superate;Apprendista - punteggio (%);Apprendista - stato;Aiuto - punteggio (%);Aiuto - stato\r\n" +
        "Elettricista;Mario Rossi;;completato;;;;80;1;75,5;risolta;;\r\n",
    );
  });

  it("unisce email, date e durata dalla lista candidati per id", () => {
    const report: Report = {
      role: "sviluppatore",
      candidates: 2,
      completionRate: 0.5,
      avgScore: 60,
      bySkill: [],
      byRoom: [{ roomId: "r1", title: "Stanza 1", avgScore: 60, completionRate: 0.5 }],
      rows: [
        { candidateId: "c1", name: "=Mario", status: "finished", score: 60, rooms: [{ roomId: "r1", score: 60, status: "solved" }] },
        { candidateId: "c2", name: "Anna", status: "invited", score: null, rooms: [{ roomId: "r1", score: 0, status: "locked" }] },
      ],
    };
    const candidates = [
      {
        id: "c1", name: "=Mario", email: "mario@example.com", status: "finished", createdAt: new Date(2026, 11, 5, 9, 30).toISOString(),
        startedAt: null, finishedAt: new Date(2026, 11, 5, 10, 0).toISOString(), durationSec: 1830,
        solvedCount: 1, totalPuzzles: 3, score: null,
      },
    ] as CandidateListItem[];
    expect(toCsv(reportTable(report, candidates))).toBe(
      "\uFEFFRuolo;Nome;Email;Stato;Invitato il;Concluso il;Durata (min);Punteggio (%);Stanze superate;Stanza 1 - punteggio (%);Stanza 1 - stato\r\n" +
        "Sviluppatore;'=Mario;mario@example.com;completato;05/12/2026 09:30;05/12/2026 10:00;30,5;60;1;60;risolta\r\n" +
        "Sviluppatore;Anna;;invitato;;;;;0;0;bloccata\r\n",
    );
  });
});
