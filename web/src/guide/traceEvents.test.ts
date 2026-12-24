import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { TraceEvent } from "../agentic/types";
import { AskDialog } from "./Dialogs";
import { planLine, readPlan } from "./Plan";
import { addEvent, describeEvent, liveSteps } from "./traceEvents";

test("la traccia dice le chiavi di sly_data passate e il codice degli errori", () => {
  expect(describeEvent({ type: "sly_data", network: "sly_probe", origin: "http://x.test", keys: [] })).toContain("nessuno");
  expect(describeEvent({ type: "error", code: "COMPOSITION_CYCLE", message: "loop_a" })).toBe("Errore COMPOSITION_CYCLE: loop_a");
});

test("lo stesso errore non compare due volte", () => {
  const e = { type: "error", code: "ORIGIN_DENIED", message: "x" } as const;
  expect(addEvent([e], { ...e })).toHaveLength(1);
  expect(addEvent([e], { ...e, message: "y" })).toHaveLength(2);
});

test("conferma e ricevuta mostrano indirizzo e identificativo", () => {
  const args = { name: "Selezione maggio", role: "elettricista", roomIds: ["a", "b"] };
  const req = { action: "create_game", method: "POST", url: "https://noi.example/api/x", args, requestId: "req-1" };
  const html = renderToStaticMarkup(createElement(AskDialog, { ask: { id: 1, kind: "confirm", req, answer: () => {} } }));
  // Fuori dai dettagli tecnici la domanda è a parole
  const [plain, technical] = html.split("<details>");
  expect(plain).toContain("Creo il gioco «Selezione maggio» con 2 stanze?");
  expect(plain).not.toMatch(/create_game|https:|req-1/);
  expect(technical).toContain(">Crea il gioco</button>");
  expect(html).toContain("POST https://noi.example/api/x");
  expect(html).toContain("req-1");
  expect(describeEvent({ type: "receipt", action: "create_game", requestId: "req-1", receipt: null })).toContain("req-1");
});

test("la conferma della prova dice a parole che cosa succede", () => {
  const req = { action: "start_practice", method: "POST", url: "https://noi.example/api/demo", args: { role: "elettricista" }, requestId: "req-1" };
  const html = renderToStaticMarkup(createElement(AskDialog, { ask: { id: 1, kind: "confirm", req, answer: () => {} }, roleTitle: () => "Elettricista", practiceMinutes: () => 14 }));
  const plain = html.split("<details>")[0];
  for (const text of ["gioco Elettricista?", "due stanze di prova sempre uguali, 14 minuti al massimo", "Non sono quelle del piano", "Nessuna azienda", "dopo un giorno"]) expect(plain).toContain(text);
});

test("una lettura dal ponte di un altro sito non sembra il nostro catalogo", () => {
  const e: TraceEvent = { type: "tool", name: "plan_assessment", kind: "bridge", target: "https://x.test/b.html" };
  expect(liveSteps([e])).toEqual(["Usa lo strumento plan_assessment"]);
  expect(describeEvent(e)).toBe("Legge i dati dell'altro sito con plan_assessment (https://x.test/b.html)");
});

test("i passi dal vivo dicono chi fa cosa", () => {
  const events: TraceEvent[] = [
    { type: "router", label: "router del sito" },
    { type: "agent", name: "guide", network: "skillescape_guide", depth: 0 },
    { type: "tool", name: "assessment_planner", kind: "agent" },
    { type: "agent", name: "assessment_planner", network: "skillescape_guide", depth: 0 },
    { type: "origin", origin: "https://noi.example", purpose: "leggere i dati che pubblica per gli agenti" },
    { type: "tool", name: "plan_assessment", kind: "mcp", target: "/api/agentic/mcp" },
  ];
  expect(liveSteps(events)).toEqual([
    "La guida legge la domanda",
    "La guida passa la richiesta a chi prepara i piani",
    "Sceglie le stanze dal catalogo",
  ]);
  expect(liveSteps(events, "en")[2]).toBe("Picks the rooms from the catalog");
});

test("il piano si legge solo con tutti i dati; al modello va una riga", () => {
  const room = { id: "a", title: "A", titleEn: "A", level: 1, minutes: 6, skills: ["logica"], skillsEn: ["Logic"] };
  const plan = (rooms: unknown[], extra = {}) => readPlan(JSON.stringify({ role: "x", title: "X", titleEn: "X", rooms, ...extra }));
  const ok = plan([{ ...room, extra: 1 }], { covered: ["logica"], coveredEn: ["Logic"], notCovered: ["reti"], notCoveredEn: ["Networks"] })!;
  expect(ok).toMatchObject({ chosen: ["a"], asked: [{ id: "logica", en: "Logic" }, { id: "reti", en: "Networks" }] });
  expect(planLine(ok)).toBe("Plan on the page: role x; rooms a; 6 minutes; asked but not measured: reti.");
  expect(planLine({ ...ok, chosen: [] })).toBe("Plan on the page: role x; rooms none; 0 minutes; asked but not measured: logica, reti.");
  for (const bad of [{ minutes: undefined }, { minutes: "6" }, { minutes: -1 }, { minutes: 1e9 }, { title: null }, { titleEn: 1 }, { level: 1.5 }, { skills: [1] }, { skills: "x" }, { skillsEn: [] }])
    expect(plan([room, { ...room, ...bad }]), JSON.stringify(bad)).toBeNull();
  expect(plan([room], { covered: [1] })).toBeNull();
  for (const text of ["", "null", "[]", "Ecco le stanze", '{"role":"x","rooms":[]}', '{"role":"x","title":"X","titleEn":"X","rooms":[null]}']) expect(readPlan(text), text).toBeNull();
});

test("il consenso mostra tra virgolette il testo che partirà", () => {
  const req = { origin: "https://altro.example", purpose: "use its agents to answer", request: "Cerco un elettricista" };
  const html = renderToStaticMarkup(createElement(AskDialog, { ask: { id: 1, kind: "consent", req, answer: () => {} } }));
  expect(html).toContain("«Cerco un elettricista»");
  expect(html).toContain("usare i suoi agenti per rispondere");
});

test("la traccia inglese non ha testo italiano", () => {
  const events: TraceEvent[] = [
    { type: "router", label: "router del sito" },
    { type: "origin", origin: "https://a.test", purpose: "read the data it publishes for agents" },
    { type: "sent", origin: "https://a.test", text: "hello" },
    { type: "error", code: "CONSENT_REFUSED", message: "Consent refused for https://a.test" },
    { type: "error", code: "LLM_ERROR", message: "Il modello ha risposto 500" },
  ];
  expect(events.map((e) => describeEvent(e, "en")).join(" ")).not.toMatch(/router del|modello|risposto|Consenso|leggere/);
  expect(describeEvent(events[3], "it")).toBe("Errore CONSENT_REFUSED: Consenso rifiutato per https://a.test");
});
