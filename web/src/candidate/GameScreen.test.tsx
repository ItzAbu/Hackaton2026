// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GameApi } from "../services";
import { ApiError, type GameEvent, type Puzzle, type Room, type RoomStatus, type RoomSummary } from "../types/api";
import type { NetworkTarget, RoomSceneProps } from "../game/contracts";
import { GameScreen } from "./GameScreen";
import { releaseEsc, requestFullscreenNow } from "./fullscreen";

const engine = vi.hoisted(() => ({ scene: null as unknown, trip: vi.fn() }));
vi.mock("../game/engine", () => ({ RoomScene: (p: unknown) => { engine.scene = p; return null; }, XrBoard: () => null, getBinds: () => ({ forward: [], left: [], back: [], right: [], turnLeft: [], turnRight: [], pause: [] }), onBindsChange: () => () => {}, actionForCode: (c: string) => (c === "Tab" || c === "KeyP" ? "pause" : null), keyLabel: (c: string) => c, lockPointer: () => {}, tripBreaker: engine.trip }));
vi.mock("../game/puzzles/vr/VrPuzzlePanel", () => ({ VrPuzzlePanel: () => null }));

vi.mock("./MusicControls", () => ({ SettingsSection: () => null }));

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
async function start(limitSec?: number, fullscreenRule = false, flat = false) {
  server = fakeServer(limitSec);
  await act(async () => root.render(
    <GameScreen api={server.api} token="t" sessionId="s" sessionStartMs={Date.now()} roomId="r1" rooms={server.rooms()} fullscreenRule={fullscreenRule} flat={flat} onRoomDone={done} onFinished={() => {}} />,
  ));
  await wait();
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = () => {};
  document.exitPointerLock = () => {}; // jsdom non ce l'ha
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

const scene = () => engine.scene as RoomSceneProps;
const lock = (on: boolean) => act(async () => scene().onLockChange!(on));
/** true se il gioco si è preso il tasto (preventDefault) */
async function press(code: string) {
  const e = new KeyboardEvent("keydown", { code, key: code, bubbles: true, cancelable: true });
  await act(async () => { (document.activeElement ?? document.body).dispatchEvent(e); });
  await wait();
  return e.defaultPrevented;
}
const pauseMenu = () => box.querySelector('[role=dialog][aria-label="Pausa"]');

it("con l'avviso dello schermo intero Tab muove il fuoco, non apre la pausa", async () => {
  const page = document as unknown as Record<string, unknown>, html = document.documentElement as unknown as Record<string, unknown>;
  Object.assign(page, { fullscreenEnabled: true, fullscreenElement: html });
  html.requestFullscreen = () => Promise.resolve();
  try {
    await start(600, true);
    await lock(true);
    page.fullscreenElement = null;
    await act(async () => { document.dispatchEvent(new Event("fullscreenchange")); });
    expect(text()).toContain("Sei uscito dallo schermo intero");
    expect(await press("Tab")).toBe(false);
    expect(pauseMenu()).toBeNull();
    // e il fuoco non può finire sotto l'avviso
    expect(box.querySelector(".gm-layer")!.hasAttribute("inert")).toBe(true);
  } finally { delete page.fullscreenEnabled; delete page.fullscreenElement; delete html.requestFullscreen; }
});

/** Schermo intero finto già attivo; con lock il browser sa bloccare Esc. */
async function inFullscreen(lock: boolean, run: (page: Record<string, unknown>) => Promise<void>) {
  const page = document as unknown as Record<string, unknown>, html = document.documentElement as unknown as Record<string, unknown>;
  const nav = navigator as unknown as Record<string, unknown>;
  Object.assign(page, { fullscreenEnabled: true, fullscreenElement: html });
  html.requestFullscreen = () => Promise.resolve();
  const locked = vi.fn(async () => {});
  if (lock) nav.keyboard = { lock: locked, unlock: () => {} };
  try {
    await act(async () => { await requestFullscreenNow(); });
    if (lock) expect(locked).toHaveBeenCalledWith(["Escape"]);
    await run(page);
  } finally { releaseEsc(); delete nav.keyboard; delete page.fullscreenEnabled; delete page.fullscreenElement; delete html.requestFullscreen; }
}

it("Esc bloccato dal browser: chiude solo l'enigma aperto, poi apre e chiude la pausa, e la prova continua", () => inFullscreen(true, async (page) => {
  await start(600, true);
  await lock(true);
  await openPuzzle("p1");
  await press("Escape");
  expect(box.querySelector("[role=dialog]")).toBeNull();
  await press("Escape"); expect(pauseMenu()).toBeTruthy();
  await click(button("Comandi")); expect(text()).toContain("Esc: pausa. Per uscire dallo schermo intero tienilo premuto.");
  await press("Escape"); expect(pauseMenu()).toBeNull();
  expect(text()).not.toContain("Sei uscito dallo schermo intero");
  expect(done).not.toHaveBeenCalled();
  // fuori dallo schermo intero (Esc tenuto premuto) il blocco non vale più: c'è il conto
  page.fullscreenElement = null;
  await act(async () => { document.dispatchEvent(new Event("fullscreenchange")); });
  await press("Escape"); expect(pauseMenu()).toBeNull();
  expect(text()).toContain("Sei uscito dallo schermo intero");
}));

it("senza il blocco di Esc tutto resta com'era: a schermo intero il gioco non lo usa", () => inFullscreen(false, async () => {
  await start(600, true);
  await press("Escape"); expect(pauseMenu()).toBeNull();
  await press("KeyP"); await press("Escape"); expect(pauseMenu()).toBeTruthy();
  await click(button("Comandi")); expect(text()).toContain("Esc: esce dallo schermo intero.");
}));

it("senza 3D: la scena non si monta, due enigmi dall'elenco, la porta dal pulsante", async () => {
  engine.scene = null;
  await start(600, false, true);
  expect(engine.scene).toBeNull();
  expect(document.activeElement!.textContent).toBe("Enigmi della stanza");
  expect(text()).not.toContain("Clicca sulla scena");
  button("Pausa").focus();
  await click(button("Pausa")); expect(pauseMenu()).toBeTruthy(); expect(button("Tasti")).toBeUndefined();
  await click(button("Continua")); expect(document.activeElement).toBe(button("Pausa"));
  for (const id of ["p1", "p2"]) {
    await click(button(`Enigma ${id}`)); await pick("si"); await click(button("Invia")); await click(button("Chiudi e continua"));
    expect(document.activeElement).toBe(button(`Enigma ${id}`));
  }
  await click(button("Apri la porta"));
  await wait(2000);
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: "solved", solved: 2, nextRoomId: "r2" }));
  expect(engine.scene).toBeNull();
  // all'azienda non arriva niente che nomini la scelta
  expect(JSON.stringify(server.s.events.map((e) => [e.type, e.data]))).not.toMatch(/flat|3d/i);
});

