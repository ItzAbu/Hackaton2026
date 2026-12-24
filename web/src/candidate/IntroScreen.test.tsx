// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PlayInfo } from "../types/api";
import type { GameApi } from "../services";
import { IntroScreen } from "./IntroScreen";

vi.mock("../game/engine", () => ({ OfficeCorridorBackdrop: () => null, SiteCorridorBackdrop: () => null }));
vi.mock("./webgl", () => ({ hasWebGL: () => true, NO_WEBGL_TEXT: "" }));
vi.mock("./PracticeRoom", () => ({
  default: (p: { onExit: (done: boolean) => void }) => (<><button onClick={() => p.onExit(false)}>esci</button><button onClick={() => p.onExit(true)}>porta</button></>),
}));

const info = { rooms: [], languages: [], role: { id: "contabile", usesLanguages: false } } as unknown as PlayInfo;
let root: Root, box: HTMLElement;
const button = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent!.startsWith(name))!;
const blue = () => [...box.querySelectorAll(".gm-primary")].map((b) => b.textContent);
const click = (name: string) => act(async () => { button(name).click(); });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.body.appendChild(document.createElement("div"));
  box.className = "gm-page";
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); });

it("la schermata parte dall'alto con il fuoco sul titolo, e il blu passa a Inizia solo a giro completo", async () => {
  box.scrollTop = 500;
  await act(async () => root.render(<IntroScreen api={{} as GameApi} token="t" info={info} onStarted={() => {}} />));
  expect(box.scrollTop).toBe(0);
  expect(document.activeElement).toBe(box.querySelector("h1"));
  expect(blue()).toEqual(["Prova i comandi (il tempo non parte)"]);
  expect(button("Inizia").disabled).toBe(false);

  await click("Prova i comandi");
  await click("esci");
  expect(document.activeElement).toBe(button("Prova i comandi"));
  expect(blue()).toEqual(["Prova i comandi (il tempo non parte)"]);

  await click("Prova i comandi");
  await click("porta");
  expect(blue()).toEqual(["Inizia"]);
  expect(document.activeElement).toBe(button("Inizia"));
});
