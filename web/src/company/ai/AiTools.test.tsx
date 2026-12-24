// @vitest-environment jsdom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DRAFT, ENVIRONMENTS } from "../room-editor/example";
import { useHistory } from "../room-editor/history";
import { RoomEditor } from "../room-editor/RoomEditor";
import type { RoomDraft } from "../room-editor/types";
import { AiError, type Rewrite } from "./generate";

const KEY = "sk-segreta-123";
let root: Root, box: HTMLElement, now: RoomDraft;
let rewrite: Rewrite;
const publish = vi.fn();

function Harness() {
  const history = useHistory(DRAFT);
  useEffect(() => { now = history.draft; });
  return <RoomEditor environments={ENVIRONMENTS} draft={history.draft} history={history} problems={[]} saving={false} rewrite={rewrite} onSave={() => {}} onPreview={() => {}} onPublish={publish} onChange={history.change} />;
}
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent)!.includes(text))!;
const click = (el: Element) => act(async () => (el as HTMLElement).click());

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.setItem("skillescape.byok", JSON.stringify({ router: "https://api.openai.com/v1", model: "m", key: KEY }));
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); localStorage.clear(); });

it("Più facile entra come modifica normale e Annulla la toglie, anche se intanto si guarda un altro arredo", async () => {
  let answer: (result: Awaited<ReturnType<Rewrite>>) => void = () => {};
  rewrite = vi.fn(() => new Promise<Awaited<ReturnType<Rewrite>>>((r) => { answer = r; }));
  await act(async () => root.render(<Harness />));
  await click(button("4 Controlli"));
  await click(box.querySelector('.re-confirm input')!);
  await click(button("3 Attività"));
  await click(button("Più facile"));
  expect(rewrite).toHaveBeenCalledWith(DRAFT.items[0].activity, "easier", expect.objectContaining({ key: KEY }), expect.any(AbortSignal));
  await click(button("2. Scatola"));
  await act(async () => answer({ change: { title: "Prese, più facile" }, check: { text: "2 + 2 = 5", differs: true } }));
  expect(now.items[0].activity).toEqual({ ...DRAFT.items[0].activity, title: "Prese, più facile" });
  expect(box.textContent).toContain("controlla la risposta giusta");
  expect(box.textContent).toMatch(/2 \+ 2 = 5[^]*Rifai il conto/);
  await click(button("4 Controlli"));
  expect(box.querySelector<HTMLInputElement>(".re-confirm input")!.checked).toBe(false);
  await click(button("Annulla"));
  expect(now).toBe(DRAFT);
});

it("un errore lascia l'attività com'era e la chiave non si legge nella pagina", async () => {
  rewrite = async () => { throw new AiError("Il fornitore ha rifiutato la chiave."); };
  await act(async () => root.render(<Harness />));
  await click(button("3 Attività"));
  await click(button("Più difficile"));
  expect(box.querySelector('[role="alert"]')!.textContent).toBe("Il fornitore ha rifiutato la chiave.");
  expect(now).toBe(DRAFT);
  expect(box.textContent).not.toContain(KEY);
  expect(box.querySelector('input[type="password"]')).not.toBeNull();
});
