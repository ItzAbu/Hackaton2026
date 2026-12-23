// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { buildLine } from "../line";
import { EXAMPLE } from "./example";
import { LandingPage } from "./LandingPage";
import { HOME_TEXTS } from "./texts";
import { LAMP, WIRES } from "./wires";

let root: Root, box: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  history.replaceState(null, "", "/?lang=it");
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

it("i fili dell'enigma non si sovrappongono e uno solo porta al faretto", () => {
  for (let level = 0; level < WIRES[0].length; level++) expect(WIRES.map((w) => w[level]).sort()).toEqual([0, 1, 2, 3]);
  expect(HOME_TEXTS.it.puzzle.devices[LAMP]).toBe("faretto");
  expect(HOME_TEXTS.en.puzzle.devices[LAMP]).toBe("floodlight");
});

it("la partita di esempio torna: 45 minuti, stanze in scala, punti uguali tra enigmi, stanze e competenze", () => {
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const { score, rooms, session } = EXAMPLE;
  expect(Math.floor(session!.durationSec! / 60)).toBe(45); // titolo della sezione
  expect(session!.timeLimitSec).toBe(3000);
  expect(sum(rooms!.map((r) => r.score))).toBe(score!.total);
  expect(sum(score!.bySkill.map((s) => s.score))).toBe(score!.total);
  const line = buildLine(EXAMPLE);
  expect(line.limits).toBe(true);
  expect(sum(line.rooms.map((r) => r.dots.length))).toBe(EXAMPLE.puzzles!.length);
});

it("un errore si conta, il filo giusto accende la stanza; la lingua cambia tutta la pagina", async () => {
  await act(async () => root.render(<LandingPage />));
  const say = () => box.querySelector(".lp-wire-say")!.textContent;
  const flip = (i: number) => act(async () => box.querySelectorAll<HTMLElement>(".lp-switches button")[i].click());
  const good = WIRES.findIndex((w) => w.at(-1) === LAMP);
  await flip((good + 1) % 4);
  expect(say()).toContain("ancora spento");
  expect(box.querySelector(".is-lit")).toBeNull();
  await flip(good);
  expect(say()).toContain("dopo un errore");
  expect(box.querySelector(".lp-puzzle.is-lit")).not.toBeNull();

  await act(async () => box.querySelector<HTMLElement>(".lp-langbtn")!.click());
  expect(box.querySelector("h1")!.textContent).toBe(HOME_TEXTS.en.hero.h1);
  expect(document.documentElement.lang).toBe("en");
  expect(say()).toContain("after one mistake");
});
