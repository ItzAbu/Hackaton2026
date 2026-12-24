// Server finto in memoria, flusso a 5 stanze con enigmi a caso (proposta in docs/log/decisioni.md). Solo sviluppo.
import { ApiError, type Answer, type AnswerResult, type CandidateRequest, type Language, type LanguageId, type PlayReport, type Puzzle, type Room, type RoomStatus, type RoomSummary, type RoleInfo } from "../../types/api";
import type { GameApi } from "../gameApi";
import { builtData } from "../../game/puzzles/network/mounts";
import { validateCode, validateLinks, validateMounted } from "./mockCheck";
import { LANGUAGES, mockCatalog, mockSecrets, type CatalogPuzzle, type CatalogRoom } from "./mockCatalog";
import { assistenzaCatalog } from "./assistenza/catalog";
import { contabileCatalog } from "./contabile/catalog";
import { elettricistaCatalog } from "./elettricista/catalog";
import { sistemistaCatalog } from "./sistemista/catalog";

// Giochi distinti con lo stesso motore: il token sceglie il gioco ("demo-<ruolo>...", altrimenti sviluppatore).
interface Game { role: RoleInfo; rooms: CatalogRoom[]; languages: Language[] }
const GAMES: Record<"sviluppatore" | "elettricista" | "contabile" | "assistenza" | "sistemista", Game> = {
  sviluppatore: { role: { id: "sviluppatore", title: "Sviluppatore", usesLanguages: true }, rooms: mockCatalog, languages: LANGUAGES },
  elettricista: { role: { id: "elettricista", title: "Elettricista", usesLanguages: false }, rooms: elettricistaCatalog, languages: [] },
  contabile: { role: { id: "contabile", title: "Contabile", usesLanguages: false }, rooms: contabileCatalog, languages: [] },
  assistenza: { role: { id: "assistenza", title: "Assistenza clienti", usesLanguages: false }, rooms: assistenzaCatalog, languages: [] },
  sistemista: { role: { id: "sistemista", title: "Sistemista di rete", usesLanguages: false }, rooms: sistemistaCatalog, languages: [] },
};
let game: Game = GAMES.sviluppatore;
const rooms = () => game.rooms;
function selectGame(token: string) {
  game = Object.values(GAMES).find((g) => token.startsWith(`demo-${g.role.id}`)) ?? GAMES.sviluppatore;
}

/** Con "-pubblica" in fondo al token è la demo del sito, con il report finale: /play/demo-elettricista-pubblica?mock */
const publicDemo = (token: string) => token.endsWith("-pubblica");

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const CONSENT_VERSION = "2026-12-17";

/** budget totale di pausa per partita */
const PAUSE_BUDGET_MS = 300_000;

interface RoomState {
  status: RoomStatus;
  startedAt: number;
  /** pausa totale (ms) già trascorsa quando la stanza è stata aperta */
  pauseAtStart: number;
  puzzles?: Puzzle[];
  finishedAt?: number;
  /** enigma → momento della soluzione */
  solvedAt: Record<string, number>;
}

const state = {
  consented: false,
  language: null as LanguageId | null,
  startedAt: 0,
  finishedAt: 0,
  sessionId: "mock-session",
  rooms: new Map<string, RoomState>(
    [mockCatalog, elettricistaCatalog, contabileCatalog, assistenzaCatalog, sistemistaCatalog].flatMap((cat) =>
      cat.map((r, i): [string, RoomState] => [r.id, { status: i === 0 ? "available" : "locked", startedAt: 0, pauseAtStart: 0, solvedAt: {} }])),
  ),
  receivedIds: new Set<string>(),
  requests: [] as CandidateRequest[],
  /** pause chiuse (ms) e inizio della pausa in corso (0 = nessuna) */
  pausedMs: 0,
  pausedAt: 0,
};

/** ms di pausa usati finora; la pausa in corso conta solo fino a esaurimento del budget */
const pauseUsedMs = () =>
  Math.min(PAUSE_BUDGET_MS, state.pausedMs + (state.pausedAt ? Date.now() - state.pausedAt : 0));
const pauseLeftSec = () => Math.max(0, Math.ceil((PAUSE_BUDGET_MS - pauseUsedMs()) / 1000));

