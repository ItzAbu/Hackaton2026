// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setEnglish } from "../game/text";
import type { GameApi } from "../services";
import { ApiError, type PlayInfo, type PlayReport } from "../types/api";
import { EndScreen } from "./EndScreen";

vi.mock("./OfficeShell", () => ({ OfficeShell: ({ title, children }: { title: string; children: React.ReactNode }) => <main><h1>{title}</h1>{children}</main> }));

const at = (sec: number) => new Date(Date.parse("2026-12-24T10:00:00Z") + sec * 1000).toISOString();
const REPORT: PlayReport = {
  role: "elettricista", timeLimitSec: 840, durationSec: 125,
  rooms: [
    { id: "a", level: 1, title: "Apprendista (prova)", status: "solved", startedAt: at(0), finishedAt: at(120), durationSec: 120, solvedCount: 3, totalPuzzles: 3, score: 280, maxScore: 300 },
    { id: "b", level: 2, title: "Aiuto elettricista (prova)", status: "available", startedAt: null, finishedAt: null, durationSec: null, solvedCount: 0, totalPuzzles: 3, score: 0, maxScore: 0 },
  ],
  puzzles: [40, 80, 120].map((sec, i) => ({ puzzleId: `p${i}`, roomId: "a", solvedAt: at(sec), points: i ? 100 : 80, maxPoints: 100 })),
  score: { total: 280, max: 600, bySkill: [{ skill: "circuiti", score: 180, max: 200 }, { skill: "sicurezza", score: 100, max: 100 }] },
};
const report = vi.fn<GameApi["report"]>();
const api = { report, requests: async () => ({ requests: [] }) } as unknown as GameApi;
const result = { roomsSolved: 1, roomsTotal: 2, solvedCount: 3, totalPuzzles: 6, durationSec: 125, message: "Grazie!" };

let root: Root, box: HTMLElement;
const text = () => box.textContent!;
async function open(info: Partial<PlayInfo> = {}) {
  const play = { companyName: "SkillEscape", candidateName: "Candidato demo", role: { id: "elettricista" }, rooms: [], ...info } as unknown as PlayInfo;
  await act(async () => root.render(<EndScreen api={api} token="t" info={play} result={result} />));
}
const shown = () => vi.waitFor(async () => { await act(async () => {}); expect(box.querySelector(".gm-report")).not.toBeNull(); });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  report.mockReset().mockResolvedValue(REPORT);
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); setEnglish(false); });

it("a fine demo mostra punteggio, competenze e stanze, e dice che decide una persona", async () => {
  await open();
  await shown();
  for (const t of ["Che cosa vedrebbe l'azienda", "280 / 600", "decide una persona", "chi fa una prova vera non vede il punteggio", "Apprendista (prova)280/300 punti3/3 enigmi02:00risolta", "non iniziata", "02:05 su 14:00", "Circuiti2 enigmi", "180/200"]) expect(text()).toContain(t);
  expect(box.querySelectorAll(".co-line .co-dot")).toHaveLength(3);
});

it("in inglese non resta nulla in italiano", async () => {
  setEnglish(true);
  await open({ rooms: [{ id: "a", title: "Apprentice (demo)" }, { id: "b", title: "Electrician's mate (demo)" }] as PlayInfo["rooms"] });
  await shown();
  const part = box.querySelector(".gm-report")!.textContent!;
  for (const t of ["What the company would see", "Apprentice (demo)280/300 points", "Electrician's mate (demo)not started", "Circuits2 puzzles", "Safety1 puzzle"]) expect(part).toContain(t);
  expect(part).not.toMatch(/punt|enigm|stanz|non |prova|Sicurezza/);
});

it("404: la schermata resta quella di prima", async () => {
  report.mockRejectedValue(new ApiError(404, "not_found", "Report non disponibile"));
  await open();
  await vi.waitFor(async () => { await act(async () => {}); expect(report).toHaveBeenCalled(); });
  expect(box.querySelector(".gm-report, [role=alert]")).toBeNull();
  expect(text()).toContain("Torna alla guida");
});

it("un invito vero non chiede nemmeno il report", async () => {
  await open({ companyName: "Acme", candidateName: "Giulia Rossi" });
  await act(async () => { await import("./DemoReport"); });
  expect(report).not.toHaveBeenCalled();
  expect(box.querySelector(".gm-report")).toBeNull();
});
