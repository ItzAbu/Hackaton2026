// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ENVIRONMENTS } from "../room-editor/example";
import type { OurAi } from "../types";
import { AiPage } from "./AiPage";

let root: Root, box: HTMLElement, ours: OurAi | null, asked: number;
const READY: OurAi = { problem: null, left: 2, resetsOn: "2027-01-01" };
const radios = () => [...box.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => b.textContent!.includes(text));
const click = (el: Element) => act(async () => (el as HTMLElement).click());
async function open(value: OurAi | null) {
  ours = value;
  await act(async () => root.render(<AiPage />));
}
async function choose(label: string, value: string, tag: "select" | "textarea" = "select") {
  const el = [...box.querySelectorAll("label")].find((l) => l.textContent!.startsWith(label))!.querySelector(tag)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(tag === "select" ? "change" : "input", { bubbles: true }));
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  asked = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/room-environments")) return Response.json({ environments: ENVIRONMENTS });
    if (url.endsWith("/chat/completions")) { asked++; return Response.json({ error: "ai_off", message: "Spenta adesso." }, { status: 503 }); }
    return ours ? Response.json(ours) : Promise.reject(new TypeError());
  });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); sessionStorage.clear(); localStorage.clear(); vi.unstubAllGlobals(); });

it("attiva: è la scelta di partenza, dice quante creazioni servono e propone un numero che ci sta", async () => {
  await open(READY);
  expect(radios().map((r) => r.checked)).toEqual([true, false]);
  expect(box.querySelector('input[type="password"]')).toBeNull();
  expect(box.textContent).toContain("Azure OpenAI");
  expect(box.textContent).toContain("Servono 3 creazioni, ne restano 2.");
  await choose("Ruolo", "Cameriere di sala", "textarea");
  await click(button("Scrivi le bozze")!);
  expect(box.querySelector('[role="alert"]')!.textContent).toContain("Scegli meno stanze");
  expect(asked).toBe(0);
  await click(button("Scrivi solo 2 stanze")!);
  expect(box.textContent).toContain("Servono 2 creazioni, ne restano 2.");
  await click(button("Scrivi le bozze")!);
  expect(asked).toBe(1);
  expect(box.querySelector('[role="alert"]')!.textContent).toContain("Spenta adesso.");
  await click(radios()[1]);
  expect(box.querySelector('input[type="password"]')).not.toBeNull();
  expect(box.textContent).not.toContain("Azure OpenAI");
});

it.each<[string, OurAi | null, string]>([
  ["non attiva", { ...READY, problem: { error: "ai_not_enabled", message: "Si chiede in Impostazioni." } }, "Si chiede in Impostazioni. Vai alle Impostazioni"],
  ["finita", { ...READY, left: 0 }, "ripartono il 1 gennaio 2027"],
  ["senza risposta", null, "Non riusciamo a sapere"],
])("%s: lo dice in una riga e resta la chiave dell'azienda", async (_name, value, text) => {
  await open(value);
  expect(box.textContent).toContain(text);
  expect(radios()).toHaveLength(0);
  expect(box.querySelector('input[type="password"]')).not.toBeNull();
});