it("dall'elenco si apre il pannello, chiuso il pannello il fuoco torna alla voce, e la porta si apre senza mouse", async () => {
  await start();
  // senza mouse agganciato Tab non è la pausa: serve ad arrivare all'elenco
  expect(await press("Tab")).toBe(false);
  await click(button("Enigma p1"));
  expect(box.querySelector('[role=dialog][aria-label="Enigma p1"]')).toBeTruthy();
  await pick("si"); await click(button("Invia")); await click(button("Chiudi e continua"));
  expect(document.activeElement).toBe(button("Enigma p1"));
  await click(button("Enigma p2")); await pick("si"); await click(button("Invia")); await click(button("Chiudi e continua"));
  await click(button("Apri la porta")); await click(button("Vai avanti"));
  await wait(2000);
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ reason: "solved", solved: 2 }));
});

it("la pausa si chiude con il tasto che l'ha aperta; aperta con P, Tab muove il fuoco nel menu", async () => {
  await start();
  await lock(true);
  await press("Tab"); expect(pauseMenu()).toBeTruthy();
  await lock(false);
  await press("Tab"); expect(pauseMenu()).toBeNull();
  await press("KeyP"); expect(pauseMenu()).toBeTruthy();
  expect(await press("Tab")).toBe(false); expect(pauseMenu()).toBeTruthy();
  await press("KeyP"); expect(pauseMenu()).toBeNull();
});

