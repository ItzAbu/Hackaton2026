// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RoomSceneProps } from "../game/contracts";
import { isEnglish } from "../game/text";
import type { NetworkData } from "../types/api";
import { LearnPage } from "./LearnPage";
import { LessonPage } from "./LessonPage";
import { readProgress } from "./progress";
import type { Exercise, Lesson, LessonFactory, Problem } from "./types";

const seen = vi.hoisted(() => ({ webgl: true, crash: false, scene: null as unknown, trip: vi.fn() }));
vi.mock("../candidate/webgl", () => ({ hasWebGL: () => seen.webgl }));
vi.mock("../game/engine", () => ({
  RoomScene: (p: unknown) => { if (seen.crash) throw new Error("scena rotta"); seen.scene = p; return null; },
  lockPointer: () => {}, tripBreaker: seen.trip,
}));

// Lezione finta: un punto da riempire e un cavo da posare
const data: NetworkData = {
  system: "electric",
  nodes: [{ id: "q", type: "quadro", label: "Quadro", x: 0, y: 1.6, w: 0.5, h: 0.4, terminals: [{ id: "L", label: "L", x: 0, y: -0.1 }] }],
  materials: [{ id: "nero", label: "Cavo nero", color: "#000", size: 0.02 }],
  mounts: [{ id: "p1", label: "a destra", x: 1, y: 1.6 }],
  stock: [{ type: "lampada", label: "Lampada", w: 0.3, h: 0.3, terminals: [{ id: "L", label: "L", x: 0, y: -0.1 }] }],
};
const link = { from: "q.L", to: "p1.L", material: "nero" };
const solution = { links: [link], mounted: { p1: "lampada" }, config: {} };
const problem = (id: string): Problem => ({ id, what: `Manca ${id}`, why: `Perché ${id}`, look: `Guarda ${id}` });
const exercise = (id: string, more: Partial<Exercise> = {}): Exercise => ({
  id, title: `Titolo ${id}`, brief: `Richiesta ${id}`, data, hints: [], solution,
  check: (b) => [...(b.mounted.p1 ? [] : [problem("pezzo")]), ...(b.links.length ? [] : [problem("cavo")])], ...more,
});
const make: LessonFactory = (lang) => ({
  id: "prova", title: lang === "it" ? "Lezione finta" : "Fake lesson", summary: "Riassunto", goal: "Obiettivo", minutes: 9, role: "elettricista",
  scene: { layout: "cantiere-ingresso", props: [{ id: "parete", type: "install-wall", position: [0, 0, 0] }, { id: "porta", type: "door", position: [0, 0, -3] }] },
  entry: [{ id: "d1", question: "Quanto?", options: [{ id: "a", text: "Poco" }, { id: "b", text: "Tanto" }], answer: "b", why: "Perché sì." }],
  example: { data, steps: [
    { text: "Monta la lampada", why: "Senza pezzo niente luce", build: { links: [], mounted: { p1: "lampada" }, config: {} } },
    { text: "Posa il cavo", why: "Porta la corrente", build: solution },
  ] },
  half: exercise("half", { start: { links: [], mounted: { p1: "lampada" }, config: {} }, hints: ["Vago", "Preciso"] }),
  full: exercise("full"), variants: [exercise("v0"), exercise("v1"), exercise("v2")], recap: ["Da ricordare"],
} satisfies Lesson);
vi.mock("./lessons", () => ({ LESSONS: { prova: (l: "it" | "en") => make(l), rotta: () => { throw new Error("non scritta"); } } }));

Element.prototype.scrollIntoView = () => {};
let root: Root, box: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(seen, { webgl: true, crash: false, scene: null });
  seen.trip.mockClear();
  history.replaceState(null, "", "/impara?lang=it");
  box = document.body.appendChild(document.createElement("div"));
  box.className = "co-app";
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.restoreAllMocks(); });

const START = new Date(2026, 11, 24, 23);
const show = (now = START) => act(async () => root.render(<LessonPage key={+now} id="prova" now={() => now} />));
const find = (name: string) => [...document.querySelectorAll<HTMLButtonElement>("button, a")].find((b) => (b.getAttribute("aria-label") ?? b.textContent)!.startsWith(name));
const click = (name: string) => act(async () => { expect(find(name), name).toBeDefined(); find(name)!.click(); });
/** la prima volta la stanza si scarica */
const enter = async () => { await click("Entra nella stanza 3D"); await act(async () => { await import("./LessonRoom"); }); };
const h2 = () => box.querySelector("section h2");
const says = () => document.querySelector(".ln-outcome")!.textContent;
const scene = () => seen.scene as RoomSceneProps;
/** Posa cavo e pezzo dallo schema */
const cable = async () => { await click("Cavo nero"); await click("Quadro L"); await click("Lampada L"); };
const mount = () => act(async () => {
  const s = document.querySelector<HTMLSelectElement>(".nb-mounts select")!;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(s, "lampada");
  s.dispatchEvent(new Event("change", { bubbles: true }));
});
const at = (step: number, more = {}) => localStorage.setItem("skillescape.learn", JSON.stringify({ v: 1, lessons: { prova: { step, reviews: 0, next: null, ...more } } }));

