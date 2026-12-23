// Contenuti del gioco per idraulici: conti rifatti dai testi, limiti di lunghezza, aiuti, estrazione, nessuna soluzione al client.
// network/enabled.test.ts rilancia queste prove con gli impianti accesi.
import { describe, expect, it } from "vitest";
import { checkAnswer, getHints, pickPuzzleIds, roleRoomIds, toPublicRoom } from "../catalog.js";
import { NETWORK_ENABLED } from "../network/enabled.js";
import { solvedLinks } from "../network/check.js";
import { ALL_ROOMS } from "../registry.js";
import type { Puzzle } from "../types.js";
import { ROLE_IDRAULICO_ROOMS as ROOMS } from "./rooms.js";

const isIdraulico = (r: { role?: string }) => r.role === "idraulico";
const demo = ALL_ROOMS.filter((r) => isIdraulico(r) && r.game);
const all = ROOMS.flatMap((r) => r.puzzles);
const texts = [...all, ...demo.flatMap((r) => r.puzzles)];
const get = (id: string) => texts.find((p) => p.id === id)! as any;
const optionTexts = (id: string): string[] => get(id).data.options.map((o: any) => o.text);
const rightText = (id: string): string => get(id).data.options.find((o: any) => o.id === get(id).solution.optionId).text;
const isPractical = (p: Puzzle) => p.data.view !== undefined;
const networks = (ps: Puzzle[]) => ps.filter((p) => p.type === "network").length;

describe("ruolo idraulico: catalogo", () => {
  it("5 stanze, tempi e numero di enigmi come l'elettricista, un posto per ogni enigma estratto", () => {
    expect(ROOMS.map((r) => [r.id, r.level, r.timeLimitSec, r.pick])).toEqual([
      ["id-apprendista", 1, 360, 3], ["id-aiuto", 2, 480, 3], ["id-qualificato", 3, 600, 4], ["id-specializzato", 4, 720, 4], ["id-responsabile", 5, 840, 4],
    ]);
    expect(roleRoomIds("idraulico")).toEqual(ROOMS.map((r) => r.id));
    expect(ROOMS.map((r) => networks(r.puzzles))).toEqual(NETWORK_ENABLED ? [2, 3, 3, 3, 2] : [0, 0, 0, 0, 0]);
    const viewOfType: Record<string, string> = { match: "ledger", choice: "documents", numeric: "calculator", sequence: "procedure" };
    for (const r of [...ROOMS, ...demo]) {
      const onProps = (r.pick ?? r.puzzles.length) - Math.min(networks(r.puzzles), 1);
      expect(r.scene.props.filter((p) => p.slot && p.type !== "install-wall").length, r.id).toBeGreaterThanOrEqual(onProps);
      expect(r.scene.props.some((p) => p.type === "install-wall"), r.id).toBe(networks(r.puzzles) > 0);
      for (const p of r.puzzles) {
        expect(p.level, p.id).toBe(r.level);
        if (isPractical(p)) expect(p.data.view, p.id).toBe(viewOfType[p.type]);
      }
    }
  });

  it("ogni enigma accetta la propria soluzione", () => {
    for (const p of texts) {
      const s = p.solution as any;
      expect(checkAnswer(p.id, "nets" in s ? { links: solvedLinks(s) } : "tolerance" in s ? { value: s.value } : s), p.id).toBe(true);
    }
  });

  it("estrazione: numero giusto, almeno una pratica e una teorica, un impianto solo se sono accesi", () => {
    for (const r of ROOMS) for (let n = 0; n < 200; n++) {
      const ps = pickPuzzleIds(r.id, Math.random).map(get);
      expect(new Set(ps).size).toBe(r.pick);
      expect(networks(ps)).toBe(NETWORK_ENABLED ? 1 : 0);
      const others = ps.filter((p) => p.type !== "network");
      expect(others.some(isPractical) && others.some((p) => !isPractical(p))).toBe(true);
    }
  });

  it("titoli, testi e aiuti nei limiti e mai uguali a quelli di altri giochi", () => {
    const used = new Set(ALL_ROOMS.filter((r) => !isIdraulico(r)).flatMap((r) => r.puzzles.flatMap((p) => [p.title, p.prompt])));
    expect(new Set(texts.flatMap((p) => [p.id, p.title, p.prompt])).size).toBe(texts.length * 3);
    for (const p of texts) {
      expect(p.title.length, p.id).toBeLessThanOrEqual(40);
      expect(p.prompt.length, p.id).toBeLessThanOrEqual(330);
      for (const h of p.hints) expect(h.length, p.id).toBeLessThanOrEqual(120);
      for (const t of [p.title, p.prompt]) expect(used.has(t), t).toBe(false);
    }
  });

  it("la stanza pubblica non contiene soluzioni, aiuti o campi del server", () => {
    for (const r of [...ROOMS, ...demo]) {
      const json = JSON.stringify(toPublicRoom(r, { puzzleIds: r.puzzles.map((p) => p.id), language: null, remainingSec: 1, paused: false, pauseLeftSec: 0, states: [] }));
      for (const key of ["solution", "hints", "expectedSec", "points", "slot", "tolerance", "nets", "groups", "links"]) expect(json).not.toContain(`"${key}"`);
      for (const p of r.puzzles) for (const h of getHints(p.id)) expect(json).not.toContain(h);
    }
  });

  it("gli aiuti non contengono la risposta e la lunghezza non la rivela", () => {
    for (const p of texts) {
      const answer = p.type === "numeric" ? String((p.solution as any).value) : p.type === "choice" ? rightText(p.id) : null;
      if (answer) for (const h of p.hints) expect(` ${h.split(/[\s,;:.]+/).join(" ")} `, p.id).not.toContain(` ${answer} `);
    }
    const choices = all.filter((p) => p.type === "choice");
    const extreme = (sign: number) => choices.filter((p) => optionTexts(p.id).every((t) => t === rightText(p.id) || sign * (rightText(p.id).length - t.length) > 0)).map((p) => p.id);
    expect(extreme(1).length, `più lunghe: ${extreme(1)}`).toBeLessThanOrEqual(choices.length / 3);
    expect(extreme(-1).length, `più corte: ${extreme(-1)}`).toBeLessThanOrEqual(choices.length / 3);
  });
});

