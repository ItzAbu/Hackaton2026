// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DRAFT, ENVIRONMENTS } from "./example";
import { useHistory } from "./history";
import { RoomEditor } from "./RoomEditor";
import type { DraftProblem, RoomDraft } from "./types";

let root: Root, box: HTMLElement, last: RoomDraft;
const publish = vi.fn();

function Harness({ problems }: { problems: DraftProblem[] }) {
  const history = useHistory(DRAFT);
  return <RoomEditor environments={ENVIRONMENTS} draft={history.draft} history={history} problems={problems} saving={false} onSave={() => {}} onPreview={() => {}} onPublish={publish}
    onChange={(d) => { last = d; history.change(d); }} />;
}
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent)!.includes(text))!;
const click = (el: Element) => act(async () => (el as HTMLElement).click());
const show = (problems: DraftProblem[] = []) => act(async () => root.render(<Harness problems={problems} />));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  last = DRAFT;
  publish.mockClear();
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals(); });

it("chiede conferma prima di perdere un'attività cambiando arredo", async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await show();
  await click(button("2 Arredi"));
  await click(button("Punto 3"));
  const calc = () => box.querySelectorAll<HTMLInputElement>('input[name="re-prop-fondo-sinistra"]')[4];
  await click(calc());
  expect(confirm).toHaveBeenCalledOnce();
  expect(last).toBe(DRAFT);
  expect(calc().checked).toBe(false);
  confirm.mockReturnValue(true);
  await click(calc());
  expect(last.items[2]).toEqual({ point: "fondo-sinistra", prop: "cable-reel" });
});

it("un problema porta al suo campo; spostando una riga il focus la segue", async () => {
  await show([{ path: "items.0.activity.options.2", message: "Voce ripetuta.", level: "error" }]);
  await click(button("4 Controlli"));
  await click(button("Vai al campo"));
  expect((document.activeElement as HTMLTextAreaElement).value).toBe("Q3 Prese cucina");
  await click(button("Sposta su: Interruttore 2"));
  expect(last.items[0].activity).toMatchObject({ correct: 0, options: ["Q2 Prese bagno", "Q1 Luci", "Q3 Prese cucina", "Q4 Caldaia"] });
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Sposta su: Interruttore 1");
});

it("si pubblica solo con la conferma, che decade se la bozza cambia", async () => {
  await show();
  await click(button("4 Controlli"));
  const pub = () => button("Pubblica stanza") as HTMLButtonElement;
  expect(pub().disabled).toBe(true);
  await click(box.querySelector('input[type="checkbox"]')!);
  await click(pub());
  expect(publish).toHaveBeenCalledOnce();
  await click(button("3 Attività"));
  await click(button("Sposta giù: Interruttore 1"));
  await click(button("4 Controlli"));
  expect(pub().disabled).toBe(true);
});