it("domande: solo chi le sa tutte può saltare l'esempio", async () => {
  await show();
  await click("Vedi le risposte");
  expect(box.textContent).toContain("Scegli una risposta per ogni domanda.");
  await act(async () => box.querySelectorAll("input")[0].click());
  await click("Vedi le risposte");
  expect(box.textContent).toContain("No, la risposta è: Tanto. Perché sì.");
  expect(find("Salta l'esempio")).toBeUndefined();

  await show(new Date(+START + 1));
  await act(async () => box.querySelectorAll("input")[1].click());
  await click("Vedi le risposte");
  await click("Salta l'esempio");
  expect(h2()!.textContent).toBe("Titolo half");
  expect(document.activeElement).toBe(h2());
});

it("esempio: avanti e indietro a mano, lo schema cresce e non si tocca", async () => {
  at(1);
  await show();
  expect(box.querySelector(".ln-say")!.textContent).toContain("Monta la lampada");
  expect(box.querySelectorAll(".nb-list li")).toHaveLength(0);
  await click("Avanti");
  expect(box.querySelector(".ln-say")!.textContent).toContain("Porta la corrente");
  expect(box.querySelectorAll(".nb-list li")).toHaveLength(1);
  expect([...box.querySelectorAll<HTMLButtonElement>(".nb-end")].every((b) => b.disabled)).toBe(true);
  await click("Indietro");
  expect(box.querySelectorAll(".nb-list li")).toHaveLength(0);
  await click("Avanti");
  await click("Avanti: esercizio a metà");
  expect(h2()!.textContent).toBe("Titolo half");
});

it("esercizio: un problema alla volta, indizi dopo un tentativo, soluzione dopo tre, poi si prosegue", async () => {
  at(3);
  await show();
  expect(find("Dammi un indizio")).toBeUndefined();
  await click("Controlla");
  expect(box.querySelectorAll(".ln-problems article")[0].textContent).toBe("Manca pezzoPerché pezzoChe cosa controllare: Guarda pezzo");
  expect(box.querySelector("details summary")!.textContent).toBe("Mostra anche l'altro");
  expect(find("Dammi un indizio")).toBeUndefined(); // questo esercizio non ne ha
  await mount();
  expect(says()).toContain("Hai cambiato qualcosa");
  await click("Controlla");
  expect(says()).toMatch(/^Manca cavo/);
  expect(find("Mostra la soluzione")).toBeUndefined();
  await click("Controlla");
  await click("Mostra la soluzione");
  expect(box.querySelectorAll(".ln-solution .nb-list li")).toHaveLength(1);
  await cable();
  await click("Controlla");
  expect(says()).toBe("Funziona.");
  expect(document.activeElement!.textContent).toBe("Avanti: variante");
  expect(readProgress().prova.step).toBe(4);
});

it("indizi uno alla volta", async () => {
  at(2);
  await show();
  await click("Controlla");
  expect(says()).toMatch(/^Manca cavo/); // il pezzo era già montato
  await click("Dammi un indizio");
  expect(box.querySelector(".ln-hints")!.textContent).toBe("Indizio 1: Vago");
  await click("Un altro indizio");
  expect(box.querySelectorAll(".ln-hints p")).toHaveLength(2);
  expect(find("Un altro indizio")!.getAttribute("aria-disabled")).toBe("true");
});

it("stanza e schema sono lo stesso lavoro; la leva vale Controlla", async () => {
  at(3);
  await show();
  await mount();
  await enter();
  expect(box.hasAttribute("inert")).toBe(true);
  expect(scene().network!.mounted.full).toEqual({ p1: "lampada" });
  expect(scene().room.scene.props[0].puzzleId).toBe("full");

  const target = (t: object) => act(async () => scene().network!.onTarget({ puzzleId: "full", ...t } as never));
  await target({ breaker: true });
  expect(seen.trip).toHaveBeenCalledWith("full");
  expect(scene().paused).toBe(true);
  expect(document.activeElement).toBe(document.querySelector("[role=dialog] .ln-outcome"));
  expect(says()).toMatch(/^Manca cavo/);
  await click("Torna nella stanza");
  await target({ material: "nero" }); await target({ terminal: "q.L" }); await target({ terminal: "p1.L" });
  await click("Torna alla pagina");
  expect(box.hasAttribute("inert")).toBe(false);
  expect(document.activeElement!.textContent).toBe("Entra nella stanza 3D");
  expect(box.querySelectorAll(".nb-list li")).toHaveLength(1);

  await enter();
  await target({ breaker: true });
  expect(scene().room.puzzles[0].solved).toBe(true); // la luce si accende
  expect(document.querySelector("[role=dialog]")).toBeNull();
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(document.activeElement!.textContent).toBe("Avanti: variante");
});

