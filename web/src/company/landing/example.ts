// Partita di esempio della home, INVENTATA e sempre segnata "Esempio" in pagina. Ha la forma dei dati veri
// (CandidateDetail), così la home usa gli stessi componenti e gli stessi calcoli dell'area aziende.
import type { CandidateDetail, PuzzleResult, TimelineEntry } from "../types";
import { DEV_ROOMS } from "../rooms";

const START = Date.parse("2026-12-15T09:00:00Z");
const iso = (sec: number) => new Date(START + sec * 1000).toISOString();

/** competenza, secondi dall'inizio della stanza (soluzione, oppure apertura se non risolto), errori, aiuti, risolto */
type Row = [skill: string, at: number, wrong: number, hints: number, solved: boolean];
const PLAYED: { sec: number; rows: Row[] }[] = [
  { sec: 250, rows: [["lettura-codice", 65, 0, 0, true], ["logica", 140, 1, 0, true], ["lettura-codice", 250, 0, 0, true]] },
  { sec: 395, rows: [["debug", 110, 0, 0, true], ["logica", 290, 0, 1, true], ["lettura-codice", 395, 0, 0, true]] },
  { sec: 600, rows: [["debug", 150, 0, 0, true], ["sql", 330, 1, 0, true], ["sql", 345, 2, 0, false], ["git", 500, 0, 0, false]] },
  { sec: 640, rows: [["sicurezza", 140, 0, 0, true], ["debug", 300, 0, 1, true], ["git", 455, 0, 1, true], ["sicurezza", 640, 0, 0, true]] },
  { sec: 840, rows: [["architettura", 260, 0, 0, true], ["sql", 520, 1, 1, true], ["architettura", 540, 1, 0, false], ["sicurezza", 730, 0, 0, false]] },
];

/** La regola di server/src/scoring/score.ts: serve solo a far tornare i conti di questo esempio. */
const points = ([, , wrong, hints, solved]: Row) => (solved ? Math.round(100 * Math.max(0.3, 1 - 0.1 * wrong - 0.2 * hints)) : 0);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

const puzzles: PuzzleResult[] = [];
const timeline: TimelineEntry[] = [];
let from = 0;
const rooms = PLAYED.map(({ sec, rows }, i) => {
  const { id, level, title } = DEV_ROOMS[i];
  for (const row of rows) {
    const [skill, at, wrongAttempts, hintsUsed, solved] = row;
    const puzzleId = `esempio-${puzzles.length + 1}`;
    puzzles.push({
      puzzleId, title: `Enigma ${puzzles.length + 1}`, level, type: "", skill, solved, timeMs: null, activeMs: null, attempts: wrongAttempts + (solved ? 1 : 0),
      wrongAttempts, answerChanges: 0, hintsUsed, points: points(row), maxPoints: 100, roomId: id,
    });
    timeline.push({ t: (from + at) * 1000, puzzleId, ...(solved ? { type: "answer_submit", correct: true } : { type: "puzzle_open" }) });
  }
  const solvedCount = rows.filter((r) => r[4]).length;
  const room = {
    id, level, title, status: solvedCount === rows.length ? "solved" as const : "timeout" as const,
    startedAt: iso(from), finishedAt: iso(from + sec), durationSec: sec,
    solvedCount, totalPuzzles: rows.length, score: sum(rows.map(points)), maxScore: rows.length * 100,
  };
  from += sec;
  return room;
});

const skills = [...new Set(puzzles.map((p) => p.skill))];

export const EXAMPLE: CandidateDetail = {
  candidate: { id: "esempio", name: "Candidato A", email: "", status: "finished", createdAt: iso(0), role: "sviluppatore" },
  session: {
    startedAt: iso(0), finishedAt: iso(from), durationSec: from, timeLimitSec: sum(DEV_ROOMS.map((r) => r.timeMin * 60)),
    endReason: "finished", consentVersion: "", device: null,
  },
  score: {
    total: sum(puzzles.map((p) => p.points)),
    max: puzzles.length * 100,
    bySkill: skills.map((skill) => {
      const of = puzzles.filter((p) => p.skill === skill);
      return { skill, score: sum(of.map((p) => p.points)), max: of.length * 100 };
    }),
  },
  puzzles, metrics: null, timeline, rooms,
  levelReached: Math.max(...rooms.filter((r) => r.status === "solved").map((r) => r.level)),
};
