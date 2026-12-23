// Bozza, controlli e stanza finale: soluzioni giuste accettate, sbagliate rifiutate, niente soluzioni al candidato.
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { checkAnswer } from "../answer.js";
import { toPublicRoom } from "../catalog.js";
import { PUZZLES_BY_ID } from "../registry.js";
import type { Room } from "../types.js";
import { compileRoom, DraftError } from "./compile.js";
import { checkDraft, roomDraftSchema, SKILLS, type Activity, type RoomDraft } from "./draft.js";

const ID = "az-cmabcdefghijklmnopqrstuvw";
const base = { title: "Prova di lavoro", prompt: "Leggi bene e rispondi alla domanda.", skill: "controllo", level: 2, hints: ["AIUTO-UNO", "AIUTO-DUE"] };
const act = {
  wiring: { ...base, kind: "wiring", pairs: [{ left: "Filo blu", right: "Neutro" }, { left: "Filo marrone", right: "Fase" }, { left: "Filo giallo-verde", right: "Terra" }] },
  ledger: { ...base, kind: "ledger", pairs: [{ left: "Affitto", right: "Costo" }, { left: "Vendita", right: "Ricavo" }, { left: "Mutuo", right: "Debito" }] },
  panel: { ...base, kind: "panel", options: ["10 A", "16 A", "32 A"], correct: 1 },
  documents: { ...base, kind: "documents", options: ["Fattura", "Preventivo", "Ordine"], correct: 0 },
  choice: { ...base, kind: "choice", options: ["Uno", "Due", "Tre", "Quattro"], correct: 3 },
  multimeter: { ...base, kind: "multimeter", value: 1.2, tolerance: 0.1, unit: "kΩ" },
  calculator: { ...base, kind: "calculator", value: 1300.5, tolerance: 0, unit: "€" },
  procedure: { ...base, kind: "procedure", steps: ["Stacca", "Verifica", "Ripara", "Prova"] },
} satisfies Record<string, Activity>;

const site: RoomDraft = {
  title: "Stanza di prova", environment: "cantiere", timeLimitMin: 10,
  items: [
    { point: "sinistra-fondo", prop: "electrical-panel", activity: act.panel },
    { point: "sinistra-vicino", prop: "junction-box", activity: act.wiring },
    { point: "destra-fondo", prop: "workbench", activity: act.multimeter },
    { point: "destra-vicino", prop: "ladder" },
    { point: "fondo-destra", prop: "blueprint-table", activity: act.documents },
  ],
};
const office: RoomDraft = {
  title: "Ufficio di prova", environment: "ufficio", timeLimitMin: 10,
  items: [
    { point: "sinistra-fondo", prop: "calculator-desk", activity: act.calculator },
    { point: "destra-fondo", prop: "ledger-shelf", activity: act.ledger },
    { point: "destra-vicino", prop: "whiteboard", activity: act.procedure },
    { point: "fondo-destra", prop: "terminal", activity: act.choice },
  ],
};
const withActivity = (a: Activity): RoomDraft => ({ ...office, items: [{ ...office.items[0], activity: a }] });
const errors = (d: RoomDraft) => checkDraft(d).filter((p) => p.level === "error").map((p) => p.path);
const warnings = (d: RoomDraft) => checkDraft(d).filter((p) => p.level === "warning").map((p) => p.path);
const publicRoom = (room: Room) =>
  toPublicRoom(room, { puzzleIds: room.puzzles.map((p) => p.id), states: [], remainingSec: 600, paused: false, pauseLeftSec: 0 });

