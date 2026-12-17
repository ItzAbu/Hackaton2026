// Server finto in memoria, stesso comportamento del contratto. Solo sviluppo.
import { ApiError, type Room } from "../../types/api";
import type { GameApi } from "../gameApi";
import { mockRoom, mockSecrets } from "./mockRoom";

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const CONSENT_VERSION = "2026-12-17";

const state = {
  consented: false,
  startedAt: 0,
  finishedAt: 0,
  sessionId: "mock-session",
  room: structuredClone(mockRoom) as Omit<Room, "remainingSec">,
  receivedIds: new Set<string>(),
};

const remainingSec = () =>
  state.startedAt ? Math.max(0, mockRoom.timeLimitSec - Math.floor((Date.now() - state.startedAt) / 1000)) : mockRoom.timeLimitSec;
const closed = () => state.finishedAt > 0 || (state.startedAt > 0 && remainingSec() === 0);
const solvedCount = () => state.room.puzzles.filter((p) => p.solved).length;

function guard(needStart = true) {
  if (!state.consented) throw new ApiError(403, "consent_required", "Serve il consenso.");
  if (needStart && !state.startedAt) throw new ApiError(409, "conflict", "Partita non avviata.");
  if (needStart && closed()) throw new ApiError(410, "session_closed", "Sessione chiusa.");
}
function puzzle(id: string) {
  const p = state.room.puzzles.find((x) => x.id === id);
  if (!p) throw new ApiError(404, "not_found", "Enigma inesistente.");
  return p;
}

export const mockApi: GameApi = {
  async getPlay() {
    await wait();
    return {
      candidateName: "Giulia Rossi",
      companyName: "Acme Srl (prova)",
      status: state.finishedAt ? "finished" : state.startedAt ? "playing" : state.consented ? "consented" : "invited",
      room: { id: mockRoom.id, title: mockRoom.title, timeLimitSec: mockRoom.timeLimitSec, puzzleCount: mockRoom.puzzles.length },
      consent: {
        version: CONSENT_VERSION,
        text:
          "Durante il gioco misuriamo tempi, tentativi, aiuti usati, oggetti toccati, percorso nella stanza, uscite dalla finestra e uso dell'incolla (solo il numero di caratteri). " +
          "Non usiamo webcam, microfono, movimenti del mouse o tasti premuti e non deduciamo emozioni o personalità. " +
          "L'azienda vede punteggi e metriche, non i dati grezzi. I dati sono cancellati dopo 180 giorni; puoi chiederne la cancellazione prima. " +
          "Il risultato aiuta una persona a decidere: non esclude nessuno in automatico.",
      },
      session: state.startedAt && !closed() ? { sessionId: state.sessionId, remainingSec: remainingSec() } : undefined,
    };
  },
  async consent(_t, version) {
    await wait();
    if (version !== CONSENT_VERSION) throw new ApiError(400, "validation_error", "Versione del consenso errata.");
    if (state.startedAt) throw new ApiError(409, "conflict", "Partita già iniziata.");
    state.consented = true;
  },
  async start() {
    await wait();
    guard(false);
    if (closed()) throw new ApiError(410, "session_closed", "Sessione chiusa.");
    if (!state.startedAt) state.startedAt = Date.now();
    return { sessionId: state.sessionId, startedAt: new Date(state.startedAt).toISOString(), timeLimitSec: mockRoom.timeLimitSec, remainingSec: remainingSec() };
  },
  async getRoom(_t, roomId) {
    await wait();
    guard();
    if (roomId !== mockRoom.id) throw new ApiError(404, "not_found", "Stanza inesistente.");
    return { ...structuredClone(state.room), remainingSec: remainingSec() };
  },
  async answer(_t, _r, puzzleId, answer) {
    await wait(300);
    guard();
    const p = puzzle(puzzleId);
    if (p.solved) throw new ApiError(409, "conflict", "Enigma già risolto.");
    p.attempts += 1;
    const correct = mockSecrets[puzzleId].check(answer);
    if (correct) p.solved = true;
    const total = state.room.puzzles.length;
    return { correct, attempts: p.attempts, puzzleSolved: p.solved, solvedCount: solvedCount(), totalPuzzles: total, roomSolved: solvedCount() === total };
  },
  async hint(_t, _r, puzzleId) {
    await wait();
    guard();
    const p = puzzle(puzzleId);
    const hints = mockSecrets[puzzleId].hints;
    if (p.solved || p.hintsUsed >= hints.length) throw new ApiError(409, "conflict", "Aiuti finiti.");
    p.hintsUsed += 1;
    return { hint: hints[p.hintsUsed - 1], hintNumber: p.hintsUsed, hintsLeft: hints.length - p.hintsUsed };
  },
  async sendEvents(_t, sessionId, events) {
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
  async finish() {
    await wait();
    guard(false);
    if (!state.startedAt) throw new ApiError(409, "conflict", "Partita non avviata.");
    if (!state.finishedAt) state.finishedAt = Math.min(Date.now(), state.startedAt + mockRoom.timeLimitSec * 1000);
    const durationSec = Math.round((state.finishedAt - state.startedAt) / 1000);
    const n = solvedCount();
    return { solvedCount: n, totalPuzzles: state.room.puzzles.length, durationSec, message: `Grazie Giulia! Hai risolto ${n} enigmi su ${state.room.puzzles.length}. L'azienda ti contatterà.` };
  },
};
