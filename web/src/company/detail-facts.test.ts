import { describe, expect, it } from "vitest";
import { buildFacts, earlyExit, eventText, roomStatusText } from "./detail-facts";
import type { CandidateDetail } from "./types";

const base: CandidateDetail = {
  candidate: { id: "c", name: "n", email: "e", status: "finished", createdAt: "" },
  session: null,
  score: null,
  puzzles: null,
  metrics: null,
  timeline: [],
};
const value = (d: CandidateDetail, label: string) => buildFacts(d).find((f) => f.label === label)!.value;
const anomalies = (focusLostCount: number, focusLostMs: number) =>
  ({ anomalies: { focusLostCount, focusLostMs, pasteCount: 0, pasteChars: 0 } }) as CandidateDetail["metrics"];

describe("fatti sullo svolgimento", () => {
  it("uscita prima della fine: detto, e la stanza lasciata è interrotta", () => {
    const d = {
      ...base,
      session: { finishedAt: "2026-12-23T10:00:00Z", endReason: "finished" } as CandidateDetail["session"],
      rooms: [{ status: "solved" }, { status: "playing" }, { status: "locked" }] as CandidateDetail["rooms"],
    };
    expect(earlyExit(d)).toBe("Conclusa prima della fine, 1 stanza su 3");
    expect(earlyExit({ ...d, rooms: [{ status: "solved" }, { status: "timeout" }] as CandidateDetail["rooms"] })).toBeNull();
    expect(earlyExit({ ...d, session: null })).toBeNull();
    expect(roomStatusText("playing", true)).toBe("interrotta");
    expect(roomStatusText("playing", false)).toBe("in corso");
  });

  it("dati assenti: non disponibile, mai zero", () => {
    for (const f of buildFacts(base)) expect(f.value).toBe("non disponibile");
  });

  it("zero registrato resta zero", () => {
    const d = { ...base, metrics: anomalies(0, 0), pauses: { count: 0, totalSec: 0 } };
    expect(value(d, "Uscite dalla finestra")).toBe("0 volte");
    expect(value(d, "Pause")).toBe("0 volte");
  });

  it("uscita senza rientro: durata non disponibile", () => {
    const lost = { t: 1000, type: "focus_lost", durationMs: null as unknown as undefined };
    const d = { ...base, metrics: anomalies(1, 0), timeline: [lost] };
    expect(value(d, "Uscite dalla finestra")).toBe("1 volta, durata non disponibile");
    expect(eventText(lost)).toBe("Finestra lasciata (durata non disponibile)");
  });

  it("dati versione 3: modalità, schermo intero e valori mancanti", () => {
    const d = {
      ...base,
      session: { mode: "vr", modesUsed: ["desktop", "vr"] } as unknown as CandidateDetail["session"],
      metrics: {
        anomalies: { focusLostCount: 0, focusLostMs: 0, pasteCount: 0, pasteChars: 0, fullscreenExitCount: 2, fullscreenAwayMs: null },
        process: { avgFirstActionMs: 4200, reopenedPuzzles: 0, avgRecoveryMs: null, solvedAfterHint: 1 },
        techIssues: null,
      } as unknown as CandidateDetail["metrics"],
    };
    expect(value(d, "Modalità di gioco")).toBe("visore VR, usata anche: computer");
    expect(value(d, "Uscite dallo schermo intero")).toBe("2 volte, durata non disponibile");
    expect(value(d, "Enigmi riaperti")).toBe("0");
    expect(value(d, "Tempo medio tra un errore e il tentativo dopo")).toBe("non disponibile");
    expect(value(d, "Problemi tecnici segnalati")).toBe("non disponibile");
  });

});
