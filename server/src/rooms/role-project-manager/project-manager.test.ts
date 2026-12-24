// Gioco del project manager: conti, ordini e condizioni rifatti dai testi, pool, estrazione, nessuna soluzione al client, gioco spento.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PUBLIC_AGENTIC_PATHS } from "../../agentic/public.js";
import { buildApp } from "../../app.js";
import { prisma } from "../../db/client.js";
import { get as httpGet, post, registerCompany } from "../../routes/test-helpers.js";
import { ROLES, checkAnswer, getHints, isKnownRole, isRoleId, pickPuzzleIds, roleOfRoom, roleRoomIds, toPublicRoom } from "../catalog.js";
import { ALL_ROOMS } from "../registry.js";
import type { Puzzle } from "../types.js";
import { ROLE_PROJECT_MANAGER_ROOMS as ROOMS } from "./rooms.js";

const ROLE = "project-manager";
const all = ROOMS.flatMap((r) => r.puzzles);
const get = (id: string) => all.find((p) => p.id === id)! as any;
const optionTexts = (id: string): string[] => get(id).data.options.map((o: any) => o.text);
const rightText = (id: string): string => get(id).data.options.find((o: any) => o.id === get(id).solution.optionId).text;
const isPractical = (p: Puzzle) => p.data.view !== undefined;
/** Numeri di un testo, con il punto delle migliaia: "4.800 €" -> 4800 */
const nums = (s: string) => [...s.matchAll(/\d+(\.\d{3})*/g)].map((m) => Number(m[0].replaceAll(".", "")));
const byType = (type: string) => all.filter((p) => p.type === type).map((p) => p.id).sort();
const permutations = <T>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));

/** Rete di attività: nome -> [durata, da chi dipende]. */
type Plan = Record<string, [days: number, after: string[]]>;
const end = (plan: Plan, name: string): number => plan[name]![0] + Math.max(0, ...plan[name]![1].map((x) => end(plan, x)));
const total = (plan: Plan) => Math.max(...Object.keys(plan).map((x) => end(plan, x)));
/** Margine per prova diretta: il ritardo più grande che non sposta la fine. */
const slack = (plan: Plan, name: string) => {
  const [days, after] = plan[name]!;
  let d = 0;
  while (total({ ...plan, [name]: [days + d + 1, after] }) === total(plan)) d++;
  return d;
};

describe("ruolo project manager: catalogo", () => {
  it("5 stanze, 36 enigmi, 18 a partita, metà pratici con le viste già esistenti", () => {
    expect(ROOMS.map((r) => [r.id, r.level, r.timeLimitSec, r.pick, r.puzzles.length])).toEqual([
      ["pm-assistente", 1, 360, 3, 6], ["pm-coordinatore", 2, 480, 3, 6], ["pm-manager", 3, 600, 4, 8], ["pm-senior", 4, 720, 4, 8], ["pm-responsabile", 5, 840, 4, 8],
    ]);
    expect(roleRoomIds(ROLE)).toEqual(ROOMS.map((r) => r.id));
    expect(roleOfRoom("pm-senior")).toBe(ROLE);
    const viewOfType: Record<string, string> = { match: "ledger", choice: "documents", numeric: "calculator", sequence: "procedure" };
    for (const r of ROOMS) {
      expect(r.scene.props.filter((p) => p.slot)).toHaveLength(r.pick!);
      expect(r.puzzles.filter(isPractical)).toHaveLength(r.puzzles.length / 2);
      for (const p of r.puzzles) {
        expect(p.level, p.id).toBe(r.level);
        expect(p.hints, p.id).toHaveLength(2);
        if (isPractical(p)) expect(p.data.view, p.id).toBe(viewOfType[p.type]);
      }
    }
    expect(new Set(all.map((p) => p.skill))).toEqual(new Set(["comprensione", "pianificazione", "controllo", "logica", "calcolo", "priorita", "precisione"]));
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
    const used = new Set(ALL_ROOMS.filter((r) => r.role !== ROLE).flatMap((r) => r.puzzles.flatMap((p) => [p.title, p.prompt])));
    for (const p of all) for (const t of [p.title, p.prompt]) expect(used.has(t), t).toBe(false);
  });
});