function endPause() {
  if (!state.pausedAt) return;
  state.pausedMs = pauseUsedMs();
  state.pausedAt = 0;
}

const catalogRoom = (id: string): CatalogRoom => {
  const r = rooms().find((x) => x.id === id);
  if (!r) throw new ApiError(404, "not_found", "Stanza inesistente.");
  return r;
};
const remainingSec = (c: CatalogRoom, s: RoomState) =>
  s.startedAt
    ? Math.max(0, c.timeLimitSec - Math.floor((Date.now() - s.startedAt - (pauseUsedMs() - s.pauseAtStart)) / 1000))
    : c.timeLimitSec;

function unlockNext(id: string) {
  const i = rooms().findIndex((r) => r.id === id);
  const next = rooms()[i + 1];
  const s = next && state.rooms.get(next.id);
  if (s && s.status === "locked") s.status = "available";
  return next?.id ?? null;
}

// Chiude le stanze il cui tempo è scaduto e sblocca la successiva.
function refresh() {
  // budget di pausa esaurito: il server riprende da solo
  if (state.pausedAt && pauseUsedMs() >= PAUSE_BUDGET_MS) endPause();
  for (const c of [...mockCatalog, ...elettricistaCatalog, ...contabileCatalog, ...assistenzaCatalog, ...sistemistaCatalog]) {
    const s = state.rooms.get(c.id)!;
    if (s.status === "playing" && remainingSec(c, s) === 0) {
      s.status = "timeout";
      s.finishedAt = Date.now();
      unlockNext(c.id);
    }
  }
}

function guard(needStart = true) {
  if (!state.consented) throw new ApiError(403, "consent_required", "Serve il consenso.");
  if (needStart && !state.startedAt) throw new ApiError(409, "conflict", "Partita non avviata.");
  if (needStart && state.finishedAt) throw new ApiError(410, "session_closed", "Sessione chiusa.");
  refresh();
}

// Stanza giocabile (available o playing); altrimenti locked → 409, chiusa → 410.
function playable(roomId: string) {
  const c = catalogRoom(roomId);
  const s = state.rooms.get(roomId)!;
  if (s.status === "locked") throw new ApiError(409, "room_locked", "Stanza ancora bloccata.");
  if (s.status === "solved" || s.status === "timeout") throw new ApiError(410, "room_closed", "Stanza chiusa.");
  return { c, s };
}

const hasCode = (p: CatalogPuzzle) => "code" in p.data && Array.isArray(p.data.code);

const isLogic = (p: CatalogPuzzle) => p.skill === "logica";

const isNetwork = (p: Pick<Puzzle, "type">) => p.type === "network";
/** la parete di montaggio riceve solo impianti e un impianto va solo lì */
const wallsOf = (c: CatalogRoom) => c.props.filter((p) => p.type === "install-wall").length;

const isPractical = (p: CatalogPuzzle) => "view" in p.data && !!p.data.view;

// Estrae pick enigmi a caso. Sviluppatore: almeno metà con codice e uno di logica. Altri ruoli: almeno una prova pratica (con view) e una teorica.
// Gli enigmi con codice si rendono nel linguaggio scelto.
// Si rimescola finché le regole sono rispettate (i pool sono grandi: pochi tentativi).
export function pickPuzzles(c: CatalogRoom, language: LanguageId = "python"): Puzzle[] {
  const pool = c.pool.filter((p) => !isNetwork(p)), walls = wallsOf(c);
  let picked: CatalogPuzzle[] = [];
  for (let attempt = 0; attempt < 1000; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    picked = pool.slice(0, c.pick - walls);
    const ok = picked.length === 0 || (c.role
      ? picked.some(isPractical) && picked.some((p) => !isPractical(p))
      : picked.filter(hasCode).length >= Math.ceil(c.pick / 2) && picked.some(isLogic));
    if (ok) break;
  }
  const networks = c.pool.filter(isNetwork).sort(() => Math.random() - 0.5).slice(0, walls);
  return [...networks, ...picked].map(({ variants, ...p }) => {
    const puzzle = structuredClone(p) as Puzzle;
    if (variants && language in variants) puzzle.data = structuredClone(variants[language].data) as never;
    return puzzle;
  });
}

