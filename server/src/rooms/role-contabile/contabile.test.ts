// Gioco del contabile: conti rifatti dai dati dei testi, pool, estrazione, nessuna soluzione al client, disponibilità.
import { describe, expect, it } from "vitest";
import { ROLES, checkAnswer, getHints, isKnownRole, isRoleId, pickPuzzleIds, roleOfRoom, roleRoomIds, toPublicRoom } from "../catalog.js";
import type { Puzzle } from "../types.js";
import { ROLE_CONTABILE_ROOMS as ROOMS } from "./rooms.js";

const all = ROOMS.flatMap((r) => r.puzzles);
const get = (id: string) => all.find((p) => p.id === id)! as any;
const rightText = (id: string): string => get(id).data.options.find((o: any) => o.id === get(id).solution.optionId).text;
const isPractical = (p: Puzzle) => p.data.view !== undefined;
/** "Imponibile 1.200 €" -> [1200] */
const amounts = (s: string) => [...s.matchAll(/\d+(?:\.\d{3})*(?= €)/g)].map((m) => Number(m[0].replaceAll(".", "")));

describe("ruolo contabile: catalogo", () => {
  it("5 stanze con tempi, enigmi per partita e pool concordati", () => {
    expect(ROOMS.map((r) => [r.id, r.level, r.timeLimitSec, r.pick])).toEqual([
      ["co-addetto", 1, 360, 3], ["co-junior", 2, 480, 3], ["co-contabile", 3, 600, 4], ["co-senior", 4, 720, 4], ["co-responsabile", 5, 840, 4],
    ]);
    expect(roleRoomIds("contabile")).toEqual(ROOMS.map((r) => r.id));
    expect(roleOfRoom("co-senior")).toBe("contabile");
    const skills = ["precisione", "calcolo", "controllo", "normativa", "logica", "priorita"];
    ROOMS.forEach((r, i) => {
      expect(r.puzzles.length).toBeGreaterThanOrEqual([6, 6, 8, 8, 8][i]!);
      expect(r.scene.props.filter((p) => p.slot)).toHaveLength(r.pick!);
      for (const p of r.puzzles) {
        expect(p.level, p.id).toBe(r.level);
        expect(skills, p.id).toContain(p.skill);
      }
    });
    expect(new Set(all.map((p) => p.skill))).toEqual(new Set(skills));
  });

  it("estrazione: numero giusto, almeno una pratica e una teorica", () => {
    for (const r of ROOMS) {
      for (let n = 0; n < 300; n++) {
        const ids = pickPuzzleIds(r.id, Math.random);
        const ps = ids.map(get);
        expect(new Set(ids).size).toBe(r.pick);
        expect(ps.some(isPractical) && ps.some((p) => !isPractical(p))).toBe(true);
      }
    }
  });

  it("la stanza pubblica non contiene soluzioni, aiuti o campi del server", () => {
    for (const r of ROOMS) {
      const pub = toPublicRoom(r, { puzzleIds: r.puzzles.map((p) => p.id), language: null, remainingSec: 1, paused: false, pauseLeftSec: 0, states: [] });
      const json = JSON.stringify(pub);
      for (const key of ["solution", "hints", "expectedSec", "points", "slot", "tolerance"]) expect(json).not.toContain(`"${key}"`);
      for (const p of r.puzzles) for (const h of getHints(p.id)) expect(json).not.toContain(h);
    }
  });

  it("gli aiuti non contengono la risposta", () => {
    for (const p of all) {
      const answer = p.type === "numeric" ? (p.solution as any).value.toLocaleString("it-IT") : p.type === "choice" ? rightText(p.id) : null;
      if (answer) for (const h of p.hints) expect(h.split(/[\s,;:]+/).join(" "), p.id).not.toMatch(new RegExp(`(^| )${answer.replace(/[.()]/g, "\\$&")}( |$)`));
    }
  });
});

describe("ruolo contabile: conti", () => {
  // Rifatti dai dati dei testi, senza guardare le soluzioni. In centesimi dove c'è una percentuale.
  const expected: Record<string, number> = {
    "co-1-02": 250 + (250 * 22) / 100,
    "co-2-02": (732 * 100) / 122,
    "co-2-03": 480 + 350 - 75 + 120 - 210,
    "co-3-01": (12000 + 1500) / 5,
    "co-3-02": (2400 / 12) * 9, // gennaio-settembre
    "co-4-01": (18000 * 22) / 100 + (5000 * 10) / 100 - 2760 - 400,
    "co-4-03": 15200 - 1350 + 600 + 40,
    "co-4-07": (1800 / 6) * 4, // settembre-dicembre
    "co-5-01": Math.min((48000 * 5) / 100, 50000 / 5 - 8500),
    "co-5-03": 100 * Math.min(12, 15) + 80 * Math.min(20, 17),
    "co-5-06": 22000 + (40000 * 85) / 100 - 51000,
  };

  it("ogni numerico ha il suo conto e il risultato giusto", () => {
    expect(all.filter((p) => p.type === "numeric").map((p) => p.id).sort()).toEqual(Object.keys(expected).sort());
    for (const [id, value] of Object.entries(expected)) {
      expect(get(id).solution.value, id).toBeCloseTo(value, 6);
      expect(checkAnswer(id, { value }), id).toBe(true);
      expect(checkAnswer(id, { value: value + 1 }), id).toBe(false);
    }
  });

  it("scritture in partita doppia: dare = avere", () => {
    for (const id of ["co-2-01", "co-4-02"]) {
      const sum = (side: string) => get(id).data.right.filter((r: any) => r.text.startsWith(side)).reduce((n: number, r: any) => n + amounts(r.text)[0]!, 0);
      expect(sum("Dare"), id).toBe(sum("Avere"));
      expect(sum("Dare")).toBeGreaterThan(0);
    }
  });

  it("scelte con i numeri: una sola risposta rispetta la condizione", () => {
    const only = (id: string, ok: (text: string) => boolean) =>
      expect(get(id).data.options.map((o: any) => o.text).filter(ok), id).toEqual([rightText(id)]);
    // fatture: IVA al 22% sempre giusta, un solo totale sbagliato
    for (const o of get("co-2-04").data.options) {
      const [net, vat] = amounts(o.text);
      expect(vat).toBe((net! * 22) / 100);
    }
    only("co-2-04", (t) => { const [net, vat, tot] = amounts(t); return net! + vat! !== tot; });
    only("co-4-08", (t) => { const [real, wrong] = amounts(t); return real! - wrong! === 270; });
    // scadenzario: nell'ordine della regola finché c'è denaro
    let left = 10000;
    const paid: string[] = [];
    for (const [name, eur] of [["Stipendi", 5200], ["imposte", 2100], ["Alba", 2400], ["Brina", 900]] as const) {
      if (eur > left) break;
      left -= eur;
      paid.push(name);
    }
    expect(paid).toEqual(["Stipendi", "imposte", "Alba"]);
    expect(rightText("co-3-07")).toBe("Stipendi, imposte e Fornitore Alba");
  });
});

describe("ruolo contabile: non ancora disponibile", () => {
  it("conosciuto dal server ma non selezionabile; gli altri due sì", () => {
    expect(ROLES.contabile).toEqual({ id: "contabile", title: "Contabile", usesLanguages: false });
    expect(isKnownRole("contabile")).toBe(true);
    expect(Object.keys(ROLES).filter(isRoleId)).toEqual(["sviluppatore", "elettricista"]);
    expect(isKnownRole("cuoco") || isRoleId("cuoco") || isKnownRole("toString")).toBe(false);
  });
});
