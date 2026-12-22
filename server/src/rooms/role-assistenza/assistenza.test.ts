// Gioco dell'assistenza clienti: conti e condizioni rifatti dai testi, pool, estrazione, nessuna soluzione al client, disponibilità.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { prisma } from "../../db/client.js";
import { get as httpGet, post, registerCompany } from "../../routes/test-helpers.js";
import { ROLES, checkAnswer, getHints, isKnownRole, isRoleId, pickPuzzleIds, roleOfRoom, roleRoomIds, toPublicRoom } from "../catalog.js";
import { ALL_ROOMS } from "../registry.js";
import type { Puzzle } from "../types.js";
import { ROLE_ASSISTENZA_ROOMS as ROOMS } from "./rooms.js";

const all = ROOMS.flatMap((r) => r.puzzles);
const get = (id: string) => all.find((p) => p.id === id)! as any;
const optionTexts = (id: string): string[] => get(id).data.options.map((o: any) => o.text);
const rightText = (id: string): string => get(id).data.options.find((o: any) => o.id === get(id).solution.optionId).text;
const isPractical = (p: Puzzle) => p.data.view !== undefined;
const ints = (s: string) => [...s.matchAll(/\d+/g)].map((m) => Number(m[0]));

describe("ruolo assistenza: catalogo", () => {
  it("5 stanze, 36 enigmi, metà pratici con le viste già esistenti", () => {
    expect(ROOMS.map((r) => [r.id, r.level, r.timeLimitSec, r.pick, r.puzzles.length])).toEqual([
      ["as-operatore", 1, 360, 3, 6], ["as-esperto", 2, 480, 3, 6], ["as-specialista", 3, 600, 4, 8], ["as-referente", 4, 720, 4, 8], ["as-responsabile", 5, 840, 4, 8],
    ]);
    expect(roleRoomIds("assistenza")).toEqual(ROOMS.map((r) => r.id));
    expect(roleOfRoom("as-referente")).toBe("assistenza");
    const viewOfType: Record<string, string> = { match: "ledger", choice: "documents", numeric: "calculator", sequence: "procedure" };
    for (const r of ROOMS) {
      expect(r.scene.props.filter((p) => p.slot)).toHaveLength(r.pick!);
      expect(r.puzzles.filter(isPractical)).toHaveLength(r.puzzles.length / 2);
      for (const p of r.puzzles) {
        expect(p.level, p.id).toBe(r.level);
        if (isPractical(p)) expect(p.data.view, p.id).toBe(viewOfType[p.type]);
        if (p.type !== "numeric") expect(checkAnswer(p.id, p.solution), p.id).toBe(true);
      }
    }
    expect(new Set(all.map((p) => p.skill))).toEqual(new Set(["comprensione", "precisione", "calcolo", "controllo", "normativa", "logica", "priorita"]));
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

  it("la lunghezza non rivela la risposta giusta", () => {
    const choices = all.filter((p) => p.type === "choice");
    const longest = choices.filter((p) => optionTexts(p.id).every((t) => t === rightText(p.id) || t.length < rightText(p.id).length));
    const shortest = choices.filter((p) => optionTexts(p.id).every((t) => t === rightText(p.id) || t.length > rightText(p.id).length));
    expect(longest.length, `più lunghe: ${longest.map((p) => p.id)}`).toBeLessThanOrEqual(choices.length / 3);
    expect(shortest.length, `più corte: ${shortest.map((p) => p.id)}`).toBeLessThanOrEqual(choices.length / 3);
  });

  it("nessun titolo o testo in comune con gli altri giochi", () => {
    const used = new Set(ALL_ROOMS.filter((r) => r.role !== "assistenza").flatMap((r) => r.puzzles.flatMap((p) => [p.title, p.prompt])));
    for (const p of all) for (const t of [p.title, p.prompt]) expect(used.has(t), t).toBe(false);
  });
});

describe("ruolo assistenza: conti e condizioni", () => {
  // Rifatti dai dati dei testi, senza guardare le soluzioni.
  const expected: Record<string, number> = {
    "as-1-05": 38 + 21 - 27 + 3,
    "as-2-01": 35 + 18 - 4.5,
    "as-2-05": (12 + 25 + 8 + 40 + 15) / 5,
    "as-3-01": (160 * Math.min(6 * 5, 20)) / 100,
    "as-3-06": ((250 - 35) / 250) * 100,
    "as-4-01": 60 - (25 * 60) / (90 + 60),
    "as-4-05": Math.ceil((110 * 8) / (48 * 2)),
    "as-5-01": ((2400 * 5) / 100 / 4) * 7.5 - 120,
    "as-5-06": ((600 * 0.9 + 400 * 0.75) / (600 + 400)) * 100,
  };

  it("ogni numerico ha il suo conto e il risultato giusto", () => {
    expect(all.filter((p) => p.type === "numeric").map((p) => p.id).sort()).toEqual(Object.keys(expected).sort());
    for (const [id, value] of Object.entries(expected)) {
      expect(get(id).solution.value, id).toBeCloseTo(value, 6);
      expect(checkAnswer(id, { value }), id).toBe(true);
      expect(checkAnswer(id, { value: value + 1 }), id).toBe(false);
    }
  });

  const only = (id: string, ok: (text: string) => boolean) => expect(optionTexts(id).filter(ok), id).toEqual([rightText(id)]);
  const has = (...parts: string[]) => (t: string) => parts.every((x) => t.includes(x));

  it("documenti: una sola scelta coincide con i dati del testo", () => {
    only("as-1-02", has("Marta Rinaldi", "borsa verde", "Pavia", ", 6 marzo"));
    only("as-2-03", has("3 tazze blu", "1 teiera bianca", "1 vassoio"));
    only("as-3-03", (t) => { const [a, b] = t.toLowerCase().split("; "); return a === b && a!.endsWith("riuscito"); });
    only("as-3-05", has("errore 14", "Riavvio provato", "entro domani alle 12"));
    only("as-4-03", has("2286", "72,40 €", "l'8 maggio", "5 giorni lavorativi"));
    only("as-5-03", (t) => { const [total, ok, pct] = ints(t); return (ok! / total!) * 100 !== pct; });
  });

  it("priorità, date e regole: una sola scelta rispetta la condizione", () => {
    const minutes = (t: string) => { const [h, m] = ints(t); return h! * 60 + m!; };
    const first = (id: string, key: (t: string) => number) => {
      const best = Math.min(...optionTexts(id).map(key));
      only(id, (t) => key(t) === best);
    };
    first("as-1-04", (t) => (t.startsWith("Urgente") ? 0 : 10_000) + minutes(t));
    const sla: Record<string, number> = { Urgente: 2, Alta: 4, Normale: 8 };
    first("as-4-07", (t) => minutes(t) + sla[t.split(",")[0]!]! * 60);
    for (const t of optionTexts("as-4-07")) expect(minutes(t) + sla[t.split(",")[0]!]! * 60, t).toBeGreaterThan(15 * 60);
    first("as-5-07", (t) => { const [tickets, days] = ints(t); return -tickets! / days!; });
    const lastDay = new Date(Date.UTC(2026, 8, 3 + 14)).getUTCDate();
    only("as-3-07", has(`${lastDay} settembre`));
    only("as-4-08", (t) => /Nora|Sara/.test(t) && !/Nora|Elia/.test(t));
    only("as-5-05", (t) => ints(t)[0]! > 90 && !t.includes("reclamo aperto"));
    expect(60 > 40 && 60 / 4000 < 40 / 2000).toBe(true);
    only("as-5-08", has("crescono in totale", "calano in rapporto"));
  });
});

describe("ruolo assistenza: non ancora disponibile", () => {
  const email = `test-assistenza-${Date.now()}@example.com`;
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => {
    app = await buildApp({ logger: false });
    await app.ready();
  });
  afterAll(async () => {
    await prisma.company.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it("conosciuto dal server ma non selezionabile", () => {
    expect(ROLES.assistenza).toEqual({ id: "assistenza", title: "Assistenza clienti", usesLanguages: false });
    expect(isKnownRole("assistenza")).toBe(true);
    expect(isRoleId("assistenza")).toBe(false);
  });

  it("escluso da inviti, demo e catalogo aziende", async () => {
    const auth = await registerCompany(app, email);
    expect((await post(app, "/api/candidates", { name: "Ada Conti", email: "ada@example.com", role: "assistenza" }, auth)).statusCode).toBe(400);
    expect((await post(app, "/api/demo", { role: "assistenza" })).statusCode).toBe(400);
    expect((await httpGet(app, "/api/company/games", auth)).json().games.map((g: any) => g.id)).not.toContain("assistenza");
    expect((await httpGet(app, "/api/company/games/assistenza", auth)).statusCode).toBe(404);
  });
});