it("senza WebGL, o se la stanza si rompe, resta lo schema con il lavoro fatto", async () => {
  at(3);
  seen.webgl = false;
  await show();
  expect(box.textContent).toContain("Questo browser non riesce a mostrare la stanza 3D.");
  expect(find("Entra nella stanza 3D")).toBeUndefined();

  Object.assign(seen, { webgl: true, crash: true });
  await show(new Date(+START + 1));
  await mount();
  await enter();
  expect(box.querySelector("[role=alert]")!.textContent).toContain("il tuo lavoro è rimasto");
  expect(box.querySelector<HTMLSelectElement>(".nb-mounts select")!.value).toBe("lampada");
});

it("la variante chiude la lezione; ripassi dopo 2 e 7 giorni con le altre varianti", async () => {
  at(4);
  await show();
  expect(box.textContent).toContain("Qui non ci sono indizi.");
  const solve = async () => { await mount(); await cable(); await click("Controlla"); await click("Avanti: riepilogo"); };
  await solve();
  expect(h2()!.textContent).toBe("In breve");
  expect(box.textContent).toContain("Il prossimo ripasso è dal 26 dicembre.");
  await show(new Date(2026, 11, 25));
  expect(h2()!.textContent).toBe("In breve");

  await show(new Date(2026, 11, 26));
  expect(h2()!.textContent).toBe("Titolo v1");
  await solve();
  expect(box.textContent).toContain("dal 31 dicembre");
  await show(new Date(2026, 11, 31));
  expect(h2()!.textContent).toBe("Titolo v2");
  await solve();
  expect(box.textContent).toContain("Lezione e ripassi finiti.");
  expect(readProgress().prova).toEqual({ step: 5, reviews: 2, next: null });
});

it("elenco: stato, ripasso, lezione che non si carica, cancella", async () => {
  at(5, { next: "2026-12-26" });
  await act(async () => root.render(<LearnPage now={() => new Date(2026, 11, 26)} />));
  expect(box.textContent).toContain("C'è un ripasso da fare");
  expect(find("Fai il ripasso")!.getAttribute("href")).toBe("/impara/prova");
  expect(box.querySelector("[role=alert]")!.textContent).toContain("Questa lezione non si è caricata.");
  expect(box.textContent).toContain("non sono ancora stati riletti");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await click("Cancella i miei progressi");
  expect(box.textContent).toContain("Progressi cancellati.");
  expect(box.textContent).toContain("Non ancora iniziata.");
  expect(readProgress()).toEqual({});
});

it("lezione sconosciuta o rotta: lo dice; la lingua vale anche per i pezzi del gioco e si ripristina", async () => {
  await act(async () => root.render(<LessonPage id="constructor" />));
  expect(box.querySelector("[role=alert]")!.textContent).toBe("Questa lezione non c'è.");
  await act(async () => root.render(<LessonPage id="rotta" />));
  expect(box.querySelector("[role=alert]")!.textContent).toContain("non si è caricata");

  at(3);
  await show();
  await mount();
  await click("English");
  expect(box.querySelector("h1")!.textContent).toBe("Fake lesson");
  expect(box.querySelector(".nb-mounts legend")!.textContent).toBe("Mounting points");
  expect(box.querySelector<HTMLSelectElement>(".nb-mounts select")!.value).toBe("lampada");
  expect(document.documentElement.lang).toBe("en");
  await act(async () => root.render(null));
  expect(isEnglish()).toBe(false);
  expect(document.documentElement.lang).toBe("it");
});

it("ricaricando si ritrova il lavoro dell'esercizio aperto; finito, si riparte puliti", async () => {
  at(3);
  await show();
  await mount();
  await cable();
  // ricarica: la pagina si smonta e si rimonta
  const reload = async () => { await act(async () => root.unmount()); root = createRoot(box); await show(); };
  await reload();
  expect(h2()!.textContent).toBe("Titolo full");
  expect(document.querySelectorAll(".nb-list li")).toHaveLength(1);
  await click("Controlla");
  expect(sessionStorage).toHaveLength(0);
  // schema cambiato: il cavo salvato non c'entra più
  at(3);
  sessionStorage.setItem("skillescape.learn.work", JSON.stringify({ id: "full", mounted: {}, config: {}, links: [{ from: "x.L", to: "q.L", material: "nero" }] }));
  await reload();
  expect(document.querySelectorAll(".nb-list li")).toHaveLength(0);
});
