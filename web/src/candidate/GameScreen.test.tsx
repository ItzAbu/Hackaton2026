// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GameApi } from "../services";
import { ApiError, type GameEvent, type Puzzle, type Room, type RoomStatus, type RoomSummary } from "../types/api";
import { GameScreen } from "./GameScreen";

vi.mock("../game/engine", () => ({ RoomScene: () => null, XrBoard: () => null, getBinds: () => ({ forward: [], left: [], back: [], right: [], pause: [] }), onBindsChange: () => () => {}, actionForCode: () => null, keyLabel: (c: string) => c, lockPointer: () => {} }));
vi.mock("../game/puzzles/vr/VrPuzzlePanel", () => ({ VrPuzzlePanel: () => null }));

const base = { level: 1, skill: "s", prompt: "q", hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0 };
const options = [{ id: "si", text: "Giusta" }, { id: "no", text: "Sbagliata" }];
const offline = () => new ApiError(0, "network_error", "rete");

/** Server finto con gli stessi errori di server/src/routes/play.ts. */
function fakeServer(limitSec = 600) {
  const puzzles: Puzzle[] = ["p1", "p2"].map((id) => ({ ...base, id, title: `Enigma ${id}`, type: "choice", data: { options } }));
  const start = Date.now();
  const s = {
    puzzles, status: "playing" as RoomStatus,
    /** risposte del server che si perdono dopo essere state registrate */
    lose: 0, down: false, events: [] as GameEvent[],
  };
  const left = () => Math.max(0, limitSec - Math.floor((Date.now() - start) / 1000));
  const request = <T,>(work: () => T): Promise<T> => new Promise((ok, ko) => setTimeout(() => {
    if (s.down) return ko(offline());
    if (s.status === "playing" && left() === 0) s.status = "timeout";
    try { ok(structuredClone(work())); } catch (e) { ko(e); }
  }, 10));
  const lossy = <T,>(work: () => T) => request(() => {
    const r = work();
    if (s.lose > 0) { s.lose -= 1; throw offline(); }
    return r;
  });
  const open = () => { if (s.status !== "playing") throw new ApiError(410, "room_closed", "Stanza chiusa"); };
  const rooms = (): RoomSummary[] => [
    { id: "r1", level: 1, title: "Prima", layout: "reception", timeLimitSec: limitSec, puzzleCount: 2, status: s.status },
    { id: "r2", level: 2, title: "Seconda", layout: "reception", timeLimitSec: limitSec, puzzleCount: 2, status: s.status === "playing" ? "locked" : "available" },
  ];
  const api = {
    getPlay: () => request(() => ({ rooms: rooms() })),
    getRoom: () => request((): Room => {
      open();
      return {
        id: "r1", title: "Prima", level: 1, timeLimitSec: limitSec, remainingSec: left(), paused: false, pauseLeftSec: 0, puzzles,
        scene: { layout: "reception", props: [...puzzles.map((p) => ({ id: `o-${p.id}`, type: "terminal", position: [0, 0, 0] as [number, number, number], puzzleId: p.id })), { id: "porta", type: "door", position: [0, 0, 0] }] },
      };
    }),
    answer: (_t: string, _r: string, id: string, a: { optionId: string }) => lossy(() => {
      open();
      const p = puzzles.find((x) => x.id === id)!;
      if (p.solved) throw new ApiError(409, "conflict", "Enigma già risolto");
      p.attempts += 1;
      p.solved = a.optionId === "si";
      const solvedCount = puzzles.filter((x) => x.solved).length, roomSolved = solvedCount === 2;
      if (roomSolved) s.status = "solved";
      return { correct: p.solved, attempts: p.attempts, puzzleSolved: p.solved, solvedCount, totalPuzzles: 2, roomSolved, nextRoomId: roomSolved ? "r2" : null };
    }),
    hint: (_t: string, _r: string, id: string) => lossy(() => {
      open();
      const p = puzzles.find((x) => x.id === id)!;
      if (p.hintsUsed >= 2) throw new ApiError(409, "conflict", "Aiuti finiti");
      p.hintsUsed += 1;
      return { hint: `testo ${p.hintsUsed}`, hintNumber: p.hintsUsed, hintsLeft: 2 - p.hintsUsed };
    }),
    sendEvents: async (_t: string, _s: string, events: GameEvent[]) => { s.events.push(...events); return { accepted: events.length, duplicates: 0, discarded: 0 }; },
    finish: () => request(() => ({})),
  } as unknown as GameApi;
  return { s, api, rooms };
}

let root: Root, box: HTMLElement, server: ReturnType<typeof fakeServer>;
const done = vi.fn();
const text = () => box.textContent!;
const button = (t: string) => [...box.querySelectorAll("button")].find((b) => b.textContent!.includes(t))!;
const wait = (ms = 50) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const click = async (el: HTMLElement) => { await act(async () => el.click()); await wait(); };
const hook = () => (window as unknown as { __escapeTest: { clickProp(id: string): void; enterPortal(): void } }).__escapeTest;
const openPuzzle = (id: string) => act(async () => hook().clickProp(`o-${id}`));
const pick = (id: string) => click(box.querySelector<HTMLElement>(`input[value=${id}]`)!);
const types = () => server.s.events.map((e) => e.type);
async function solve(id: string) { await openPuzzle(id); await pick("si"); await click(button("Invia")); }
async function start(limitSec?: number) {
  server = fakeServer(limitSec);
  await act(async () => root.render(
    <GameScreen api={server.api} token="t" sessionId="s" sessionStartMs={Date.now()} roomId="r1" rooms={server.rooms()} fullscreenRule={false} onRoomDone={done} onFinished={() => {}} />,
  ));
  await wait();
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = () => {};
  done.mockReset();
  sessionStorage.clear();
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); });

