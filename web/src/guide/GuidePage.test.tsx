// @vitest-environment jsdom
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runNetwork } from "../agentic/engine";
import { AgenticError } from "../agentic/types";
import { LESSONS } from "../learn/lessons";
import GuidePage, { EXAMPLE_NETWORK, GuideApp } from "./GuidePage";
import { TEXT } from "./i18n";
import { saveJobAd } from "./jobAd";

const load = vi.hoisted(() => vi.fn());
vi.mock("../agentic/peers", () => ({
  createPeerLoader: () => ({ load }),
  loadOwnNetwork: async () => ({
    manifest: { networks: [{ name: "guida", sample_queries: ["domanda del manifest"] }], llm_router: { available: true } },
    network: { name: "guida", url: "/guida", def: { tools: [{ name: "guide" }] } },
  }),
}));
const callTool = vi.hoisted(() => vi.fn<(url: string, name: string, args: object) => Promise<string>>(async () => ""));
vi.mock("../agentic/mcp", async (actual) => ({ ...(await actual<typeof import("../agentic/mcp")>()), createMcpClient: () => ({ callTool }) }));
vi.mock("../agentic/engine", () => ({ limitsFromManifest: () => ({}), runNetwork: vi.fn() }));

let root: Root, box: HTMLElement;
const [sample] = TEXT.it.samples;
const button = (text: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === text)!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom non ha le finestre modali
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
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

const ROOMS = [
  { id: "a", title: "Apprendista", titleEn: "Apprentice", level: 1, minutes: 6, skills: ["sicurezza"], skillsEn: ["Safety"] },
  { id: "b", title: "Aiuto elettricista", titleEn: "Mate", level: 2, minutes: 8, skills: ["calcolo"], skillsEn: ["Calculation"] },
  { id: "c", title: "Specializzato", titleEn: "Specialist", level: 4, minutes: 12, skills: ["diagnosi"], skillsEn: ["Fault finding"] },
];
const ROLE = { role: "elettricista", title: "Elettricista", titleEn: "Electrician" };

/** Il catalogo del nostro sito; il piano è fatto delle prime due stanze e chiede anche la diagnosi */
function catalog() {
  callTool.mockImplementation(async (url: string, name: string) =>
    JSON.stringify(
      name === "list_roles" ? [{ id: "elettricista", title: "Elettricista", titleEn: "Electrician", practiceMinutes: 14 }]
      : name === "list_rooms" ? { ...ROLE, rooms: ROOMS }
      : { ...ROLE, title: url.startsWith("http") ? "Intruso" : ROLE.title, rooms: ROOMS.slice(0, 2), covered: ["calcolo"], coveredEn: ["Calculation"], notCovered: ["diagnosi"], notCoveredEn: ["Fault finding"] },
    ));
}
const summary = () => box.querySelector(".gd-plan-sum")!.textContent;
const demo = vi.fn<typeof fetch>(async () => Response.json({ token: "segreto-1", role: "elettricista" }, { status: 201 }));
const dialogs = () => [...box.querySelectorAll("dialog")];

it("il piano del nostro catalogo compare prima della fine della risposta e si cambia; quello di altri siti no", async () => {
  catalog();
  let finish!: (answer: string) => void;
  vi.mocked(runNetwork).mockImplementation(async ({ mcp }) => {
    await mcp.callTool("/api/agentic/mcp", "plan_assessment", { role: "elettricista" });
    await mcp.callTool("https://altro.example/mcp", "plan_assessment", { role: "intruso" });
    return new Promise((resolve) => { finish = resolve; });
  });
  await act(async () => root.render(<GuideApp />));
  await act(async () => button(sample).click());
  expect(button("Ferma la risposta")).toBeDefined();
  expect(box.querySelectorAll(".gd-plan")).toHaveLength(1);
  expect(box.querySelector(".gd-plan h3")!.textContent).toBe("Piano della prova: Elettricista");
  expect(summary()).toBe("2 stanze su 3, 14 minuti al massimo");
  expect(box.querySelector(".is-gap")!.textContent).toContain("Diagnosi");
  await act(async () => finish("Ecco le **stanze**"));
  expect(box.querySelector(".gd-answer")!.innerHTML).toBe("<p>Ecco le <strong>stanze</strong></p>");

  // Tolta la prima, aggiunta la terza: minuti, competenze e riga per il modello seguono
  const checks = [...box.querySelectorAll<HTMLInputElement>(".gd-line input")];
  await act(async () => checks[0].click());
  await act(async () => checks[2].click());
  expect(summary()).toBe("2 stanze su 3, 20 minuti al massimo");
  expect(box.querySelector(".is-gap")).toBeNull();
  await act(async () => button(sample).click());
  expect(vi.mocked(runNetwork).mock.lastCall![0].input).toBe(`${sample}\n\nPlan on the page: role elettricista; rooms b, c; 20 minutes.`);
});

