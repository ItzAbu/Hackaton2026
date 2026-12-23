// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GuideLauncher } from "./GuideLauncher";
import { detectLang } from "./i18n";

vi.mock("./GuidePage", () => ({
  GuideApp: ({ active }: { active: boolean }) => <textarea data-agent-check="input" data-active={active} />,
}));

let root: Root, box: HTMLElement;
const browser = (lang: string) => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue([lang]);
};
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === text)!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom non ha le finestre modali
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  localStorage.clear();
  history.replaceState(null, "", "/");
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
  vi.restoreAllMocks();
});

it("la lingua viene dall'URL, poi da quella salvata, poi dal browser", () => {
  browser("it-IT");
  expect(detectLang()).toBe("it");
  browser("de-DE");
  expect(detectLang()).toBe("en");
  localStorage.setItem("skillescape.lang", "it");
  expect(detectLang()).toBe("it");
  history.replaceState(null, "", "/?lang=en");
  expect(detectLang()).toBe("en");
  history.replaceState(null, "", "/?lang=fr");
  expect(detectLang()).toBe("it");
});

it("la lingua dell'URL si salva", async () => {
  browser("it-IT");
  history.replaceState(null, "", "/?lang=en");
  await act(async () => root.render(<GuideLauncher />));
  expect(button("Chat with the guide")).toBeTruthy();
  expect(localStorage.getItem("skillescape.lang")).toBe("en");
});

it("il pulsante apre la finestra con la casella; chiudendo il focus torna al pulsante", async () => {
  browser("it-IT");
  await act(async () => root.render(<GuideLauncher />));
  expect(box.querySelector("dialog")).toBeNull();
  const open = button("Chat con la guida");
  await act(async () => open.click());
  const dialog = box.querySelector("dialog")!;
  expect(dialog.getAttribute("role")).toBe("dialog");
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  expect(box.querySelector('[data-agent-check="input"]')).not.toBeNull();

  // L'annullamento di una finestra interna non chiude il launcher
  const inner = dialog.appendChild(document.createElement("dialog"));
  await act(async () => { inner.dispatchEvent(new Event("cancel", { bubbles: true, cancelable: true })); });
  expect(dialog.open).toBe(true);

  const input = box.querySelector("textarea")!;
  input.value = "bozza";
  await act(async () => button("Chiudi").click());
  expect(dialog.open).toBe(false);
  expect(input.dataset.active).toBe("false");
  expect(document.activeElement).toBe(open);

  // Esc: il browser lancia "cancel"
  await act(async () => open.click());
  // Riaprendo si ritrova la stessa guida, non una nuova
  expect(box.querySelector("textarea")).toBe(input);
  expect(input.value).toBe("bozza");
  expect(input.dataset.active).toBe("true");
  await act(async () => { dialog.dispatchEvent(new Event("cancel", { cancelable: true })); });
  expect(dialog.open).toBe(false);
});