it("conferma persa: l'enigma diventa risolto senza ricaricare e senza secondo invio", async () => {
  await start();
  server.s.lose = 1;
  await solve("p1");
  expect(text()).toContain("Corretto!");
  expect(text()).not.toContain("Problema di rete");
  expect(button("Chiudi e continua")).toBeTruthy();
  expect(text()).toContain("Enigma p1 (risolto)");
  expect(text()).not.toContain("Porta sbloccata");
});

it("conferma persa e rete assente: al ritorno della rete, o riprovando, si vede lo stato vero", async () => {
  await start();
  server.s.lose = 1;
  await openPuzzle("p1");
  await pick("si");
  await act(async () => button("Invia").click());
  await act(async () => { await vi.advanceTimersByTimeAsync(10); server.s.down = true; });
  await wait(9000);
  expect(text()).toContain("Problema di rete");
  expect(text()).not.toContain("Enigma p1 (risolto)");
  server.s.down = false;
  await act(async () => { window.dispatchEvent(new Event("online")); });
  await wait();
  expect(text()).toContain("Corretto!");
});

it("risposta sbagliata con conferma persa: resta da risolvere, con il tentativo contato", async () => {
  await start();
  server.s.lose = 1;
  await openPuzzle("p1"); await pick("no"); await click(button("Invia"));
  expect(text()).toContain("Problema di rete");
  expect(text()).toContain("Tentativi: 1");
  expect(text()).not.toContain("(risolto)");
});

it("ultima risposta con conferma persa: porta aperta ed esito risolta", async () => {
  await start();
  await solve("p1"); await click(button("Chiudi e continua"));
  server.s.lose = 1;
  await solve("p2"); await click(button("Chiudi e continua"));
  expect(text()).toContain("Porta sbloccata");
  await act(async () => hook().enterPortal());
  await wait(2000);
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: "solved", solved: 2, nextRoomId: "r2" }));
  expect(server.s.events.filter((e) => e.type === "room_exit")).toHaveLength(1);
  // la risposta persa non ha un esito da raccontare: nessun evento inventato
  expect(types().filter((t) => t === "answer_submit")).toHaveLength(1);
});

it("tempo finito con l'ultima risposta senza conferma: decide il server, non 'Tempo scaduto'", async () => {
  await start(30);
  await solve("p1"); await click(button("Chiudi e continua"));
  server.s.lose = 1;
  await openPuzzle("p2"); await pick("si");
  await act(async () => button("Invia").click());
  await act(async () => { await vi.advanceTimersByTimeAsync(10); server.s.down = true; });
  await wait(40_000);
  expect(done).not.toHaveBeenCalled();
  expect(text()).toContain("Aspetto dal server");
  server.s.down = false;
  await wait(5000);
  expect(text()).toContain("Corretto!");
  await wait(5000);
  expect(done).not.toHaveBeenCalled();
});

it("tempo finito senza risposte in sospeso: esito scaduto anche senza rete", async () => {
  await start(30);
  server.s.down = true;
  await wait(31_000);
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: "timeout" }));
});

it("aiuto contato ma testo mai arrivato: lo dice, non lo inventa", async () => {
  await start();
  server.s.lose = 1;
  await openPuzzle("p1");
  await click(button("Chiedi aiuto"));
  expect(text()).toContain("il testo non è arrivato");
  expect(text()).toContain("Aiuti usati: 1 di 2");
  await click(button("Chiedi aiuto"));
  expect(text()).toContain("Aiuto 2: testo 2");
  expect(text()).toContain("Il testo di un aiuto già usato non è più disponibile.");
});

it("chiudere e riaprire tiene aiuto e risposta, e conta le modifiche una volta sola", async () => {
  await start();
  await openPuzzle("p1");
  await click(button("Chiedi aiuto"));
  await pick("no"); await pick("si");
  await click(button("Chiudi"));
  await openPuzzle("p2");
  expect(text()).not.toContain("testo 1");
  expect(box.querySelector("input:checked")).toBeNull();
  await click(button("Chiudi"));
  await openPuzzle("p1");
  expect(text()).toContain("Aiuto 1: testo 1");
  expect(text()).not.toContain("non è più disponibile");
  expect(box.querySelector<HTMLInputElement>("input:checked")!.value).toBe("si");
  await click(button("Invia"));
  expect(text()).toContain("Corretto!");
  await wait(20_000);
  expect(server.s.events.filter((e) => e.type === "answer_change").map((e) => e.data)).toEqual([{ changes: 2 }]);
  expect(types().filter((t) => t === "hint_request")).toHaveLength(1);
});
