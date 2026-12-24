// @vitest-environment jsdom
// Versione 4 nell'area aziende: decisione, richieste, registro degli accessi, tempo in più.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DetailPage } from "./DetailPage";
import { ListPage } from "./ListPage";
import { matchesDecision } from "./followUp";
import type { CandidateDetail, CandidateListItem } from "./types";

type Candidate = CandidateDetail["candidate"];
const AT = "2026-12-23T10:00:00Z";
const person = (more: Partial<Candidate> = {}): Candidate => ({
  id: "a", name: "Anna", email: "anna@example.com", status: "finished", createdAt: AT, role: "elettricista", decision: null, requests: [], extraTimePct: 0, ...more,
});
const detail = (c: Candidate): CandidateDetail => ({
  candidate: c, puzzles: null, metrics: null, timeline: null, score: c.status === "finished" ? { total: 5, max: 10, bySkill: [] } : null,
  session: c.status === "finished" ? { startedAt: AT, finishedAt: AT, durationSec: 60, timeLimitSec: 3000, endReason: null, consentVersion: "v", device: null } : null,
});
const row = (more: Partial<CandidateListItem>): CandidateListItem => ({
  id: "a", name: "Anna", email: "anna@example.com", status: "finished", createdAt: AT, startedAt: AT, finishedAt: AT, durationSec: 60,
  solvedCount: 1, totalPuzzles: 2, score: { total: 5, max: 10 }, decision: null, requests: [], extraTimePct: 0, ...more,
});

let root: Root, box: HTMLElement, calls: [string, string, unknown][];
let current: Candidate, rows: CandidateListItem[], fail: number | null;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  calls = []; rows = []; fail = null; current = person();
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined;
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    if (method !== "GET" || url.endsWith("/access")) calls.push([method, url, body]);
    if (fail && method !== "GET") return json({ error: "conflict", message: "La prova non è conclusa" }, fail);
    if (method === "PUT") return json({ decision: { ...body, decidedBy: "hr@acme.it", decidedAt: AT } });
    if (method === "DELETE") return new Response(null, { status: 204 });
    if (url.endsWith("/requests/review/close")) return json({ request: { kind: "review", status: "done", createdAt: AT, closedAt: AT } });
    if (url.endsWith("/access")) return json({ entries: [{ actor: "hr@acme.it", action: "view", at: AT }] });
    if (method === "PATCH" || method === "POST") return json({ ...current, ...body, inviteUrl: "https://x/play/1", expiresAt: "2099-01-01T10:00:00Z", roomsTotal: 5, timeSec: 3750 });
    if (url === "/api/candidates") return json({ candidates: rows });
    if (url === "/api/company/games") return json({ games: [{ id: "elettricista", title: "Elettricista", rooms: [] }] });
    if (url === "/api/company/custom-games") return json({ games: [] });
    if (url === "/api/candidates/a") return json(detail(current));
    return json({ error: "not_found", message: "Non trovato" }, 404);
  });
  history.replaceState(null, "", "/company/candidates");
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.unstubAllGlobals();
});

const show = async (node: ReactNode) => {
  await act(async () => root.render(node));
  await act(async () => {});
};
const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent!.startsWith(label));
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click());
  await act(async () => {});
};
const type = async (el: HTMLTextAreaElement | HTMLSelectElement | HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el) as object, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
const labelled = <T extends Element>(text: string, tag: string) =>
  [...box.querySelectorAll("label")].find((l) => l.textContent!.startsWith(text))!.querySelector<T>(tag)!;

