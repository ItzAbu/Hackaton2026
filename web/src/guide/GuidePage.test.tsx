// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runNetwork } from "../agentic/engine";
import { AgenticError } from "../agentic/types";
import { GuideApp } from "./GuidePage";

vi.mock("../agentic/peers", () => ({
  createPeerLoader: () => ({}),
  loadOwnNetwork: async () => ({
    manifest: { networks: [{ name: "guida", sample_queries: ["domanda di prova"] }] },
    network: { name: "guida", url: "/guida", def: {} },
  }),
}));
vi.mock("../agentic/engine", () => ({ limitsFromManifest: () => ({}), runNetwork: vi.fn() }));

let root: Root, box: HTMLElement;
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === text)!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom non scorre
  Element.prototype.scrollIntoView = () => {};
  history.replaceState(null, "", "/?lang=it");
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

/** Una scrittura in volo: fermata, il runtime traccia l'esito sconosciuto, subito o poco dopo */
function writeInFlight(late: boolean) {
  vi.mocked(runNetwork).mockImplementation(({ signal, onTrace }) => new Promise((_, reject) => {
    signal!.addEventListener("abort", () => {
      const report = () => onTrace({ type: "error", code: "ACTION_UNKNOWN_OUTCOME", message: "Esito sconosciuto" });
      if (late) setTimeout(report);
      else report();
      reject(new AgenticError("LLM_ERROR", "fermata"));
    });
  }));
}

const stops = {
  "col pulsante Ferma": () => act(async () => button("Ferma la risposta").click()),
  "nascondendo la guida": () => act(async () => root.render(<GuideApp active={false} />)),
};

for (const [how, stop] of Object.entries(stops))
  for (const late of [false, true])
    it(`fermare ${how} una scrittura in volo lascia l'avviso di esito sconosciuto${late ? " (traccia in ritardo)" : ""}`, async () => {
      writeInFlight(late);
      await act(async () => root.render(<GuideApp />));
      await act(async () => button("domanda di prova").click());
      await stop();
      await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
      expect(box.textContent).toContain("Risposta fermata.");
      expect(box.querySelector('[role="alert"]')!.textContent).toContain("ACTION_UNKNOWN_OUTCOME");
    });
