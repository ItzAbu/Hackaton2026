// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { Answer, Puzzle } from "../../types/api";
import { PuzzlePanel } from "./PuzzlePanel";
import type { Draft } from "./types";
import { createNav, getAnswer, resumeNav } from "./vr/vrNav";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const base = { id: "p", level: 1, skill: "s", title: "t", prompt: "q", hintsAvailable: 1, hintsUsed: 0, solved: false, attempts: 0 };
const o = (...ids: string[]) => ids.map((id) => ({ id, text: id }));
const code = ["uno", "due"];

const cases: [string, Omit<Puzzle, keyof typeof base>, Draft][] = [
  ["choice", { type: "choice", data: { options: o("a", "b") } }, { selected: "b", answer: { optionId: "b" }, changes: 1 }],
  ["quadro", { type: "choice", data: { options: o("a", "b"), view: "panel" } }, { selected: "b", answer: { optionId: "b" }, changes: 1 }],
  ["ordine", { type: "sequence", data: { items: o("a", "b", "c") } }, { order: ["c", "a", "b"], answer: { order: ["c", "a", "b"] }, changes: 2 }],
  ["numero", { type: "numeric", data: {} }, { text: "1,5", answer: { value: 1.5 }, changes: 1 }],
  ["multimetro", { type: "numeric", data: { view: "multimeter" } }, { text: "12", answer: { value: 12 }, changes: 1 }],
  ["calcolatrice", { type: "numeric", data: { view: "calculator" } }, { text: "7", answer: { value: 7 }, changes: 1 }],
  ["coppie", { type: "match", data: { left: o("a", "b"), right: o("x", "y") } }, { pairs: { a: "y", b: "x" }, answer: { pairs: [["a", "y"], ["b", "x"]] }, changes: 2 }],
  ["fili", { type: "match", data: { left: o("a", "b"), right: o("x", "y"), view: "wiring" } }, { pairs: { a: "y", b: "x" }, answer: { pairs: [["a", "y"], ["b", "x"]] }, changes: 2 }],
  ["riga", { type: "code-fix", data: { code, expects: "line" } }, { marked: 1, lines: code, edited: [], answer: { line: 2 }, changes: 1 }],
  ["riga e testo", { type: "code-fix", data: { code, expects: "line+text" } }, { marked: 1, lines: ["uno", "tre"], edited: [1], answer: { line: 2, text: "tre" }, changes: 1 }],
  ["codice", { type: "code-fix", data: { code, expects: "code" } }, { lines: ["uno", "tre", "4"], answer: { code: ["uno", "tre", "4"] }, changes: 1 }],
  ["impianto", {
    type: "network", data: { system: "electric", materials: [{ id: "blu", label: "Filo blu", color: "#00f", size: 0.02 }], nodes: ["q", "l"].map((id, x) => ({ id, type: id, label: id, x, y: 1, w: 0.4, h: 0.4, terminals: [{ id: "N", label: "N", x: 0, y: 0 }] })) },
  }, { links: [{ from: "q.N", to: "l.N", material: "blu" }], answer: { links: [{ from: "q.N", to: "l.N", material: "blu" }] }, changes: 1 }],
  ["rete", {
    type: "network", data: { system: "lan", materials: [{ id: "cat6", label: "Cavo", color: "#00f", size: 0.02 }], nodes: ["a", "b"].map((id, x) => ({ id, type: "pc", label: id, x, y: 1, w: 0.4, h: 0.4, terminals: [{ id: "lan", label: "Rete", x: 0, y: 0 }], fields: [{ id: "ip", label: "Indirizzo", kind: "ip", value: "" }] })) },
  }, { links: [{ from: "a.lan", to: "b.lan", material: "cat6" }], config: { a: { ip: "10.0.0.1" } }, answer: { links: [{ from: "a.lan", to: "b.lan", material: "cat6" }], config: { a: { ip: "10.0.0.1" } } }, changes: 1 }],
] as never;

async function mount(puzzle: Puzzle, draft: Draft | undefined) {
  Element.prototype.scrollIntoView = () => {};
  const box = document.body.appendChild(document.createElement("div")), root = createRoot(box);
  const s = { draft, sent: [] as Answer[], events: [] as string[] };
  await act(async () => root.render(
    <PuzzlePanel puzzle={puzzle} loadDraft={() => s.draft} saveDraft={(d) => { s.draft = d; }} onClose={() => {}} requestHint={() => Promise.reject(new Error())}
      track={(t) => { s.events.push(t); }} submit={async (a) => { s.sent.push(a); return { correct: false, attempts: 1, puzzleSolved: false, solvedCount: 0, totalPuzzles: 1, roomSolved: false, nextRoomId: null }; }} />,
  ));
  return { s, box, close: () => act(async () => root.unmount()), send: () => act(async () => [...box.querySelectorAll("button")].find((b) => ["Invia", "Prova l'impianto", "Consegna la rete"].includes(b.textContent!))!.click()) };
}

it.each(cases)("%s: la bozza si ritrova nel pannello 2D e nel visore", async (_n, p, draft) => {
  const puzzle = { ...base, ...p } as Puzzle;
  expect(getAnswer(resumeNav(createNav(puzzle), draft))).toEqual(draft.answer);
  const m = await mount(puzzle, draft);
  await m.send();
  expect(m.s.sent).toEqual([draft.answer]);
  // le modifiche contate prima della chiusura partono una volta sola
  expect(m.s.events.filter((e) => e === "answer_change")).toHaveLength(1);
  expect(m.s.draft!.changes).toBe(0);
  await m.close();
});

it("quello che si scrive nel 2D torna uguale alla riapertura", async () => {
  const puzzle = { ...base, type: "code-fix", data: { code, expects: "code" } } as Puzzle;
  const a = await mount(puzzle, undefined);
  const ta = a.box.querySelector("textarea")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(ta, "uno\ncinque");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await a.close();
  const b = await mount(puzzle, a.s.draft);
  expect(b.box.querySelector("textarea")!.value).toBe("uno\ncinque");
  await b.close();
});

it("una risposta a scelta già sbagliata non parte due volte, nemmeno riaprendo", async () => {
  const puzzle = { ...base, type: "choice", data: { options: o("a", "b", "c") } } as Puzzle;
  const m = await mount(puzzle, { selected: "b", answer: { optionId: "b" }, changes: 1 });
  await m.send();
  await m.send();
  expect(m.s.sent).toEqual([{ optionId: "b" }]);
  expect(m.box.textContent).toContain("Hai già provato questa risposta");
  await m.close();
  const again = await mount(puzzle, m.s.draft);
  await again.send();
  expect(again.s.sent).toEqual([]);
  await again.close();
});