describe("ruolo project manager: conti e condizioni", () => {
  // Rifatti dai dati dei testi, senza guardare le soluzioni.
  const lastWorkday = () => {
    const d = new Date(Date.UTC(2026, 4, 4)); // lunedì 4 maggio
    expect(d.getUTCDay()).toBe(1);
    for (let left = 8 - 1; left > 0; ) {
      d.setUTCDate(d.getUTCDate() + 1);
      if (d.getUTCDay() % 6 !== 0) left--;
    }
    return d.getUTCDate();
  };
  const daysToFinish = () => {
    let hours = 132, day = 0;
    while (hours > 0) hours -= (++day <= 2 ? 2 : 3) * 6;
    return day;
  };
  const cheapestCut = () => {
    let best = Infinity;
    for (let s = 0; s < 8; s++) for (let i = 0; i < 6; i++) if (total({ scavo: [5, []], struttura: [8 - s, ["scavo"]], impianto: [6 - i, ["scavo"]], collaudo: [3, ["struttura", "impianto"]] }) <= 13) best = Math.min(best, s * 400 + i * 300);
    return best;
  };
  /** Tutti gli inizi possibili dei quattro lavori con 2 elettricisti. */
  const shortestSchedule = () => {
    const [Q, C, L, T] = [[4, 2], [3, 1], [5, 1], [2, 2]] as const;
    let best = Infinity;
    for (let q = 0; q < 14; q++) for (let c = 0; c < 14; c++) for (let l = 0; l < 14; l++) {
      const busy = (day: number) => ([[q, Q], [c, C], [l, L]] as const).reduce((n, [s, [d, men]]) => n + (day >= s && day < s + d ? men : 0), 0);
      if (Array.from({ length: 20 }, (_, day) => busy(day)).every((n) => n <= 2)) best = Math.min(best, Math.max(q + Q[0], c + C[0], l + L[0]) + T[0]);
    }
    return best;
  };
  const expected: Record<string, () => number> = {
    "pm-1-04": lastWorkday,
    "pm-1-06": () => 5000 - (1250 + 860 + 940),
    "pm-2-01": () => ((20 * 30 + 40 * 35 + 10 * 25) * 110) / 100,
    "pm-2-05": () => total({ rilievi: [3, []], mobili: [5, ["rilievi"]], impianto: [4, ["rilievi"]], montaggio: [2, ["mobili", "impianto"]] }),
    "pm-3-01": () => (40000 * 45) / 100 - 16200,
    "pm-3-05": () => slack({ testi: [3, []], revisione: [2, ["testi"]], costruzione: [9, []], consegna: [1, ["revisione", "costruzione"]] }, "revisione"),
    "pm-3-07": daysToFinish,
    "pm-4-01": () => (60000 * 30000) / 24000,
    "pm-4-05": cheapestCut,
    "pm-4-07": () => ((30 - 10) * 20000) / 100 - 1500,
    "pm-5-01": () => (80000 - 32000) / (80000 - 40000),
    "pm-5-05": () => (4 + 4 * 6 + 14) / 6 + (2 + 4 * 5 + 8) / 6,
    "pm-5-07": shortestSchedule,
  };

  it("ogni numerico ha il suo conto e il risultato giusto", () => {
    expect(byType("numeric")).toEqual(Object.keys(expected).sort());
    for (const [id, compute] of Object.entries(expected)) {
      const value = compute();
      expect(get(id).solution.value, id).toBeCloseTo(value, 6);
      expect(checkAnswer(id, { value }), id).toBe(true);
      expect(checkAnswer(id, { value: value + 1 }), id).toBe(false);
    }
  });

  // Regole del testo come coppie [prima, dopo] (inizio del passo): devono lasciare un solo ordine possibile.
  const rules: Record<string, [string, string][]> = {
    "pm-1-02": [["Svuota", "Dipingi"], ["Dipingi", "Fissa"], ["Fissa", "Appendi"], ["Appendi", "Punta"]],
    "pm-3-02": [["Registra", "Stima"], ["Stima", "Fai decidere"], ["Fai decidere", "Inserisci"], ["Inserisci", "Affida"], ["Affida", "Controlla"]],
    "pm-4-02": [["Salva", "Trasferisci"], ["Trasferisci", "Prova"], ["Prova", "Fai il corso"], ["Fai il corso", "Fai lavorare"], ["Fai lavorare", "Spegni"]],
    "pm-5-04": [["Fai il collaudo", "Fai firmare"], ["Fai firmare", "Emetti"], ["Emetti", "Prepara"], ["Prepara", "Riunisci"], ["Riunisci", "Chiudi"]],
  };
  it("sequenze: le regole del testo ammettono un solo ordine, quello giusto", () => {
    expect(byType("sequence")).toEqual(Object.keys(rules).sort());
    for (const [id, pairs] of Object.entries(rules)) {
      const items: { id: string; text: string }[] = get(id).data.items;
      const at = (order: typeof items, start: string) => {
        const found = order.findIndex((x) => x.text.startsWith(start));
        expect(found, `${id}: ${start}`).toBeGreaterThanOrEqual(0);
        return found;
      };
      const valid = permutations(items).filter((o) => pairs.every(([a, b]) => at(o, a) < at(o, b)));
      expect(valid.map((o) => o.map((x) => x.id)), id).toEqual([get(id).solution.order]);
    }
  });

  // Per ogni voce a sinistra il testo giusto a destra, ricavato dai numeri o dalla definizione.
  const pick = (table: [string, string][]) => (t: string) => table.filter(([key]) => t.includes(key)).map(([, right]) => right).join("|");
  const pairOf: Record<string, (left: string) => string> = {
    "pm-1-01": pick([["dal 4 all'8", "Piano delle attività"], ["potrebbe", "Registro dei rischi"], ["si è rotta", "Registro dei problemi"], ["ha scelto", "Verbale della riunione"]]),
    "pm-2-02": (t) => { const [p, i] = nums(t), s = p! * i!; return s <= 4 ? "Si annota e basta" : s <= 9 ? "Si controlla ogni settimana" : s <= 15 ? "Si prepara un'azione" : "Si avvisa la direzione"; },
    "pm-3-04": pick([["Si toglie dal progetto", "Evitare"], ["due prove", "Ridurre"], ["polizza", "Trasferire"], ["mettono da parte", "Accettare"]]),
    "pm-4-04": (t) => { const [pv, ev, ac] = nums(t); return `${ev! > pv! ? "In anticipo" : "In ritardo"} e ${ac! > ev! ? "oltre" : "sotto"} il budget`; },
    "pm-5-02": (t) => {
      const [a, b] = nums(t);
      const pay = t.includes("fisso") ? a! : t.includes("tetto") ? Math.min(a! * 120, b!) : t.includes("fissi") ? a! + b! * 120 : a! * 120;
      return `${String(pay).replace(/(\d{3})$/, ".$1")} €`;
    },
  };
  it("abbinamenti: ogni coppia segue la regola del testo", () => {
    expect(byType("match")).toEqual(Object.keys(pairOf).sort());
    for (const [id, right] of Object.entries(pairOf)) {
      const { data, solution } = get(id);
      const text = (xs: any[], x: string) => xs.find((y) => y.id === x).text;
      for (const [l, r] of solution.pairs) expect(right(text(data.left, l)), `${id}: ${text(data.left, l)}`).toBe(text(data.right, r));
      expect(new Set(data.right.map((x: any) => x.text)).size, id).toBe(data.left.length);
    }
  });

  const checked = new Set<string>();
  const only = (id: string, ok: (text: string) => boolean) => { checked.add(id); expect(optionTexts(id).filter(ok), id).toEqual([rightText(id)]); };
  const best = (id: string, key: (t: string) => number) => { const max = Math.max(...optionTexts(id).map(key)); only(id, (t) => key(t) === max); };
  const has = (...parts: string[]) => (t: string) => parts.every((x) => t.includes(x));

  it("scelte: una sola opzione rispetta la condizione", () => {
    only("pm-1-03", (t) => /: [A-Z][a-z]+, entro il \d+ \w+$/.test(t));
    only("pm-1-05", (t) => t.split("dipende da ")[1]!.split(" e ").every((x) => ["testi", "preventivo"].includes(x)));
    const hours: Record<string, number> = { montaggio: 18, prove: 14, rapporto: 12 };
    only("pm-2-03", (t) => {
      const weeks = t.split(". ").map((w) => Object.keys(hours).filter((k) => w.includes(k)));
      const week = (k: string) => weeks.findIndex((w) => w.includes(k));
      return weeks.flat().length === 3 && weeks.every((w) => w.reduce((n, k) => n + hours[k]!, 0) <= 30) && week("prove") >= week("montaggio");
    });
    only("pm-2-04", has("14 aprile", "macchina guasta", "Approvi la bozza entro il 3 aprile"));
    const shares = permutations(["budget", "calendario", "verbali"]).filter(([ada, ivo]) => ada !== "budget" && ivo !== "budget" && ivo !== "verbali");
    expect(shares).toHaveLength(1);
    only("pm-2-06", (t) => t === ["Ada", "Ivo", "Rita"][shares[0]!.indexOf("verbali")]);

    const plan: Plan = { analisi: [4, []], grafica: [6, ["analisi"]], testi: [3, ["analisi"]], traduzione: [5, ["testi"]], stampa: [2, ["grafica", "traduzione"]] };
    only("pm-3-03", (t) => {
      const path = t.toLowerCase().split(", ");
      return path.every((x, i) => (i ? plan[x]![1].includes(path[i - 1]!) : plan[x]![1].length === 0)) && path.reduce((n, x) => n + plan[x]![0], 0) === total(plan);
    });
    best("pm-3-06", (t) => { const [p, loss] = nums(t); return p! * loss!; });
    const slip = Math.max(...[[3, 2], [1, 2], [0, 0]].map(([margin, late]) => Math.max(0, late! - margin!)));
    only("pm-3-08", (t) => (nums(t)[0] ?? 0) === slip);

    only("pm-4-03", (t) => { const [cost, days] = nums(t); return t.includes("scritta") && cost! <= 3000 && days! <= 4; });
    best("pm-4-06", (t) => { const [finish, due] = nums(t); return finish! - due!; });
    expect((2400 / 40000) * 100).toBeGreaterThan(5);
    only("pm-4-08", has("committente"));

    // tutte le combinazioni possibili, non solo quelle offerte
    const projects: Record<string, [cost: number, people: number, gain: number]> = { Archivio: [40, 4, 70], Portale: [60, 5, 90], Magazzino: [50, 6, 100], Formazione: [30, 3, 45] };
    const sets = Array.from({ length: 16 }, (_, bits) => Object.keys(projects).filter((_, i) => bits & (1 << i)));
    const sum = (names: string[], k: number) => names.reduce((n, x) => n + projects[x]![k]!, 0);
    const allowed = sets.filter((s) => sum(s, 0) <= 100 && sum(s, 1) <= 10).sort((a, b) => sum(b, 2) - sum(a, 2));
    expect(sum(allowed[0]!, 2)).toBeGreaterThan(sum(allowed[1]!, 2));
    only("pm-5-03", (t) => t === allowed[0]!.join(" e "));
    only("pm-5-06", (t) => (t.includes("nessun costo") ? 0 : nums(t)[0]!) <= 45000 * 0.1 && has("30 giugno", "prove complete")(t));
    only("pm-5-08", (t) => t.startsWith("Una revisione") && nums(t)[0]! <= 40 - (2 * 15 - 4));
    expect([...checked].sort()).toEqual(byType("choice"));
  });
});

