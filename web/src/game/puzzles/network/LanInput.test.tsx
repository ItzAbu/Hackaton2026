// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { Answer, NetworkData, Puzzle } from "../../../types/api";
import { mockSecrets } from "../../../services/mock/mockCatalog";
import { validateLinks } from "../../../services/mock/mockCheck";
import { sistemistaCatalog } from "../../../services/mock/sistemista/catalog";
import { PuzzlePanel } from "../PuzzlePanel";
import type { Draft } from "../types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = () => {};

const puzzle = sistemistaCatalog[0].pool[0] as unknown as Puzzle;
const { check, solutionFor } = mockSecrets[puzzle.id];
let root: Root, box: HTMLElement, draft: Draft | undefined;
const submit = vi.fn(async (a: Answer) => ({ correct: check(a), attempts: 1, puzzleSolved: false, solvedCount: 0, totalPuzzles: 1, roomSolved: false, nextRoomId: null }));

const open = () => {
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  return act(async () => root.render(<PuzzlePanel puzzle={puzzle} loadDraft={() => draft} saveDraft={(d) => { draft = d; }} onClose={() => {}} requestHint={() => Promise.reject(new Error())} track={() => {}} submit={submit} />));
};
const close = async () => { await act(async () => root.unmount()); box.remove(); };
afterEach(async () => { await close(); draft = undefined; submit.mockClear(); });

const button = (name: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent)!.startsWith(name))!;
const click = (name: string) => act(async () => button(name).click());
const field = (label: string) => [...box.querySelectorAll("label")].find((l) => l.textContent!.startsWith(label))!.control as HTMLInputElement | HTMLSelectElement;
const write = (label: string, value: string) => act(async () => {
  const el = field(label), select = el instanceof HTMLSelectElement;
  el.focus();
  Object.getOwnPropertyDescriptor((select ? HTMLSelectElement : HTMLInputElement).prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(select ? "change" : "input", { bubbles: true }));
});
const says = () => box.querySelector(".nb-says")!.textContent;

it("si collega, si configura, si prova e si consegna; riaprendo si ritrova tutto", async () => {
  await open();
  await click("Prova tutte le richieste");
  expect(box.textContent).toContain("Richieste rispettate: 0 di 3");
  await click("Cavo in fibra"); await click("Arrivo fibra Uscita"); await click("Router WAN");
  await click("Cavo di rete"); await click("Router LAN 1"); await click("Switch Porta 1");
  await click("Switch Porta 1"); expect(says()).toContain("Questa porta è già occupata.");
  await click("Switch Porta 2"); await click("Router LAN 1"); expect(says()).toContain("Questa porta è già occupata.");
  await click("PC amministrazione Porta"); await click("Switch Porta 3"); await click("PC magazzino Porta");
  expect(draft!.links).toHaveLength(4);
  // cambiata la rete, gli esiti di prima spariscono
  expect(box.textContent).not.toContain("Richieste rispettate");

  // apparato già configurato: si legge e basta
  await click("Configura PC amministrazione, 192.168.1.10/24");
  expect(field("Gateway")).toHaveProperty("readOnly", true);
  expect(box.querySelector(".nb-card")!.textContent).toContain("Già configurato");

  await click("Configura Router");
  await write("LAN 1: indirizzo", "192.168.1");
  expect(box.querySelector(".nb-err")).toBeNull();
  // Invio nel campo chiude la scrittura e non consegna
  await act(async () => field("LAN 1: indirizzo").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(box.querySelector(".nb-err")!.textContent).toBe("Scrivi un indirizzo come 192.168.1.10");
  expect(submit).not.toHaveBeenCalled();
  expect(button("Consegna la rete").disabled).toBe(true);
  await write("LAN 1: indirizzo", "192,168.1.1");
  await write("LAN 1: maschera", "26"); await write("LAN 1: maschera", "24");
  await write("LAN 1: server", "si");
  expect(button("Configura Router, LAN 1: 192.168.1.1/24")).toBeTruthy();

  await write("Ping da", "b"); await write("a", "i"); await click("Ping");
  expect(box.querySelector(".nb-term")!.textContent).toContain("Risposta da Arrivo fibra");
  await click("Prova tutte le richieste");
  expect(box.textContent).toContain("Richieste rispettate: 3 di 3");
  expect(submit).not.toHaveBeenCalled();

  await close();
  await open();
  expect(box.querySelectorAll(".nb-list li")).toHaveLength(4);
  await click("Consegna la rete");
  expect((submit.mock.calls[0][0] as { config: object }).config).toEqual({ r: { "ip.lan1": "192.168.1.1", "prefix.lan1": "24", "dhcp.lan1": "si" } });
  expect(check(submit.mock.calls[0][0])).toBe(true);
});

it("il ping racconta il sintomo; da un apparato toccato sulla parete si apre la sua scheda", async () => {
  const links = [{ from: "a.lan", to: "s.1", material: "telefono" }];
  draft = { answer: { links }, changes: 0, links, device: "s" };
  await open();
  expect(field("Apparato")).toHaveProperty("value", "s");
  expect(box.querySelectorAll(".nb-ports input")).toHaveLength(8);
  await write("a", "i");
  for (const [from, text] of [["a", "la porta è spenta"], ["b", "cavo di rete scollegato"]]) {
    await write("Ping da", from); await click("Ping");
    expect(box.querySelector(".nb-term")!.textContent).toContain(text);
  }
});

it("il server finto rifiuta due cavi nella stessa porta e una rete incompleta", () => {
  const { links, config } = solutionFor() as Extract<Answer, { links: unknown }>;
  expect(check({ links, config })).toBe(true);
  expect(check({ links })).toBe(false);
  expect(() => validateLinks(puzzle.data as NetworkData, links)).not.toThrow();
  expect(() => validateLinks(puzzle.data as NetworkData, [...links, { from: "s.1", to: "s.8", material: "cat6" }])).toThrow();
});
