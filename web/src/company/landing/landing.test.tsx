// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { readJobAd } from "../../guide/jobAd";
import { buildLine } from "../line";
import { buildInterview } from "../interview";
import { skillAreas } from "../scoreReasons";
import { EXAMPLE } from "./example";
import { AREAS_EN, EXAMPLE_EN, QUESTIONS_EN, TITLES_EN } from "./exampleEn";
import { FAQ_EN } from "./faq";
import { LandingPage } from "./LandingPage";
import { REGISTER } from "./parts";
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
  expect(Math.floor(session!.durationSec! / 60)).toBe(45);
  expect(session!.timeLimitSec).toBe(3000);
  expect(sum(rooms!.map((r) => r.score))).toBe(score!.total);
  expect(sum(score!.bySkill.map((s) => s.score))).toBe(score!.total);
  for (const p of EXAMPLE.puzzles!) expect(p.title).not.toMatch(/^Enigma \d/);
  expect(rooms!.map((r) => r.solvedCount)).toEqual([3, 3, 2, 4, 2]);
  expect(EXAMPLE.levelReached).toBe(4);
  const line = buildLine(EXAMPLE);
  expect(line.limits).toBe(true);
  expect(sum(line.rooms.map((r) => r.dots.length))).toBe(EXAMPLE.puzzles!.length);
});

it("il report di esempio in inglese: ogni titolo e competenza ha la traduzione, le domande sono ancora quelle", () => {
  for (const p of EXAMPLE.puzzles!) expect(TITLES_EN[p.title], p.title).toBeTruthy();
  expect(skillAreas(EXAMPLE).map((s) => [AREAS_EN[s.skill], s.puzzles.length])).toEqual([
    ["Reading and fixing code", 6], ["Logic and algorithms", 2], ["Systems: data, services, security, design", 10],
  ]);
  expect(EXAMPLE_EN.score).toEqual(EXAMPLE.score);
  const [first, ...others] = buildInterview(EXAMPLE).personal;
  expect(first).toMatchObject({ link: "Stanze risolte", text: expect.stringContaining("la stanza Mid Developer") });
  expect(QUESTIONS_EN[0]).toMatchObject({ link: "Rooms solved", text: expect.stringContaining("the Mid Developer room") });
  others.forEach(({ link }, i) => expect(QUESTIONS_EN[i + 1].link).toContain(TITLES_EN[/«(.*)»/.exec(link)![1]]));
});

it("un errore si conta, il filo giusto accende la stanza e gli interruttori restano fermi; la lingua cambia tutta la pagina", async () => {
  await act(async () => root.render(<LandingPage />));
  const say = () => box.querySelector(".lp-wire-say")!.textContent;
  const switches = () => [...box.querySelectorAll<HTMLElement>(".lp-switches button")];
  const flip = (i: number) => act(async () => switches()[i].click());
  const demo = () => box.querySelector('.lp-puzzle a[href="/demo"]');
  const good = WIRES.findIndex((w) => w.at(-1) === LAMP);
  await flip((good + 1) % 4);
  expect(say()).toContain("ancora spento");
  expect(box.querySelector(".is-lit")).toBeNull();
  expect(demo()).toBeNull();
  await flip(good);
  await flip((good + 1) % 4); // risolto: non cambia più nulla
  expect(say()).toContain("dopo un errore");
  expect(switches().map((b) => b.getAttribute("aria-disabled"))).toEqual(Array(4).fill("true"));
  expect(box.querySelector(".lp-puzzle.is-lit")).not.toBeNull();
  expect(demo()!.textContent).toBe("Gioca due stanze da elettricista");

  await act(async () => box.querySelector<HTMLElement>(".lp-langbtn")!.click());
  expect(box.querySelector("h1")!.textContent).toBe(HOME_TEXTS.en.hero.h1);
  expect(document.documentElement.lang).toBe("en");
  expect(say()).toContain("after one mistake");
  expect([...box.querySelectorAll("summary")].map((s) => s.textContent)).toEqual(FAQ_EN.map((f) => f.q));
  expect(HOME_TEXTS.en.puzzle.solved(0)).toMatch(/^Lights on, first try\./);
});

it("l'annuncio incollato apre la guida e non passa nell'indirizzo; il blu pieno in apertura è solo il suo", async () => {
  await act(async () => root.render(<LandingPage />));
  const form = box.querySelector<HTMLFormElement>(".lp-ad")!;
  const area = form.querySelector("textarea")!;
  expect(form.querySelector("label")!.htmlFor).toBe(area.id);
  expect([...box.querySelectorAll(".lp-hero .co-btn-primary")].map((b) => b.textContent)).toEqual(["Prepara la prova"]);
  const ad = "Elettricista, prese e quadri. ".repeat(170);
  area.value = ad;
  await act(async () => form.requestSubmit());
  expect(location.pathname + location.search).toBe("/guida");
  expect(readJobAd()).toBe(ad);
  sessionStorage.clear();
});

it("ogni voce del menu porta a una sezione che c'è; chi è collegato vede la sua area e non \"Inizia\"", async () => {
  await act(async () => root.render(<LandingPage />));
  const hrefs = () => [...box.querySelectorAll("#lp-menu a")].map((a) => a.getAttribute("href")!);
  expect(hrefs()).toEqual(["#come-funziona", "#giochi", "#prezzi", "/guida", "/login?invito=1", "/login", REGISTER]);
  for (const h of hrefs().filter((h) => h.startsWith("#"))) expect(box.querySelector(`main > section[data-door]${h}`)).not.toBeNull();

  localStorage.setItem("candidateToken", "x");
  await act(async () => root.render(<LandingPage key="di-nuovo" />));
  expect(hrefs().slice(4)).toEqual(["/login?invito=1", "/candidate"]);
});
