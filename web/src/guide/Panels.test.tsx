// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BUDGET_EXHAUSTED } from "../agentic/llm";
import { TEXT } from "./i18n";
import { ModelPanel, ProblemBox } from "./Panels";

let root: Root, box: HTMLElement;
const onSaved = vi.fn();
const panel = <ModelPanel status="" saved={null} useOwn busy={false} onSaved={onSaved} onUseOwn={() => {}} />;
const field = <T extends HTMLElement>(selector: string) => box.querySelector<T>(selector)!;
const key = () => field<HTMLInputElement>('[data-agent-check="key"]');
const model = () => field<HTMLInputElement>('input[type="text"]').value;
const change = (el: HTMLInputElement | HTMLSelectElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  onSaved.mockClear();
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

it("la chiave sceglie il servizio, con un modello già scritto", async () => {
  await act(async () => root.render(panel));
  const router = field<HTMLSelectElement>("select");
  for (const [value, url, name] of [
    ["otk_abc", "https://api.otari.ai/api/v1", "alibaba/qwen3.8-flash"],
    ["otk_v1_eu_abc", "https://eu.api.otari.ai/api/v1", "alibaba/qwen3.8-flash"],
    [" sk-or-v1-abc", "https://openrouter.ai/api/v1", "google/gemma-4-31b-it:free"],
  ]) {
    await change(key(), value);
    expect([router.value, model()]).toEqual([url, name]);
  }
  await act(async () => field('[data-agent-check="key-save"]').click());
  expect(onSaved).toHaveBeenCalledWith({ router: "https://openrouter.ai/api/v1", model: "google/gemma-4-31b-it:free", key: "sk-or-v1-abc" });
});

it("un modello scritto a mano resta; cambiando servizio si propone il suo", async () => {
  await act(async () => root.render(panel));
  await change(field<HTMLSelectElement>("select"), "https://api.openai.com/v1");
  expect(model()).toBe("gpt-4.1-mini");
  await change(field<HTMLInputElement>('input[type="text"]'), "mio-modello");
  await change(key(), "sk-proj-abc");
  expect([field<HTMLSelectElement>("select").value, model()]).toEqual(["https://api.openai.com/v1", "mio-modello"]);
});

it("risposte gratuite finite: lo dice, apre le impostazioni e porta al campo della chiave", async () => {
  await act(async () => root.render(
    <div className="gd-root">
      <ProblemBox problem={{ code: "LLM_ERROR", detail: BUDGET_EXHAUSTED }} />
      <details>{panel}</details>
    </div>,
  ));
  expect(box.querySelector('[role="alert"]')!.textContent).toContain(TEXT.it.budget);
  // Un riquadro solo: il controllo della gara non ne apre due
  expect([...box.querySelectorAll("details")].map((d) => d.open)).toEqual([true]);
  await act(async () => field('[role="alert"] button').click());
  expect(document.activeElement).toBe(key());
});