function puzzleOf(s: RoomState, id: string) {
  const p = s.puzzles?.find((x) => x.id === id);
  if (!p) throw new ApiError(404, "not_found", "Enigma inesistente.");
  return p;
}

const summaries = (): RoomSummary[] =>
  rooms().map((c) => ({
    id: c.id, level: c.level, title: c.title, layout: c.layout, timeLimitSec: c.timeLimitSec,
    puzzleCount: c.pick, status: state.rooms.get(c.id)!.status,
  }));

const currentRoomId = () => {
  const open = rooms().find((c) => ["playing", "available"].includes(state.rooms.get(c.id)!.status));
  return (open ?? rooms()[rooms().length - 1]).id;
};
const solvedTotal = () => [...state.rooms.values()].reduce((n, s) => n + (s.puzzles?.filter((p) => p.solved).length ?? 0), 0);

// answer = null: scorciatoia di sviluppo (devSolve), si usa la soluzione del catalogo.
function submit(roomId: string, puzzleId: string, answer: Answer | null): AnswerResult {
  guard();
  const { c, s } = playable(roomId);
  if (state.pausedAt) throw new ApiError(409, "conflict", "Partita in pausa");
  if (!s.puzzles) throw new ApiError(409, "conflict", "Stanza non ancora aperta.");
  if (answer && "code" in answer) validateCode(answer.code);
  const p = puzzleOf(s, puzzleId);
  if (answer && "links" in answer && p.type === "network") {
    validateMounted(p.data, answer.mounted);
    validateLinks(builtData(p.data, answer.mounted), answer.links);
  }
  if (p.solved) throw new ApiError(409, "conflict", "Enigma già risolto.");
  p.attempts += 1;
  const secret = mockSecrets[puzzleId];
  const correct = secret.check(answer ?? secret.solutionFor(state.language ?? undefined), state.language ?? undefined);
  if (correct) {
    p.solved = true;
    s.solvedAt[p.id] = Date.now();
  }
  const solved = s.puzzles.filter((x) => x.solved).length;
  const roomSolved = solved === s.puzzles.length;
  let nextRoomId: string | null = null;
  if (roomSolved) {
    s.status = "solved";
    s.finishedAt = Date.now();
    nextRoomId = unlockNext(c.id);
  }
  return { correct, attempts: p.attempts, puzzleSolved: p.solved, solvedCount: solved, totalPuzzles: s.puzzles.length, roomSolved, nextRoomId };
}

const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : null);
const secs = (from: number, to: number) => Math.round((to - from) / 1000);

/** Conti simili a quelli del server (server/src/scoring/score.ts), senza la regola delle domande a scelta. */
function report(): PlayReport {
  const bySkill = new Map<string, { skill: string; score: number; max: number }>();
  const puzzles: PlayReport["puzzles"] = [];
  const list = rooms().map((c) => {
    const s = state.rooms.get(c.id)!;
    let score = 0;
    for (const p of s.puzzles ?? []) {
      const points = p.solved ? Math.round(100 * Math.max(0.3, 1 - 0.1 * (p.attempts - 1) - 0.2 * p.hintsUsed)) : 0;
      const { skill } = c.pool.find((x) => x.id === p.id)!;
      const k = bySkill.get(skill) ?? { skill, score: 0, max: 0 };
      bySkill.set(skill, { skill, score: k.score + points, max: k.max + 100 });
      puzzles.push({ puzzleId: p.id, roomId: c.id, solvedAt: iso(s.solvedAt[p.id]), points, maxPoints: 100 });
      score += points;
    }
    return {
      id: c.id, level: c.level, title: c.title, status: s.status, startedAt: iso(s.startedAt), finishedAt: iso(s.finishedAt),
      durationSec: s.startedAt ? secs(s.startedAt, s.finishedAt ?? state.finishedAt) : null,
      solvedCount: s.puzzles?.filter((p) => p.solved).length ?? 0, totalPuzzles: c.pick, score, maxScore: (s.puzzles?.length ?? 0) * 100,
    };
  });
  return {
    role: game.role.id, timeLimitSec: rooms().reduce((n, c) => n + c.timeLimitSec, 0), durationSec: secs(state.startedAt, state.finishedAt),
    rooms: list, puzzles,
    score: { total: list.reduce((n, r) => n + r.score, 0), max: list.reduce((n, r) => n + r.totalPuzzles * 100, 0), bySkill: [...bySkill.values()] },
  };
}