it("i cavi posati sulla parete e nel pannello sono gli stessi", async () => {
  const node = (id: string, label: string, x: number) => ({ id, type: "quadro", label, x, y: 1.75, w: 0.4, h: 0.4, terminals: ["L", "N"].map((t, i) => ({ id: t, label: t, x: i * 0.2, y: -0.1 })) });
  server = fakeServer();
  Object.assign(server.s.puzzles[0], { type: "network", data: { system: "electric", nodes: [node("q", "Quadro", -1), node("l", "Lampada", 1)], materials: [{ id: "blu", label: "Filo blu", color: "#00f", size: 0.02 }] } });
  const sent = vi.spyOn(server.api, "answer");
  await act(async () => root.render(
    <GameScreen api={server.api} token="t" sessionId="s" sessionStartMs={Date.now()} roomId="r1" rooms={server.rooms()} fullscreenRule={false} onRoomDone={done} onFinished={() => {}} />,
  ));
  await wait();
  const aimAt = (t: object) => ({ puzzleId: "p1", ...t }) as NetworkTarget;
  const tap = (t: object) => act(async () => scene().network!.onTarget(aimAt(t)));
  const laid = () => scene().network!.links.p1;

  // leva del quadro senza cavi: scatta giù e non si invia niente
  await tap({ breaker: true });
  expect(text()).toContain("Collega prima almeno un cavo"); expect(engine.trip).toHaveBeenCalledTimes(1); expect(sent).not.toHaveBeenCalled();

  await tap({ terminal: "q.L" }); expect(text()).toContain("Prendi prima un cavo da una bobina");
  await tap({ material: "blu" }); await tap({ terminal: "q.L" });
  expect(text()).toContain("In mano: Filo blu, fissato a Quadro L");
  await tap({ terminal: "q.L" }); expect(scene().network!.held).toEqual({ puzzleId: "p1", material: "blu", from: null });
  await tap({ terminal: "q.L" }); await tap({ terminal: "l.L" });
  expect(laid()).toEqual([{ from: "q.L", to: "l.L", material: "blu" }]);
  await act(async () => scene().network!.onAim!(aimAt({ terminal: "q.N" })));
  expect(text()).toContain("Quadro, morsetto N");

  // nel pannello c'è lo stesso cavo; quello posato lì torna sulla parete e il materiale resta in mano
  await openPuzzle("p1");
  expect(box.querySelector(".nb-list")!.textContent).toContain("Quadro L con Lampada L, Filo blu");
  const board = (name: string) => [...box.querySelectorAll<HTMLElement>(".nb button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
  await click(board("Quadro N")); expect(text()).toContain("Prendi prima un cavo");
  await click(board("Filo blu")); await click(board("Quadro N")); await click(board("Lampada N"));
  expect(laid()).toHaveLength(2);
  await click(button("Prova l'impianto"));
  expect(sent.mock.calls[0][3]).toEqual({ links: laid() });
  await click(button("Togli"));
  expect(laid()).toEqual([{ from: "q.N", to: "l.N", material: "blu" }]);
  await click(button("Chiudi"));
  expect(scene().network!.held?.material).toBe("blu");
  await tap({ link: 0 }); expect(laid()).toEqual([]);
  await tap({ material: "blu" }); expect(scene().network!.held).toBeNull();
  // la leva invia gli stessi cavi del pannello: sbagliata scatta giù, giusta resta su
  engine.trip.mockClear(); sent.mockClear();
  await tap({ material: "blu" }); await tap({ terminal: "q.N" }); await tap({ terminal: "l.N" });
  await tap({ breaker: true }); await wait();
  expect(sent.mock.calls[0][3]).toEqual({ links: laid() });
  expect(text()).toContain("Non è corretto"); expect(engine.trip).toHaveBeenCalledWith("p1");
  sent.mockRejectedValueOnce(offline()); await tap({ breaker: true }); await wait();
  expect(engine.trip).toHaveBeenCalledTimes(2);
  sent.mockResolvedValueOnce({ correct: true, attempts: 3, puzzleSolved: false, solvedCount: 0, totalPuzzles: 2, roomSolved: false, nextRoomId: null });
  await tap({ breaker: true }); await wait();
  expect(text()).toContain("L'impianto funziona!"); expect(engine.trip).toHaveBeenCalledTimes(2);
  // un apparato apre il pannello
  await tap({ node: "q" }); expect(box.querySelector("[role=dialog]")).not.toBeNull();
});

it("pezzi da montare: una cosa sola in mano, conferma prima di togliere i cavi, stessa bozza nel pannello", async () => {
  const piece = (type: string, label: string) => ({ type, label, w: 0.4, h: 0.4, terminals: ["L", "N"].map((t, i) => ({ id: t, label: t, x: i * 0.2, y: -0.1 })) });
  server = fakeServer();
  Object.assign(server.s.puzzles[0], { type: "network", data: {
    system: "electric", nodes: [], materials: [{ id: "blu", label: "Filo blu", color: "#00f", size: 0.02 }], stock: [piece("quadro", "Quadro"), piece("lampada", "Lampada"), piece("presa", "Presa")],
    mounts: [{ id: "p", label: "Sulla parete", x: -1, y: 1.75 }, { id: "s", label: "Sul soffitto", x: 1, y: 1.75, place: { surface: "ceiling", x: 0, y: 0 } }],
  } });
  const sent = vi.spyOn(server.api, "answer");
  await act(async () => root.render(
    <GameScreen api={server.api} token="t" sessionId="s" sessionStartMs={Date.now()} roomId="r1" rooms={server.rooms()} fullscreenRule={false} onRoomDone={done} onFinished={() => {}} />,
  ));
  await wait();
  const net = () => scene().network!, aimAt = (t: object) => ({ puzzleId: "p1", ...t }) as NetworkTarget;
  const tap = (t: object) => act(async () => { net().onTarget(aimAt(t)); });
  const aim = (t: object) => act(async () => { net().onAim!(aimAt(t)); });

  await tap({ mount: "p" }); expect(text()).toContain("Prendi prima un pezzo dal banco");
  await tap({ material: "blu" }); await tap({ stock: "quadro" });
  expect([net().held, net().piece]).toEqual([null, { puzzleId: "p1", type: "quadro" }]);
  await tap({ material: "blu" }); expect(net().piece).toBeNull(); expect(net().held?.material).toBe("blu");
  await tap({ stock: "quadro" }); expect(text()).toContain("In mano: Quadro");
  await aim({ mount: "p" }); expect(text()).toContain("Fissa qui: Sulla parete");
  await tap({ mount: "p" }); expect(net().mounted.p1).toEqual({ p: "quadro" }); expect(net().piece).toBeNull();
  // pezzo sbagliato: il punto è occupato finché non lo si smonta a mani vuote
  await tap({ stock: "presa" }); await tap({ mount: "s" });
  await tap({ stock: "lampada" }); await tap({ mount: "s" }); expect(net().mounted.p1.s).toBe("presa");
  await tap({ stock: "lampada" }); await tap({ mount: "s" }); expect(net().mounted.p1).toEqual({ p: "quadro" });
  await tap({ stock: "lampada" }); await tap({ mount: "s" });
  await tap({ material: "blu" }); await tap({ terminal: "p.L" }); await tap({ terminal: "s.L" });
  expect(net().links.p1).toEqual([{ from: "p.L", to: "s.L", material: "blu" }]);
  await tap({ mount: "s" }); expect(net().mounted.p1.s).toBe("lampada"); // con un cavo in mano non si smonta
  await tap({ material: "blu" });
  await tap({ breaker: true }); await wait();
  expect(sent.mock.calls[0][3]).toEqual({ links: net().links.p1, mounted: { p: "quadro", s: "lampada" } });

  // con dei cavi serve un secondo clic; spostare il mirino annulla
  await tap({ mount: "s" }); expect(text()).toContain("premi ancora"); expect(net().links.p1).toHaveLength(1);
  await aim({ mount: "p" }); await tap({ mount: "s" }); expect(net().links.p1).toHaveLength(1);
  await tap({ mount: "s" }); expect(net().links.p1).toEqual([]); expect(net().mounted.p1).toEqual({ p: "quadro" });

  // pannello: gli stessi pezzi, da elenco; cambiare un pezzo con dei cavi chiede conferma
  await openPuzzle("p1");
  const list = (id: string) => box.querySelector<HTMLSelectElement>(`select[name=${id}]`)!;
  const choose = (id: string, value: string) => act(async () => { list(id).value = value; list(id).dispatchEvent(new Event("change", { bubbles: true })); });
  expect([list("p").value, list("s").value]).toEqual(["quadro", ""]);
  await click(box.querySelector<HTMLElement>(".nb-free")!); expect(document.activeElement).toBe(list("s"));
  await choose("s", "lampada");
  const board = (name: string) => [...box.querySelectorAll<HTMLElement>(".nb button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
  await click(board("Filo blu")); await click(board("Quadro N")); await click(board("Lampada N"));
  await choose("s", "presa"); expect(net().mounted.p1.s).toBe("lampada");
  await click(button("Lascia com'è")); expect(net().links.p1).toHaveLength(1);
  sent.mockClear(); await click(button("Prova l'impianto"));
  expect(sent.mock.calls[0][3]).toEqual({ links: [{ from: "p.N", to: "s.N", material: "blu" }], mounted: { p: "quadro", s: "lampada" } });
  await choose("s", ""); await click(button("Cambia e togli i cavi"));
  expect(net().links.p1).toEqual([]); expect(net().mounted.p1).toEqual({ p: "quadro" });
});