describe("bozza", () => {
  it("le bozze complete passano, senza problemi", () => {
    for (const d of [site, office]) {
      expect(roomDraftSchema.parse(d)).toEqual(d);
      expect(checkDraft(d)).toEqual([]);
    }
  });

  it("una bozza vuota si salva ma ha errori; campi in più e liste enormi no", () => {
    const empty: RoomDraft = { title: "", environment: "", timeLimitMin: 0, items: [] };
    expect(roomDraftSchema.safeParse(empty).success).toBe(true);
    expect(errors(empty)).toEqual(["title", "timeLimitMin", "environment", "items"]);
    expect(roomDraftSchema.safeParse(withActivity({ ...act.choice, options: [], correct: -1 })).success).toBe(true);
    expect(roomDraftSchema.safeParse({ ...site, role: "x" }).success).toBe(false);
    expect(roomDraftSchema.safeParse(withActivity({ ...act.choice, solution: "a" } as Activity)).success).toBe(false);
    expect(roomDraftSchema.safeParse(withActivity({ ...act.choice, options: Array(9).fill("a") })).success).toBe(false);
    expect(roomDraftSchema.safeParse({ ...site, title: "a".repeat(201) }).success).toBe(false);
  });

  const at = "items.0.activity";
  it.each<[string, Activity, string[]]>([
    ["voci doppie", { ...act.choice, options: ["Uno", " uno ", "Tre"], correct: 0 }, [`${at}.options.1`]],
    ["risposta giusta non indicata", { ...act.choice, correct: -1 }, [`${at}.correct`]],
    ["risposta giusta fuori elenco", { ...act.choice, correct: 4 }, [`${at}.correct`]],
    ["due sole coppie", { ...act.ledger, pairs: act.ledger.pairs.slice(0, 2) }, [`${at}.pairs`]],
    ["seconda colonna doppia", { ...act.ledger, pairs: act.ledger.pairs.map((p) => ({ ...p, right: "Costo" })) }, [`${at}.pairs.1.right`, `${at}.pairs.2.right`]],
    ["tolleranza negativa", { ...act.calculator, tolerance: -1 }, [`${at}.tolerance`]],
    ["tolleranza grande quanto il risultato", { ...act.calculator, value: -5, tolerance: 5 }, [`${at}.tolerance`]],
    ["risultato non ancora scritto", { ...act.calculator, value: null }, [`${at}.value`]],
    ["troppe cifre", { ...act.calculator, value: 1234567890.123 }, [`${at}.value`]],
    ["numero non scrivibile", { ...act.calculator, value: 1e-7 }, [`${at}.value`]],
    ["simboli vietati", { ...act.calculator, prompt: "Quanto fa <b>due</b> più due?" }, [`${at}.prompt`]],
    ["a capo", { ...act.calculator, prompt: "Quanto fa\ndue più due?" }, [`${at}.prompt`]],
    ["competenza sconosciuta", { ...act.calculator, skill: "simpatia" }, [`${at}.skill`]],
    ["aiuto vuoto", { ...act.calculator, hints: [" "] }, [`${at}.hints.0`]],
    ["titolo lungo", { ...act.calculator, title: "a".repeat(41) }, [`${at}.title`]],
  ])("errore: %s", (_name, activity, paths) => expect(errors(withActivity(activity))).toEqual(paths));

  it("passi: minimo 3; multimetro: solo V, A, Ω", () => {
    const on = (activity: Activity): RoomDraft => ({ ...site, items: [{ point: "destra-fondo", prop: "workbench", activity }] });
    expect(errors(on({ ...act.procedure, steps: ["Uno", "Due"] }))).toEqual([`${at}.steps`]);
    expect(errors(on({ ...act.multimeter, unit: "kg" }))).toEqual([`${at}.unit`]);
    expect(errors(on({ ...act.multimeter, unit: "k\u2126" }))).toEqual([]); // simbolo ohm al posto della lettera omega
  });

  it("punti, arredi e attività non ammessi", () => {
    const item = site.items[0];
    expect(errors({ ...site, items: [item, item] })).toEqual(["items.1.point"]);
    expect(errors({ ...site, items: [{ ...item, point: "soffitto" }] })).toEqual(["items.0.point"]);
    expect(errors({ ...site, items: [{ ...item, prop: "desk" }] })).toEqual(["items.0.prop"]);
    expect(errors({ ...site, items: [{ ...item, activity: act.calculator }] })).toEqual(["items.0.activity.kind"]);
    expect(errors({ ...site, items: [{ point: "destra-vicino", prop: "ladder", activity: act.choice }] })).toEqual(["items.0.activity.kind"]);
  });

  it("avvisi che non bloccano: tempo, poche attività, filo senza colore, argomenti delicati", () => {
    expect(warnings({ ...office, timeLimitMin: 3 })).toEqual(["timeLimitMin"]);
    expect(warnings(withActivity(act.calculator))).toEqual(["items"]);
    const wires = { ...act.wiring, pairs: [{ left: "Ritorno", right: "Lampada" }, ...act.wiring.pairs] };
    expect(warnings({ ...site, items: site.items.map((x, i) => (i === 1 ? { ...x, activity: wires } : x)) })).toEqual(["items.1.activity.pairs.0.left"]);
    for (const title of ["Il tuo codice fiscale", "Giorni di malattia", "Hai figli?", "Quale religione", "Partito politico", "Tessera del SINDACATO", "La tua nazionalità"]) {
      expect(warnings({ ...office, title }), title).toEqual(["title"]);
      expect(errors({ ...office, title })).toEqual([]);
    }
    for (const title of ["Politica di reso", "Il treno è partito", "Opinione del cliente"]) expect(checkDraft({ ...office, title }), title).toEqual([]);
  });

  const url = new URL("../../../../web/src/company/format.ts", import.meta.url);
  it.skipIf(!existsSync(url))("le competenze sono quelle del web", async () => {
    const { SKILL_LABEL } = await import(/* @vite-ignore */ url.href);
    expect([...SKILLS].sort()).toEqual(Object.keys(SKILL_LABEL).sort());
  });
});