export const mockApi: GameApi = {
  async getPlay(t) {
    selectGame(t);
    await wait();
    if (state.consented) refresh();
    return {
      candidateName: publicDemo(t) ? "Candidato demo" : "Giulia Rossi",
      companyName: publicDemo(t) ? "SkillEscape" : "Acme Srl (prova)",
      status: state.finishedAt ? "finished" : state.startedAt ? "playing" : state.consented ? "consented" : "invited",
      role: game.role,
      rooms: summaries(),
      languages: game.languages,
      consent: {
        version: CONSENT_VERSION,
        text:
          "Durante il gioco misuriamo tempi, tentativi, aiuti usati, oggetti toccati, percorso nella stanza, uscite dalla finestra e uso dell'incolla (solo il numero di caratteri). " +
          "Non usiamo webcam, microfono, movimenti del mouse o tasti premuti e non deduciamo emozioni o personalità. " +
          "L'azienda vede punteggi, metriche e la cronologia della partita. I dati sono cancellati dopo 180 giorni; puoi chiederne la cancellazione prima. " +
          "Il risultato aiuta una persona a decidere: non esclude nessuno in automatico.",
      },
      session:
        state.startedAt && !state.finishedAt && (state.language || !game.role.usesLanguages)
          ? { sessionId: state.sessionId, currentRoomId: currentRoomId(), ...(state.language && { language: state.language }) }
          : undefined,
    };
  },
  async consent(t, version) {
    selectGame(t);
    await wait();
    if (version !== CONSENT_VERSION) throw new ApiError(400, "validation_error", "Versione del consenso errata.");
    if (state.startedAt) throw new ApiError(409, "conflict", "Partita già iniziata.");
    state.consented = true;
  },
  async start(t, language) {
    selectGame(t);
    await wait();
    guard(false);
    if (game.role.usesLanguages && !LANGUAGES.some((l) => l.id === language)) throw new ApiError(400, "validation_error", "Linguaggio non valido.");
    if (state.finishedAt) throw new ApiError(410, "session_closed", "Sessione chiusa.");
    if (!state.startedAt) {
      state.startedAt = Date.now();
      state.language = game.role.usesLanguages ? (language ?? null) : null;
    }
    return { sessionId: state.sessionId, startedAt: new Date(state.startedAt).toISOString(), currentRoomId: currentRoomId() };
  },
  async getRoom(t, roomId) {
    selectGame(t);
    await wait();
    guard();
    const { c, s } = playable(roomId);
    if (!s.puzzles) {
      s.puzzles = pickPuzzles(c, state.language ?? "python");
      s.startedAt = Date.now();
      s.pauseAtStart = pauseUsedMs();
      s.status = "playing";
    }
    const next = { wall: s.puzzles.filter(isNetwork).values(), other: s.puzzles.filter((p) => !isNetwork(p)).values() };
    const props = c.props.map(({ slot, ...p }) => (slot ? { ...p, puzzleId: next[p.type === "install-wall" ? "wall" : "other"].next().value?.id } : p));
    const room: Room = {
      id: c.id, title: c.title, level: c.level, timeLimitSec: c.timeLimitSec, remainingSec: remainingSec(c, s),
      paused: state.pausedAt > 0, pauseLeftSec: pauseLeftSec(),
      role: c.role ?? "sviluppatore", skills: c.skills, scene: { layout: c.layout, props }, puzzles: structuredClone(s.puzzles),
    };
    return room;
  },
  async answer(t, roomId, puzzleId, answer) {
    selectGame(t);
    await wait(300);
    return submit(roomId, puzzleId, answer);
  },
  async devSolve(t, roomId, puzzleId) {
    selectGame(t);
    await wait(50);
    return submit(roomId, puzzleId, null);
  },
  async hint(t, roomId, puzzleId) {
    selectGame(t);
    await wait();
    guard();
    const { s } = playable(roomId);
    if (state.pausedAt) throw new ApiError(409, "conflict", "Partita in pausa");
    const p = puzzleOf(s, puzzleId);
    const hints = mockSecrets[puzzleId].hints;
    if (p.solved || p.hintsUsed >= hints.length) throw new ApiError(409, "conflict", "Aiuti finiti.");
    p.hintsUsed += 1;
    return { hint: hints[p.hintsUsed - 1], hintNumber: p.hintsUsed, hintsLeft: hints.length - p.hintsUsed };
  },
  async pause(t, roomId) {
    selectGame(t);
    await wait();
    guard();
    const { c, s } = playable(roomId);
    if (!s.puzzles) throw new ApiError(409, "conflict", "Stanza non ancora aperta.");
    if (state.pausedAt) throw new ApiError(409, "conflict", "Partita già in pausa.");
    if (pauseLeftSec() === 0) throw new ApiError(409, "conflict", "Pausa esaurita.");
    state.pausedAt = Date.now();
    return { remainingSec: remainingSec(c, s), pauseLeftSec: pauseLeftSec() };
  },
  async resume(t, roomId) {
    selectGame(t);
    await wait();
    guard();
    const { c, s } = playable(roomId);
    if (!state.pausedAt) throw new ApiError(409, "conflict", "Partita non in pausa.");
    endPause();
    return { remainingSec: remainingSec(c, s), pauseLeftSec: pauseLeftSec() };
  },
  async sendEvents(t, sessionId, events) {
    selectGame(t);
    await wait(50);
    if (!state.consented) throw new ApiError(403, "consent_required", "Serve il consenso.");
    if (sessionId !== state.sessionId) throw new ApiError(400, "validation_error", "sessionId diverso.");
    if (events.length > 100) throw new ApiError(413, "too_many_events", "Più di 100 eventi.");
    let accepted = 0, duplicates = 0;
    for (const e of events) {
      if (state.receivedIds.has(e.id)) duplicates++;
      else { state.receivedIds.add(e.id); accepted++; }
    }
    if (import.meta.env.DEV) console.debug("[mock] eventi", events);
    return { accepted, duplicates, discarded: 0 };
  },
  async finish(t) {
    selectGame(t);
    await wait();
    guard(false);
    if (!state.startedAt) throw new ApiError(409, "conflict", "Partita non avviata.");
    refresh();
    endPause();
    if (!state.finishedAt) state.finishedAt = Date.now();
    const durationSec = Math.round((state.finishedAt - state.startedAt) / 1000);
    const n = solvedTotal();
    const total = rooms().reduce((n, c) => n + c.pick, 0);
    const roomsSolved = [...state.rooms.values()].filter((s) => s.status === "solved").length;
    return {
      roomsSolved, roomsTotal: rooms().length, solvedCount: n, totalPuzzles: total, durationSec,
      message: `Grazie Giulia! Hai risolto ${n} enigmi su ${total} in ${roomsSolved} stanze su ${rooms().length}. L'azienda riceve il risultato e decide una persona. Per spiegazioni scrivi a chi ti ha mandato l'invito.`,
    };
  },
  async feedback(t) {
    selectGame(t);
    await wait();
    if (!state.finishedAt) throw new ApiError(409, "conflict", "Partita non finita.");
  },
  async report(t) {
    selectGame(t);
    await wait();
    if (!publicDemo(t) || !state.finishedAt) throw new ApiError(404, "not_found", "Report non disponibile");
    return report();
  },
  async requests(t) {
    selectGame(t);
    await wait();
    guard(false);
    return { requests: structuredClone(state.requests) };
  },
  async request(t, kind) {
    selectGame(t);
    await wait();
    guard(false);
    if (kind === "review" && !state.finishedAt) throw new ApiError(409, "conflict", "La revisione si chiede a prova conclusa.");
    let request = state.requests.find((r) => r.kind === kind && r.status === "open");
    if (!request) state.requests.push(request = { kind, status: "open", createdAt: new Date().toISOString(), closedAt: null });
    return { request: structuredClone(request) };
  },
};
