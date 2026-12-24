// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runNetwork } from "../agentic/engine";
import { AgenticError } from "../agentic/types";
import { EXAMPLE_NETWORK, GuideApp } from "./GuidePage";
import { TEXT } from "./i18n";

const load = vi.hoisted(() => vi.fn());
vi.mock("../agentic/peers", () => ({
  createPeerLoader: () => ({ load }),
  loadOwnNetwork: async () => ({
    manifest: { networks: [{ name: "guida", sample_queries: ["domanda del manifest"] }], llm_router: { available: true } },
    network: { name: "guida", url: "/guida", def: { tools: [{ name: "guide" }] } },
  }),
}));
const callTool = vi.hoisted(() => vi.fn());
vi.mock("../agentic/mcp", async (actual) => ({ ...(await actual<typeof import("../agentic/mcp")>()), createMcpClient: () => ({ callTool }) }));
vi.mock("../agentic/engine", () => ({ limitsFromManifest: () => ({}), runNetwork: vi.fn() }));

let root: Root, box: HTMLElement;
const [sample] = TEXT.it.samples;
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
      await act(async () => button(sample).click());
      await stop();
      await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
      expect(box.textContent).toContain("Risposta fermata.");
      expect(box.querySelector('[role="alert"]')!.textContent).toContain("ACTION_UNKNOWN_OUTCOME");
    });

const ROOMS = { role: "elettricista", rooms: [
  { id: "a", title: "Apprendista", level: 1, minutes: 6, skills: ["sicurezza"] },
  { id: "b", title: "Aiuto elettricista", level: 2, minutes: 8, skills: ["calcolo"] },
] };

it("le stanze lette dal nostro catalogo si vedono sotto la risposta, quelle di altri siti no", async () => {
  callTool.mockImplementation(async (url: string) => JSON.stringify(url.startsWith("http") ? { ...ROOMS, role: "intruso" } : ROOMS));
  vi.mocked(runNetwork).mockImplementation(async ({ mcp }) => {
    await mcp.callTool("/api/agentic/mcp", "list_rooms", { role: "elettricista" });
    await mcp.callTool("https://altro.example/mcp", "list_rooms", { role: "intruso" });
    return "Ecco le **stanze**";
  });
  await act(async () => root.render(<GuideApp />));
  await act(async () => button(sample).click());
  expect(box.querySelector(".gd-answer")!.innerHTML).toBe("<p>Ecco le <strong>stanze</strong></p>");
  expect(box.querySelectorAll(".gd-line")).toHaveLength(1);
  expect(box.querySelector(".gd-rooms")!.textContent).toContain("2 stanze, 14 minuti al massimo");
  expect(box.querySelector(".gd-line li")!.textContent).toBe("ApprendistaLivello 1, 6\u00a0minSicurezza");
});

it("la ricevuta dice nome e identificativo del gioco creato", async () => {
  vi.mocked(runNetwork).mockImplementation(async ({ onTrace }) => {
    onTrace({ type: "receipt", action: "create_game", requestId: "req-1", receipt: { status: 201, id: "g-7", name: "Selezione maggio" } });
    onTrace({ type: "receipt", action: "altro", requestId: "req-2", receipt: null });
    return "Fatto";
  });
  await act(async () => root.render(<GuideApp />));
  await act(async () => button(sample).click());
  const [game, other] = [...box.querySelectorAll(".gd-receipt")].map((r) => r.textContent!);
  for (const part of ["Gioco creato: Selezione maggio", "g-7", "req-1", '"status": 201']) expect(game).toContain(part);
  expect(other).toContain("Operazione eseguita: altro");
});

it("la guida riceve le risposte precedenti; Nuova conversazione le svuota", async () => {
  const sent: unknown[] = [];
  vi.mocked(runNetwork).mockImplementation(async ({ history }) => {
    sent.push(history);
    return `risposta ${sent.length}`;
  });
  await act(async () => root.render(<GuideApp />));
  expect(button("Nuova conversazione")).toBeUndefined();
  await act(async () => button(sample).click());
  await act(async () => button(sample).click());
  await act(async () => button("Nuova conversazione").click());
  expect(box.querySelector(".gd-turn")).toBeNull();
  expect(document.activeElement).toBe(box.querySelector("textarea"));
  await act(async () => button(sample).click());
  expect(sent).toEqual([[], [expect.objectContaining({ question: sample, answer: "risposta 1" })], []]);
});

it("la rete d'esempio si collega con un clic e risponde lei; gli strumenti del suo sito non sono agenti", async () => {
  const tools = [{ name: "front" }, { name: "website_get", toolbox: "website_get" }];
  load.mockResolvedValue({ name: "gara", url: EXAMPLE_NETWORK, origin: "https://gara.example", def: { tools, metadata: { sample_queries: ["Quando scade?"] } } });
  await act(async () => root.render(<GuideApp />));
  await act(async () => button(TEXT.it.exampleNetwork).click());
  expect(load).toHaveBeenCalledWith(EXAMPLE_NETWORK);
  expect(box.querySelector(".gd-status")!.textContent).toContain("garaUn agente nel tuo browser: front.");
  expect(button("Quando scade?")).toBeDefined();
  expect(button(TEXT.it.exampleNetwork)).toBeUndefined();
});

it("prima della prima domanda si legge che risponde un'IA", async () => {
  await act(async () => root.render(<GuideApp />));
  const input = box.querySelector('[data-agent-check="input"]')!;
  expect(box.querySelector(`#${input.getAttribute("aria-describedby")}`)!.textContent).toContain("Risponde un'IA e può sbagliare");
});

it("la domanda preparata resta nel campo e non parte da sola", async () => {
  vi.mocked(runNetwork).mockClear();
  await act(async () => root.render(<GuideApp question="Quali stanze?" />));
  expect(box.querySelector("textarea")!.value).toBe("Quali stanze?");
  expect(runNetwork).not.toHaveBeenCalled();
});

it("le impostazioni avanzate si aprono da sole se il modello non è configurato", async () => {
  vi.mocked(runNetwork).mockRejectedValue(new AgenticError("LLM_NOT_CONFIGURED", "x"));
  await act(async () => root.render(<GuideApp />));
  const advanced = box.querySelector<HTMLDetailsElement>(".gd-advanced")!;
  expect(advanced.open).toBe(false);
  await act(async () => button(sample).click());
  expect(box.querySelector('.gd-turn [role="alert"]')!.textContent).toContain("LLM_NOT_CONFIGURED");
  expect(advanced.open).toBe(true);
});