it("il piano si apre dal collegamento, solo con stanze che esistono", async () => {
  catalog();
  await act(async () => root.render(<GuideApp plan="elettricista.c.inventata.a" />));
  expect(summary()).toBe("2 stanze su 3, 18 minuti al massimo");
  expect(box.textContent).not.toContain("inventata");
  await act(async () => root.unmount());
  root = createRoot(box);
  await act(async () => root.render(<GuideApp plan="elettricista.<b>x</b>" />));
  expect(box.querySelector(".gd-plan")).toBeNull();
  expect(box.querySelector('[role="alert"]')!.textContent).toContain("Questo piano non si apre");
});

it("la lezione per allenarsi c'è solo per i ruoli che ne hanno una", async () => {
  for (const [role, lesson] of [["elettricista", "luce"], ["sistemista", "rete"], ["sviluppatore", undefined]] as const) {
    callTool.mockImplementation(async (_url: string, name: string) => JSON.stringify(name === "list_rooms" ? { ...ROLE, role, rooms: ROOMS } : []));
    await act(async () => root.render(<GuideApp key={role} plan={`${role}.a`} />));
    expect(box.querySelector(".gd-plan")).not.toBeNull();
    expect(box.querySelector('.gd-plan-go a[href^="/impara"]')?.getAttribute("href")).toBe(lesson && `/impara/${lesson}`);
    expect(!!lesson && Object.hasOwn(LESSONS, lesson)).toBe(!!lesson);
  }
});