it("decisione: nessun esito già scelto, motivo obbligatorio, poi chi e quando", async () => {
  await show(<DetailPage id="a" />);
  await click(button("Decisione")!); // la scheda: chiusa non può ricevere il fuoco
  const radios = [...box.querySelectorAll<HTMLInputElement>("input[name=co-outcome]")];
  expect(radios.map((r) => r.checked)).toEqual([false, false, false]);
  await click(radios[0]);
  const submit = () => act(async () => { box.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  await type(labelled<HTMLTextAreaElement>("Motivo", "textarea"), "  a ");
  await submit();
  expect(box.querySelector("[role=alert]")!.textContent).toContain("Scrivi il motivo");
  expect(calls).toEqual([]);
  await type(labelled<HTMLTextAreaElement>("Motivo", "textarea"), " Ottima diagnosi ");
  await submit();
  expect(calls).toEqual([["PUT", "/api/candidates/a/decision", { outcome: "advance", reason: "Ottima diagnosi" }]]);
  expect(box.querySelector("#co-panel-decision")!.textContent).toContain("hr@acme.it");
  expect(document.activeElement!.textContent).toBe("Decisione salvata.");
  await click(button("Togli la decisione")!);
  expect(calls[1].slice(0, 2)).toEqual(["DELETE", "/api/candidates/a/decision"]);
  expect(box.querySelectorAll("input[name=co-outcome]:checked")).toHaveLength(0);
});

it("decisione: l'errore del server si legge e quello che è scritto resta", async () => {
  current = person({ decision: { outcome: "hold", reason: "Da risentire", decidedBy: "hr@acme.it", decidedAt: AT } });
  fail = 409;
  await show(<DetailPage id="a" />);
  await click(button("Modifica")!);
  await click(button("Salva la decisione")!);
  expect(box.querySelector("[role=alert]")!.textContent).toBe("La prova non è conclusa");
  expect(labelled<HTMLTextAreaElement>("Motivo", "textarea").value).toBe("Da risentire");
});

it("richieste: revisione segnata come fatta, cancellazione con lo stesso comando della pagina", async () => {
  current = person({ requests: [{ kind: "review", status: "open", createdAt: AT, closedAt: null }, { kind: "deletion", status: "open", createdAt: AT, closedAt: null }] });
  await show(<DetailPage id="a" />);
  await click(button("Segna come fatta")!);
  expect(calls[0].slice(0, 2)).toEqual(["POST", "/api/candidates/a/requests/review/close"]);
  expect(box.textContent).toContain("Revisione chiesta il 23 dic, fatta il 23 dic");
  expect(button("Segna come fatta")).toBeUndefined();
  await click(button("Cancella tutti i dati di Anna") ?? box.querySelector("[aria-labelledby=co-h-requests] .co-btn-danger")!);
  expect(calls[1].slice(0, 2)).toEqual(["DELETE", "/api/candidates/a"]);
});

it("registro degli accessi: si carica solo quando si apre", async () => {
  await show(<DetailPage id="a" />);
  expect(calls).toEqual([]);
  const log = [...box.querySelectorAll("details")].find((d) => d.textContent!.startsWith("Chi ha visto"))!;
  await act(async () => { log.open = true; log.dispatchEvent(new Event("toggle")); });
  await act(async () => { await new Promise((r) => setTimeout(r)); });
  expect(calls).toEqual([["GET", "/api/candidates/a/access", undefined]]);
  expect(log.textContent).toContain("hr@acme.it ha aperto il dettaglio");
});

it("tempo in più: si cambia prima dell'inizio, poi si legge accanto al punteggio", async () => {
  current = person({ status: "invited", inviteUrl: "https://x/play/1" });
  await show(<DetailPage id="a" />);
  await type(labelled<HTMLSelectElement>("Tempo in più", "select"), "25");
  await click(button("Salva il tempo")!);
  expect(calls).toEqual([["PATCH", "/api/candidates/a", { extraTimePct: 25 }]]);
  current = person({ extraTimePct: 50 });
  await show(<DetailPage key="2" id="a" />);
  expect(box.querySelector("[aria-labelledby=co-h-score]")!.textContent).toContain("+50% di tempo");
});

it("server precedente: né decisione né registro né tempo in più, e la pagina resta intera", async () => {
  current = person({ decision: undefined, requests: undefined, extraTimePct: undefined });
  await show(<DetailPage id="a" />);
  expect(button("Decisione")).toBeUndefined();
  expect(box.textContent).not.toContain("Chi ha visto questi dati");
  expect(box.textContent).toContain("Punteggio");
  rows = [row({ decision: undefined, requests: undefined, extraTimePct: undefined })];
  await show(<ListPage />);
  expect([...box.querySelectorAll(".co-toolbar label")].map((l) => l.textContent)).toHaveLength(4);
});

it("elenco: filtri per decisione e richieste dall'indirizzo, con i segni nella riga", async () => {
  rows = [
    row({ id: "a", name: "Anna", decision: "advance", extraTimePct: 25, requests: [{ kind: "review", status: "open", createdAt: AT, closedAt: null }] }),
    row({ id: "b", name: "Bruno" }),
  ];
  history.replaceState(null, "", "/company/candidates?richieste=open");
  await show(<ListPage />);
  const names = () => [...box.querySelectorAll("tbody strong")].map((s) => s.textContent);
  expect(names()).toEqual(["Anna"]);
  expect(box.querySelector("tbody")!.textContent).toMatch(/Richiesta aperta: revisione.*Decisione: avanti.*\+25% di tempo/);
  await type(labelled<HTMLSelectElement>("Richieste", "select"), "all");
  await type(labelled<HTMLSelectElement>("Decisione", "select"), "none");
  expect(names()).toEqual(["Bruno"]);
  expect(location.search).toBe("?decisione=none");
});

it("nuovo invito: il tempo scelto parte con la richiesta e non resta per il candidato dopo", async () => {
  history.replaceState(null, "", "/company/candidates?new=1");
  await show(<ListPage />);
  const extra = () => labelled<HTMLSelectElement>("Tempo in più", "select");
  await type(labelled<HTMLInputElement>("Nome", "input"), "Anna");
  await type(labelled<HTMLInputElement>("Email", "input"), "anna@example.com");
  await type(extra(), "50");
  await click(button("Crea invito")!);
  expect(calls[0]).toEqual(["POST", "/api/candidates", { name: "Anna", email: "anna@example.com", role: "elettricista", extraTimePct: 50 }]);
  expect(extra().value).toBe("0");
});

it("da decidere: solo prove finite senza esito", () => {
  expect(matchesDecision(row({}), "none")).toBe(true);
  expect(matchesDecision(row({ status: "playing" }), "none")).toBe(false);
  expect(matchesDecision(row({ decision: "hold" }), "none")).toBe(false);
  expect(matchesDecision(row({ decision: "hold" }), "hold")).toBe(true);
});