describe("ruolo project manager: non ancora disponibile", () => {
  const email = `test-project-manager-${Date.now()}@example.com`;
  const hidden = /project.manager|"pm-/i;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let auth: Record<string, string>;
  beforeAll(async () => {
    app = await buildApp({ logger: false });
    await app.ready();
    auth = await registerCompany(app, email);
  });
  afterAll(async () => {
    await prisma.company.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it("conosciuto dal server ma non selezionabile", () => {
    expect(ROLES[ROLE]).toEqual({ id: ROLE, title: "Project manager", usesLanguages: false });
    expect([isKnownRole(ROLE), isRoleId(ROLE)]).toEqual([true, false]);
  });

  it("né demo né inviti", async () => {
    expect((await post(app, "/api/demo", { role: ROLE })).statusCode).toBe(400);
    expect((await post(app, "/api/candidates", { name: "Ada Conti", email: "ada@example.com", role: ROLE }, auth)).statusCode).toBe(400);
  });

  it("area aziende: fuori da elenco, dettaglio, risultati e giochi composti", async () => {
    const list = await httpGet(app, "/api/company/games", auth);
    expect(list.statusCode).toBe(200);
    expect(list.body).not.toMatch(hidden);
    expect((await httpGet(app, `/api/company/games/${ROLE}`, auth)).statusCode).toBe(404);
    expect((await httpGet(app, `/api/company/reports?role=${ROLE}`, auth)).statusCode).toBe(400);
    expect((await post(app, "/api/company/custom-games", { name: "Prova", role: ROLE, roomIds: roleRoomIds(ROLE) }, auth)).statusCode).toBe(400);
    for (const role of ["sviluppatore", "personalizzato"]) {
      expect((await post(app, "/api/company/custom-games", { name: "Prova", role, roomIds: ["pm-assistente"] }, auth)).statusCode, role).toBe(400);
    }
  });

  it("guida, agenti pubblici e MCP", async () => {
    for (const path of PUBLIC_AGENTIC_PATHS) {
      const res = await httpGet(app, path);
      expect(res.statusCode, path).toBe(200);
      expect(res.body, path).not.toMatch(hidden);
    }
    const call = async (name: string, args = {}) =>
      (await post(app, "/api/agentic/mcp", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json().result;
    expect(JSON.stringify(await call("list_roles"))).not.toMatch(hidden);
    const rooms = await call("list_rooms", { role: ROLE });
    expect(rooms.isError).toBe(true);
    expect(JSON.stringify(rooms)).not.toMatch(hidden);
  });
});