describe("ruolo idraulico: conti e condizioni", () => {
  // Rifatti dai dati dei testi, senza guardare le soluzioni.
  const expected: Record<string, number> = {
    "id-1-05": 400 - 3 * 120,
    "id-2-05": 1.5 * 4,
    "id-2-09": 2 * 24,
    "id-3-06": 4.5 - 15 * 0.1,
    "id-4-05": ((1200 / 100) * 0.5) / 2,
    "id-4-07": 8 * 0.025 * (65 - 15),
    "id-5-05": Math.ceil((46 * 1.1) / 25),
    "id-5-10": 3 * 2 + 1,
    "demo-id-1": 130 + 90,
    "demo-id-5": 135 / 9,
  };

  it("ogni numerico ha il suo conto e il risultato giusto", () => {
    expect(texts.filter((p) => p.type === "numeric").map((p) => p.id).sort()).toEqual(Object.keys(expected).sort());
    for (const [id, value] of Object.entries(expected)) expect(get(id).solution.value, id).toBeCloseTo(value, 6);
  });

  const only = (id: string, ok: (text: string) => boolean) => expect(optionTexts(id).filter(ok), id).toEqual([rightText(id)]);
  const decimals = (t: string) => [...t.matchAll(/\d+(?:,\d+)?/g)].map((m) => Number(m[0].replace(",", ".")));

  it("tabelle e documenti: una sola scelta coincide con i dati del testo", () => {
    only("id-3-05", (t) => { const [start, end] = decimals(t); return start! - end! > 0.2; });
    const flow: Record<number, number> = { 16: 10, 20: 20, 26: 35, 32: 60 };
    const smallest = Math.min(...Object.keys(flow).map(Number).filter((d) => flow[d]! >= 2 * 9 + 6));
    only("id-3-09", (t) => decimals(t)[0] === smallest);
    const quote = [30 * 4, 12 * 5, 10 * 35];
    only("id-5-04", (t) => decimals(t).join() === [...quote, quote.reduce((a, b) => a + b)].join());
  });
});