it("senza modello: il modulo prepara il piano, la prova parte solo dopo la conferma e il token resta nella pagina", async () => {
  catalog();
  demo.mockClear();
  vi.stubGlobal("fetch", demo);
  vi.mocked(runNetwork).mockClear();
  await act(async () => root.render(<GuideApp />));
  await act(async () => button("Prepara il piano").click());
  expect(callTool).toHaveBeenCalledWith("/api/agentic/mcp", "plan_assessment", { role: "elettricista", max_minutes: 30 });
  expect(summary()).toContain("14 minuti");
  expect(box.querySelector(".gd-plan-go")!.textContent).toContain("non sono quelle del piano");

  await act(async () => button("Prova il gioco adesso").click());
  await act(async () => button("Annulla").click());
  expect(demo).not.toHaveBeenCalled();
  await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
  expect(dialogs()).toHaveLength(0);

  await act(async () => button("Prova il gioco adesso").click());
  await act(async () => button("Prepara la prova").click());
  expect(demo).toHaveBeenCalledTimes(1);
  const link = box.querySelector<HTMLAnchorElement>(".gd-receipt a")!;
  expect([link.textContent, link.getAttribute("href"), link.target]).toEqual(["Entra nelle stanze", "/play/segreto-1", "_blank"]);
  expect(box.querySelector(".gd-receipt")!.textContent).not.toContain("segreto-1");
  expect(runNetwork).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("la prova proposta dal modello: il token non torna al modello", async () => {
  catalog();
  vi.stubGlobal("fetch", demo);
  const seen: unknown[] = [];
  vi.mocked(runNetwork).mockImplementation(async (opts) => {
    seen.push(opts.input, opts.history, opts.slyData);
    const action = opts.actions.find((a) => a.name === "start_practice")!;
    const receipt = await action.run({ role: "elettricista" }, new AbortController().signal, "req-1");
    seen.push(receipt);
    opts.onTrace({ type: "receipt", action: "start_practice", requestId: "req-1", receipt });
    return "Pronte";
  });
  await act(async () => root.render(<GuideApp />));
  await act(async () => button(sample).click());
  await act(async () => button(sample).click());
  expect(box.querySelector(".gd-receipt a")!.getAttribute("href")).toBe("/play/segreto-1");
  expect(JSON.stringify(seen)).not.toContain("segreto-1");
  vi.unstubAllGlobals();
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

it("l'annuncio della home arriva intero nel campo, non parte da solo e ricaricando non torna", async () => {
  vi.mocked(runNetwork).mockClear();
  const ad = "Cercasi elettricista.\n".repeat(230);
  saveJobAd(ad);
  history.replaceState(null, "", "/guida");
  localStorage.setItem("skillescape.lang", "it");
  const field = () => box.querySelector<HTMLTextAreaElement>('[data-agent-check="input"]')!.value;
  await act(async () => root.render(<StrictMode><GuidePage /></StrictMode>));
  expect(ad.length).toBeGreaterThan(5000);
  expect(field()).toBe(ad);
  expect(location.pathname + location.search).toBe("/guida");
  expect(sessionStorage).toHaveLength(0);
  expect(runNetwork).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  root = createRoot(box);
  await act(async () => root.render(<GuidePage />));
  expect(field()).toBe("");
});

it("il link copiato segue le stanze scelte; se la copia non riesce si vede; senza stanze non c'è", async () => {
  catalog();
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
  vi.stubGlobal("navigator", Object.create(navigator, { clipboard: { value: { writeText } } }));
  await act(async () => root.render(<GuideApp plan="elettricista.a.b.c" />));
  const status = () => box.querySelector(".gd-plan-share [role=status]")!.textContent;
  const checks = [...box.querySelectorAll<HTMLInputElement>(".gd-line input")];
  await act(async () => checks[1].click());
  const calls = callTool.mock.calls.length;
  await act(async () => button("Copia il link").click());
  expect(writeText).toHaveBeenCalledWith(`${location.origin}/guida?plan=elettricista.a.c`);
  expect(status()).toContain("Link copiato");
  expect(callTool.mock.calls).toHaveLength(calls);

  await act(async () => checks[0].click());
  expect(status()).toBe("");
  writeText.mockRejectedValueOnce(new Error("negato"));
  await act(async () => button("Copia il link").click());
  expect(status()).toContain("Copia non riuscita");
  expect(box.querySelector<HTMLInputElement>(".gd-plan-share input")!.value).toBe(`${location.origin}/guida?plan=elettricista.c`);

  await act(async () => checks[2].click());
  expect(button("Copia il link")).toBeUndefined();
  expect(button("Stampa")).toBeUndefined();
  vi.unstubAllGlobals();
});

it("la stampa lascia la sola scheda finché dura, poi la pagina torna com'era", async () => {
  catalog();
  const seen: boolean[] = [];
  vi.stubGlobal("print", () => seen.push(document.documentElement.classList.contains("gd-print")));
  await act(async () => root.render(<GuideApp plan="elettricista.a" />));
  await act(async () => button("Stampa").click());
  window.dispatchEvent(new Event("afterprint"));
  expect(seen).toEqual([true]);
  expect(document.documentElement.classList.contains("gd-print")).toBe(false);
  vi.unstubAllGlobals();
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

it("con l'accesso azienda il piano diventa un gioco, dopo la conferma", async () => {
  catalog();
  const create = vi.fn<typeof fetch>(async (_url, init) => Response.json({ id: "g-9", ...JSON.parse(String(init!.body)) }, { status: 201 }));
  vi.stubGlobal("fetch", create);
  localStorage.setItem("companyToken", "tok");
  await act(async () => root.render(<GuideApp plan="elettricista.a.c" />));
  await act(async () => button("Crea questo gioco").click());
  expect(create).not.toHaveBeenCalled();
  await act(async () => button("Crea il gioco").click());
  expect(create.mock.calls[0][0]).toBe("/api/company/custom-games");
  expect(JSON.parse(String(create.mock.calls[0][1]!.body))).toEqual({ name: "Elettricista, 18 minuti", role: "elettricista", roomIds: ["a", "c"] });
  expect(box.querySelector(".gd-receipt")!.textContent).toContain("Gioco creato: Elettricista, 18 minuti");
  localStorage.removeItem("companyToken");
  vi.unstubAllGlobals();
});

it("toglie email e telefono prima dell'invio e dice che cosa è uscito", async () => {
  vi.mocked(runNetwork).mockClear();
  vi.mocked(runNetwork).mockImplementation(async ({ onTrace }) => {
    onTrace({ type: "sent", origin: "https://altro.example", text: "cerco [email]" });
    return "ok";
  });
  history.replaceState(null, "", "/?lang=it");
  await act(async () => root.render(<GuideApp question="Scrivi a a@b.it o 333 1234567" />));
  await act(async () => box.querySelector<HTMLButtonElement>('[data-agent-check="send"]')!.click());
  expect(vi.mocked(runNetwork).mock.calls[0][0].input).toBe("Scrivi a [email] o [phone]");
  expect(box.textContent).toContain("Tolti prima dell'invio: 1 email, 1 numero di telefono.");
  expect(box.querySelector(".gd-sent")!.textContent).toBe("Uscito da questa pagina:https://altro.example: «cerco [email]»");
});
