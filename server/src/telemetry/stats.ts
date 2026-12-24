// Funzioni pure: metriche sul COME si svolge il compito (nessuna emozione, stress o personalità).
import type { Puzzle, SceneProp } from "../rooms/types.js";
import { V3_EVENT_TYPES, type EventType } from "./schema.js";

/**
 * Vista su cui si calcolano statistiche e metriche: una stanza del catalogo (partite vecchie) oppure,
 * per le partite v2, i soli enigmi estratti e le prop delle stanze aperte (`areas`, una per stanza).
 */
export interface RoomLike {
  puzzles: Puzzle[];
  scene: { props: SceneProp[] };
  areas?: { roomId: string; props: SceneProp[] }[];
}
type Room = RoomLike;

export interface StateLike {
  puzzleId: string;
  attempts: number;
  wrongAttempts: number;
  hintsUsed: number;
  solvedAt: Date | null;
}
export interface AnswerLike {
  puzzleId: string;
  attempt: number;
  correct: boolean;
  createdAt: Date;
}
export type HintLike = { puzzleId: string; hintNumber: number; createdAt: Date };
export interface EventLike {
  t: number;
  type: string;
  puzzleId?: string | null;
  roomId?: string | null;
  data: Record<string, unknown>;
}
export interface SessionLike {
  startedAt: Date;
  finishedAt: Date | null;
  timeLimitSec: number;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const r2 = (n: number): number => Math.round(n * 100) / 100;
const sorted = (events: EventLike[]): EventLike[] => [...events].sort((a, b) => a.t - b.t);

function sessionEndMs(events: EventLike[], session: SessionLike): number {
  if (session.finishedAt) return Math.max(0, session.finishedAt.getTime() - session.startedAt.getTime());
  const last = events.reduce((m, e) => Math.max(m, e.t), 0);
  return Math.max(last, 0);
}

/** Tempo attivo per enigma: intervalli puzzle_open -> puzzle_close (o prossimo open di altro enigma, o fine). */
function activeByPuzzle(events: EventLike[], endMs: number): Map<string, number> {
  const out = new Map<string, number>();
  let cur: { id: string; start: number } | null = null;
  const close = (at: number) => {
    if (cur) out.set(cur.id, (out.get(cur.id) ?? 0) + Math.max(0, at - cur.start));
    cur = null;
  };
  for (const e of sorted(events)) {
    if (!e.puzzleId) continue;
    if (e.type === "puzzle_open") {
      if (cur && cur.id === e.puzzleId) continue;
      close(e.t);
      cur = { id: e.puzzleId, start: e.t };
    } else if (e.type === "puzzle_close" && cur && cur.id === e.puzzleId) {
      close(e.t);
    }
  }
  close(Math.max(endMs, cur ? (cur as { start: number }).start : 0));
  return out;
}

export interface PuzzleStat {
  puzzleId: string;
  title: string;
  level: number;
  type: string;
  skill: string;
  solved: boolean;
  timeMs: number;
  activeMs: number;
  attempts: number;
  wrongAttempts: number;
  answerChanges: number;
  hintsUsed: number;
}

export function buildPuzzleStats(
  room: Room,
  states: StateLike[],
  answers: AnswerLike[],
  events: EventLike[],
  session: SessionLike,
  hints: HintLike[] = [],
): PuzzleStat[] {
  const endMs = sessionEndMs(events, session);
  const active = activeByPuzzle(events, endMs);
  const ordered = sorted(events);

  return room.puzzles.map((p) => {
    const st = states.find((s) => s.puzzleId === p.id);
    const ans = answers.filter((a) => a.puzzleId === p.id);
    const firstOpen = ordered.find((e) => e.type === "puzzle_open" && e.puzzleId === p.id);
    const solved = !!st?.solvedAt;
    // Inizio = il primo tra apertura (client), prima risposta e primo aiuto (server), in ms dall'avvio.
    const startMs = session.startedAt.getTime();
    const candidates: number[] = [];
    if (firstOpen) candidates.push(firstOpen.t);
    for (const a of ans) candidates.push(Math.max(0, a.createdAt.getTime() - startMs));
    for (const h of hints) if (h.puzzleId === p.id) candidates.push(Math.max(0, h.createdAt.getTime() - startMs));
    let timeMs = 0;
    if (candidates.length > 0) {
      const begin = Math.min(...candidates);
      const stop = solved && st?.solvedAt ? st.solvedAt.getTime() - startMs : endMs;
      timeMs = Math.max(0, stop - begin);
    }
    // Senza puzzle_open/close del client ma con risposte del server, il tempo attivo è stimato con timeMs.
    const activeMs = active.has(p.id) ? (active.get(p.id) ?? 0) : ans.length > 0 ? timeMs : 0;
    const attempts = st ? st.attempts : ans.length;
    const wrong = st ? st.wrongAttempts : ans.filter((a) => !a.correct).length;
    const changes = ordered
      .filter((e) => e.type === "answer_change" && e.puzzleId === p.id)
      .reduce((s, e) => s + num(e.data.changes), 0);
    return {
      puzzleId: p.id,
      title: p.title,
      level: p.level,
      type: p.type,
      skill: p.skill,
      solved,
      timeMs: Math.round(timeMs),
      activeMs: Math.round(activeMs),
      attempts,
      wrongAttempts: wrong,
      answerChanges: changes,
      hintsUsed: st?.hintsUsed ?? 0,
    };
  });
}

export interface Metrics {
  accuracy: number | null;
  speedVsExpected: number | null;
  avgAttempts: number | null;
  hintsUsed: number;
  hintsAvailable: number;
  consistency: number | null;
  puzzleOrder: string[];
  exploration: { objectsInteracted: number; objectsTotal: number; areaCoverage: number | null };
  anomalies: {
    focusLostCount: number;
    focusLostMs: number;
    pasteCount: number;
    pasteChars: number;
    fullscreenExitCount: number | null;
    fullscreenAwayMs: number | null;
  };
  process: ProcessMetrics;
  techIssues: { lowFps: number; network: number; xrExit: number } | null;
}

/** Ogni campo è null se il dato manca, mai 0. */
export interface ProcessMetrics {
  avgFirstActionMs: number | null;
  reopenedPuzzles: number | null;
  avgRecoveryMs: number | null;
  solvedAfterHint: number | null;
}

const avg = (v: number[]): number | null => (v.length > 0 ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null);

function buildProcess(states: StateLike[], answers: AnswerLike[], ordered: EventLike[]): ProcessMetrics {
  // Aperture per enigma: due puzzle_open di fila sullo stesso enigma sono la stessa apertura (come in activeByPuzzle)
  const opens = new Map<string, number>();
  let current: string | null = null;
  const firstActions: number[] = [];
  const counted = new Set<string>();
  for (const e of ordered) {
    if (!e.puzzleId) continue;
    if (e.type === "puzzle_open" && current !== e.puzzleId) {
      current = e.puzzleId;
      opens.set(current, (opens.get(current) ?? 0) + 1);
      counted.delete(current);
    } else if (e.type === "puzzle_close" && current === e.puzzleId) {
      current = null;
    } else if (e.type === "first_action" && !counted.has(e.puzzleId)) {
      counted.add(e.puzzleId);
      firstActions.push(num(e.data.msSinceOpen));
    }
  }

  const recoveries: number[] = [];
  const lastWrong = new Map<string, number>();
  for (const a of [...answers].sort((x, y) => x.attempt - y.attempt)) {
    const at = a.createdAt.getTime();
    const wrongAt = lastWrong.get(a.puzzleId);
    if (wrongAt !== undefined) recoveries.push(Math.max(0, at - wrongAt));
    if (a.correct) lastWrong.delete(a.puzzleId);
    else lastWrong.set(a.puzzleId, at);
  }

  return {
    avgFirstActionMs: avg(firstActions),
    reopenedPuzzles: opens.size > 0 ? [...opens.values()].filter((n) => n > 1).length : null,
    avgRecoveryMs: avg(recoveries),
    // Gli aiuti si danno solo prima della soluzione: risolto con aiuti = risolto dopo un aiuto
    solvedAfterHint: states.length > 0 ? states.filter((s) => s.solvedAt && s.hintsUsed > 0).length : null,
  };
}

export function buildMetrics(
  room: Room,
  states: StateLike[],
  answers: AnswerLike[],
  events: EventLike[],
  session: SessionLike,
  hints: HintLike[] = [],
): Metrics {
  const stats = buildPuzzleStats(room, states, answers, events, session, hints);
  const ordered = sorted(events);

  const accuracy = answers.length > 0 ? r2(answers.filter((a) => a.correct).length / answers.length) : null;

  const solvedStats = stats.filter((s) => s.solved);
  const expectedMs = solvedStats.reduce(
    (s, st) => s + (room.puzzles.find((p) => p.id === st.puzzleId)?.expectedSec ?? 0) * 1000,
    0,
  );
  const activeSolved = solvedStats.reduce((s, st) => s + st.activeMs, 0);
  const speedVsExpected = expectedMs > 0 ? r2(activeSolved / expectedMs) : null;

  const openedIds: string[] = [];
  for (const e of ordered) {
    if (e.type === "puzzle_open" && e.puzzleId && !openedIds.includes(e.puzzleId)) openedIds.push(e.puzzleId);
  }
  const touched = stats.filter((s) => openedIds.includes(s.puzzleId) || s.attempts > 0);
  const avgAttempts =
    touched.length > 0 ? r2(touched.reduce((s, st) => s + st.attempts, 0) / touched.length) : null;

  let consistency: number | null = null;
  const ratios = solvedStats
    .map((st) => {
      const exp = (room.puzzles.find((p) => p.id === st.puzzleId)?.expectedSec ?? 0) * 1000;
      return exp > 0 ? st.activeMs / exp : NaN;
    })
    .filter((x) => Number.isFinite(x));
  if (ratios.length >= 2) {
    const mean = ratios.reduce((s, x) => s + x, 0) / ratios.length;
    if (mean > 0) {
      const variance = ratios.reduce((s, x) => s + (x - mean) ** 2, 0) / ratios.length;
      const cv = Math.sqrt(variance) / mean;
      consistency = r2(Math.min(1, Math.max(0, 1 - cv)));
    }
  }

  // Esplorazione per area: una sola (stanza vecchia) o una per stanza aperta (partita v2, eventi con roomId).
  // Area = rettangolo che contiene le prop, a celle di 1 m; gli oggetti si contano per stanza.
  const multi = room.areas !== undefined;
  const areas = (room.areas ?? [{ roomId: "", props: room.scene.props }]).map((a) => {
    const xs = a.props.map((p) => p.position[0]);
    const zs = a.props.map((p) => p.position[2]);
    const box = {
      minX: Math.floor(Math.min(...xs)),
      maxX: Math.floor(Math.max(...xs)),
      minZ: Math.floor(Math.min(...zs)),
      maxZ: Math.floor(Math.max(...zs)),
    };
    const total = a.props.length > 0 ? (box.maxX - box.minX + 1) * (box.maxZ - box.minZ + 1) : 0;
    return { roomId: a.roomId, props: a.props, box, total };
  });
  const areaOf = (e: EventLike) => (multi ? areas.find((a) => a.roomId === e.roomId) : areas[0]);
  const objects = new Set<string>();
  const cells = new Set<string>();
  const totalCells = areas.reduce((s, a) => s + a.total, 0);
  const objectsTotal = areas.reduce((s, a) => s + a.props.length, 0);

  let focusLostCount = 0;
  let focusLostMs = 0;
  let pasteCount = 0;
  let pasteChars = 0;
  // Il client v3 manda sempre mode_change all'inizio: senza eventi v3 questi dati non sono stati raccolti
  const v3 = ordered.some((e) => V3_EVENT_TYPES.has(e.type as EventType));
  let fullscreenExitCount = 0;
  const fullscreenAway: number[] = [];
  const techIssues = { lowFps: 0, network: 0, xrExit: 0 };
  for (const e of ordered) {
    if (e.type === "object_interact" && typeof e.data.objectId === "string") {
      const a = areaOf(e);
      if (a && (!multi || a.props.some((p) => p.id === e.data.objectId))) objects.add(`${a.roomId}:${e.data.objectId}`);
    } else if (e.type === "position_sample") {
      const a = areaOf(e);
      const cx = Math.floor(num(e.data.x));
      const cz = Math.floor(num(e.data.z));
      if (a && cx >= a.box.minX && cx <= a.box.maxX && cz >= a.box.minZ && cz <= a.box.maxZ) {
        cells.add(`${a.roomId}:${cx},${cz}`);
      }
    } else if (e.type === "focus_lost") focusLostCount++;
    else if (e.type === "focus_gained") focusLostMs += num(e.data.msAway);
    else if (e.type === "paste") {
      pasteCount++;
      pasteChars += num(e.data.chars);
    } else if (e.type === "fullscreen_exit") fullscreenExitCount++;
    else if (e.type === "fullscreen_enter") fullscreenAway.push(num(e.data.msAway));
    else if (e.type === "tech_issue") {
      if (e.data.kind === "low_fps") techIssues.lowFps++;
      else if (e.data.kind === "network") techIssues.network++;
      else if (e.data.kind === "xr_exit") techIssues.xrExit++;
    }
  }

  return {
    accuracy,
    speedVsExpected,
    avgAttempts,
    hintsUsed: stats.reduce((s, st) => s + st.hintsUsed, 0),
    hintsAvailable: room.puzzles.reduce((s, p) => s + p.hints.length, 0),
    consistency,
    puzzleOrder: openedIds,
    exploration: {
      objectsInteracted: objects.size,
      objectsTotal,
      areaCoverage: totalCells > 0 ? r2(Math.min(1, cells.size / totalCells)) : null,
    },
    anomalies: {
      focusLostCount,
      focusLostMs,
      pasteCount,
      pasteChars,
      fullscreenExitCount: v3 ? fullscreenExitCount : null,
      // Uscito e mai rientrato: la durata non si conosce
      fullscreenAwayMs:
        !v3 || (fullscreenExitCount > 0 && fullscreenAway.length === 0) ? null : fullscreenAway.reduce((s, x) => s + x, 0),
    },
    process: buildProcess(states, answers, ordered),
    techIssues: v3 ? techIssues : null,
  };
}

export type TimelineEntry =
  | { t: number; type: "room_enter"; roomId?: string }
  | { t: number; type: "room_exit"; reason: string | null; roomId?: string }
  | { t: number; type: "puzzle_open"; puzzleId: string }
  | { t: number; type: "answer_submit"; puzzleId: string; correct: boolean; attempt: number }
  | { t: number; type: "hint_request"; puzzleId: string; hintNumber: number }
  | { t: number; type: "focus_lost"; durationMs: number | null }
  | { t: number; type: "paste"; puzzleId: string | null; chars: number };

/**
 * Solo tappe aggregate. Mai position_sample, object_interact, answer_change, session_meta né il campo di paste.
 * Risposte e aiuti vengono SOLO dal server (fonte affidabile): gli eventi client answer_submit/hint_request si ignorano.
 */
export function buildTimeline(
  events: EventLike[],
  server: { startedAt: Date; answers: AnswerLike[]; hints: HintLike[] },
): TimelineEntry[] {
  const ordered = sorted(events);
  const out: TimelineEntry[] = [];
  const rel = (d: Date) => Math.max(0, d.getTime() - server.startedAt.getTime());
  ordered.forEach((e, i) => {
    const pid = e.puzzleId ?? "";
    // Con più stanze l'ingresso e l'uscita dicono anche quale stanza
    const room = e.roomId ? { roomId: e.roomId } : {};
    switch (e.type) {
      case "room_enter":
        out.push({ t: e.t, type: "room_enter", ...room });
        break;
      case "room_exit":
        out.push({ t: e.t, type: "room_exit", reason: typeof e.data.reason === "string" ? e.data.reason : null, ...room });
        break;
      case "puzzle_open":
        out.push({ t: e.t, type: "puzzle_open", puzzleId: pid });
        break;
      case "focus_lost": {
        const next = ordered.slice(i + 1).find((x) => x.type === "focus_gained");
        out.push({ t: e.t, type: "focus_lost", durationMs: next ? num(next.data.msAway) : null });
        break;
      }
      case "paste":
        out.push({ t: e.t, type: "paste", puzzleId: e.puzzleId ?? null, chars: num(e.data.chars) });
        break;
    }
  });
  for (const a of server.answers)
    out.push({ t: rel(a.createdAt), type: "answer_submit", puzzleId: a.puzzleId, correct: a.correct, attempt: a.attempt });
  for (const h of server.hints)
    out.push({ t: rel(h.createdAt), type: "hint_request", puzzleId: h.puzzleId, hintNumber: h.hintNumber });
  return out.sort((x, y) => x.t - y.t);
}

/**
 * L'ultima uscita dallo schermo intero non ha un rientro. Dopo una ricarica della pagina il rientro non viene
 * registrato: se poi il candidato ha aperto una stanza o un enigma, stava giocando.
 */
export function leftFullscreen(events: EventLike[]): boolean {
  const last = sorted(events)
    .filter((e) => ["fullscreen_exit", "fullscreen_enter", "room_enter", "puzzle_open"].includes(e.type))
    .at(-1);
  return last?.type === "fullscreen_exit";
}

/** Modalità usata per più tempo (null se sconosciuta) e modalità usate, in ordine di primo uso. */
export function modeUsage(events: EventLike[], endMs: number): { mode: string | null; modesUsed: string[] } {
  const changes = sorted(events).filter((e) => e.type === "mode_change");
  const at = (i: number) => Math.min(changes[i]?.t ?? endMs, endMs);
  const totals = new Map<string, number>();
  changes.forEach((e, i) => {
    const mode = String(e.data.mode);
    totals.set(mode, (totals.get(mode) ?? 0) + at(i + 1) - at(i));
  });
  const [top] = [...totals].sort((a, b) => b[1] - a[1]);
  return { mode: top?.[0] ?? null, modesUsed: [...totals.keys()] };
}

export interface DeviceInfo {
  class: string;
  screenBand: string;
  avgFps: number;
}

export function deviceFromEvents(events: EventLike[]): DeviceInfo | null {
  const metas = sorted(events).filter((e) => e.type === "session_meta");
  const last = metas[metas.length - 1];
  if (!last) return null;
  return {
    class: String(last.data.device ?? ""),
    screenBand: String(last.data.screenBand ?? ""),
    avgFps: num(last.data.avgFps),
  };
}