describe("stanza", () => {
  const added: string[] = [];
  afterEach(() => added.splice(0).forEach((id) => PUZZLES_BY_ID.delete(id)));
  /** answer.ts cerca gli enigmi nell'indice: la stanza ci entra solo per la durata del test. */
  const compiled = (draft: RoomDraft) => {
    const room = compileRoom(draft, ID);
    for (const p of room.puzzles) { PUZZLES_BY_ID.set(p.id, p); added.push(p.id); }
    return room;
  };
  const idOf = (list: unknown, text: string) => (list as { id: string; text: string }[]).find((x) => x.text === text)!.id;

  it("ogni attività: giusta accettata, sbagliata rifiutata", () => {
    const tested = new Set<string>();
    for (const draft of [site, office]) {
      const room = compiled(draft);
      draft.items.flatMap((x) => x.activity ?? []).forEach((a, i) => {
        const { id, data } = room.puzzles[i];
        const right: unknown[] = [], wrong: unknown[] = [];
        if ("pairs" in a) {
          const pairs = a.pairs.map((p) => [idOf(data.left, p.left), idOf(data.right, p.right)]);
          right.push({ pairs });
          wrong.push({ pairs: pairs.map((p, k) => [p[0], pairs[(k + 1) % pairs.length][1]]) }, { pairs: pairs.slice(1) });
        } else if ("options" in a) {
          a.options.forEach((o, k) => (k === a.correct ? right : wrong).push({ optionId: idOf(data.options, o) }));
        } else if ("steps" in a) {
          const order = a.steps.map((s) => idOf(data.items, s));
          right.push({ order });
          wrong.push({ order: [...order].reverse() }, { order: (data.items as { id: string }[]).map((x) => x.id) });
        } else if ("value" in a) {
          const t = a.tolerance, value = a.value!;
          right.push({ value }, ...(t ? [{ value: 1.3 }, { value: 1.1 }] : []));
          wrong.push({ value: value + t + 0.01 }, { value: value - t - 0.01 }, { value: -value });
        }
        for (const x of right) expect(checkAnswer(id, x), `${a.kind} ${JSON.stringify(x)}`).toBe(true);
        for (const x of wrong) expect(checkAnswer(id, x), `${a.kind} ${JSON.stringify(x)}`).toBe(false);
        tested.add(a.kind);
      });
    }
    expect([...tested].sort()).toEqual(Object.keys(act).sort());
  });

  it("la vista del candidato ha solo i campi previsti: niente soluzioni, aiuti o indice giusto", () => {
    const dataKeys: Record<string, string[]> = { match: ["left", "right", "view"], choice: ["options", "view"], numeric: ["unit", "view"], sequence: ["items", "view"] };
    for (const draft of [site, office]) {
      const room = publicRoom(compileRoom(draft, ID));
      const json = JSON.stringify(room);
      for (const word of ["solution", "correct", "tolerance", "\"hints\"", "AIUTO", "accepted", "expectedSec", "points", "1300.5"]) expect(json).not.toContain(word);
      for (const p of room.puzzles) {
        expect(Object.keys(p).sort()).toEqual(["attempts", "data", "hintsAvailable", "hintsUsed", "id", "level", "prompt", "skill", "solved", "title", "type"]);
        for (const k of Object.keys(p.data)) expect(dataKeys[p.type]).toContain(k);
        for (const v of Object.values(p.data)) if (Array.isArray(v)) for (const x of v) expect(Object.keys(x)).toEqual(["id", "text"]);
      }
      expect(room.scene.props.filter((p) => p.puzzleId).map((p) => p.puzzleId)).toEqual(room.puzzles.map((p) => p.id));
      expect(room.scene.props.at(-1)).toMatchObject({ type: "door", locked: true });
    }
  });

  it("ordine stabile, mai quello originale in ordini e coppie; la posizione giusta cambia da stanza a stanza", () => {
    expect(compileRoom(office, ID)).toEqual(compileRoom(structuredClone(office), ID));
    const positions = new Set<number>();
    for (let n = 0; n < 60; n++) {
      const [, ledger, procedure, choice] = compileRoom(office, `az-prova${n}`).puzzles;
      const texts = (x: unknown) => (x as { text: string }[]).map((o) => o.text);
      expect(texts(procedure.data.items)).not.toEqual(act.procedure.steps);
      const rows = texts(ledger.data.left).map((l, i) => `${l}|${texts(ledger.data.right)[i]}`);
      expect(rows).not.toEqual(act.ledger.pairs.map((p) => `${p.left}|${p.right}`));
      positions.add(texts(choice.data.options).indexOf("Quattro"));
    }
    expect([...positions].sort()).toEqual([0, 1, 2, 3]);
  });

  it("dati della stanza, id entro 40 caratteri, aiuti da 0 a 2", () => {
    const room = compileRoom({ ...site, items: site.items.map((x, i) => (i ? x : { ...x, activity: { ...act.panel, level: 4, hints: [] } })) }, ID);
    expect(room).toMatchObject({ id: ID, role: "personalizzato", level: 4, timeLimitSec: 600, skills: ["controllo"], scene: { layout: "cantiere-openspace" } });
    expect(room.puzzles.map((p) => p.id)).toEqual([1, 2, 3, 4].map((n) => `${ID}-p${n}`));
    expect(room.puzzles.every((p) => p.id.length <= 40)).toBe(true);
    expect(room.puzzles.map((p) => p.hints.length)).toEqual([0, 2, 2, 2]);
  });

  it("rifiuta bozze con errori e id non validi", () => {
    expect(() => compileRoom({ ...site, title: "" }, ID)).toThrow(DraftError);
    for (const id of ["el-1", "az-", "az-Àb", `az-${"a".repeat(35)}`]) expect(() => compileRoom(site, id)).toThrow("Id di stanza");
  });
});
