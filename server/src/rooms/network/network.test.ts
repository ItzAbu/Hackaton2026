// Impianti da costruire: contano i morsetti uniti e i materiali, non il giro dei cavi.
import { describe, expect, it } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { H, lan, network } from "../build.js";
import { activitySchema } from "../custom/draft.js";
import { pickPuzzleIds, toPublicRoom } from "../catalog.js";
import { ALL_ROOMS, PUZZLES_BY_ID } from "../registry.js";
import { ELECTRICIAN_NETWORK_PUZZLES, ROLE_ELETTRICISTA_ROOMS } from "../role-elettricista/rooms.js";
import { ROLE_IDRAULICO_ROOMS } from "../role-idraulico/rooms.js";
import type { NetworkData, NetworkLink, NetworkSolution, Puzzle } from "../types.js";
import { MAX_SWAPS, solvedAnswer, swapCount, withMounted } from "./check.js";
import { CELLS, MATERIALS, NETWORK_CATALOG, PARTS } from "./parts.js";

const h = H("prova-rete", 1, "circuiti", "Due lampade", "Accendi due lampade con un interruttore.", "uno", "due");
const lights = network(h, "electric",
  { q: ["quadro", 0], i: ["interruttore", 5], a: ["lampada", 1], b: ["lampada", 2], s: ["scatola", 4], t: ["scatola", 6] },
  [["q.L", "i.1", "marrone"], ["i.2", "a.L", "marrone|nero"], ["a.L", "b.L", "nero"], ["q.N", "a.N", "blu"], ["a.N", "b.N", "blu"]],
  ["marrone", "nero", "blu"]);
const wire = (from: string, to: string, material = "marrone"): NetworkLink => ({ from, to, material });
const cascade = [wire("q.L", "i.1"), wire("i.2", "a.L", "nero"), wire("a.L", "b.L", "nero"), wire("q.N", "a.N", "blu"), wire("a.N", "b.N", "blu")];
const judge = (links: unknown, puzzle: Puzzle = lights) => evaluatePuzzle(puzzle, { links });
const right = { valid: true, correct: true };
const wrong = { valid: true, correct: false };
const invalid = { valid: false, correct: false };
const without = (i: number, ...extra: NetworkLink[]) => [...cascade.slice(0, i), ...cascade.slice(i + 1), ...extra];

describe("controllo di un impianto", () => {
  it("a stella o in cascata, in qualsiasi ordine e verso", () => {
    expect(judge(cascade)).toEqual(right);
    expect(judge(without(2, wire("i.2", "b.L")))).toEqual(right);
    expect(judge(without(4, wire("q.N", "b.N", "blu")))).toEqual(right);
    expect(judge(cascade.map((l) => ({ ...l, from: l.to, to: l.from })).reverse())).toEqual(right);
  });

  it("i due morsetti dell'interruttore si possono scambiare, gli altri no", () => {
    expect(judge(cascade.map((l) => ({ ...l, from: l.from.replace("i.2", "i.1"), to: l.to.replace("i.1", "i.2") })))).toEqual(right);
    expect(judge(cascade.map((l) => ({ ...l, from: l.from.replace(/q\.(L|N)/, (_, x) => (x === "L" ? "q.N" : "q.L")) })))).toEqual(wrong);
  });

  it("materiale sbagliato, collegamento mancante o in più", () => {
    expect(judge(without(0, wire("q.L", "i.1", "blu")))).toEqual(wrong);
    expect(judge(without(0, wire("q.L", "i.1", "nero")))).toEqual(wrong); // qui la soluzione ammette solo il marrone
    for (let i = 0; i < cascade.length; i++) expect(judge(without(i)), `senza ${i}`).toEqual(wrong);
    expect(judge([])).toEqual(wrong);
    expect(judge([...cascade, wire("q.PE", "a.PE")])).toEqual(wrong);
    expect(judge([...cascade, wire("i.1", "i.2")])).toEqual(wrong); // interruttore scavalcato
  });

  it("si può passare da una giunzione, ma non finirci", () => {
    expect(judge(without(0, wire("q.L", "s.L"), wire("s.L", "i.1")))).toEqual(right);
    expect(judge(without(0, wire("q.L", "s.L"), wire("s.L", "t.L"), wire("t.L", "i.1")))).toEqual(right);
    expect(judge([...cascade, wire("q.L", "s.L")])).toEqual(wrong);
    expect(judge([...cascade, wire("q.L", "s.L"), wire("q.L", "s.L", "nero")])).toEqual(wrong);
    expect(judge([...cascade, wire("s.L", "t.L")])).toEqual(wrong);
    expect(judge([...cascade, wire("s.L", "s.N"), wire("s.N", "t.L"), wire("t.L", "s.L")])).toEqual(wrong);
    expect(judge(without(0, wire("q.L", "s.L"), wire("s.L", "i.1", "blu")))).toEqual(wrong);
  });

  it("i doppioni contano una volta", () => {
    expect(judge([...cascade, cascade[0], { ...cascade[0], from: cascade[0].to, to: cascade[0].from }])).toEqual(right);
  });

  it("formato non valido", () => {
    for (const links of [
      undefined, "q.L", [wire("q.L", "x.1")], [wire("q.L", "i.9")], [wire("q.L", "q.L")], [wire("q.L", "i.1", "viola")], [wire("q.L", "i.1", "grigio")],
      [{ from: "q.L", to: "i.1" }], [{ ...cascade[0], extra: 1 }], Array(25).fill(cascade[0]),
    ]) expect(judge(links), JSON.stringify(links)?.slice(0, 80)).toEqual(invalid);
    expect(evaluatePuzzle(lights, { links: cascade, altro: 1 })).toEqual(invalid);
    expect(judge(Array(24).fill(cascade[0]))).toEqual(wrong);
  });

  it("uscite del collettore e molti scambi", () => {
    const water = network(h, "water",
      { c: ["collettore", 0], w: ["wc", 1], m: ["lavatrice", 2], v: ["valvola", 4], a: ["arrivo", 5] },
      [["a.out", "v.1", "fredda"], ["v.2", "c.in", "fredda"], ["c.1", "w.fredda", "fredda"], ["c.3", "m.fredda", "fredda"]], ["fredda", "calda"]);
    const links = [["v.2", "a.out"], ["v.1", "c.in"], ["c.2", "m.fredda"], ["c.1", "w.fredda"]].map(([a, b]) => wire(a, b, "fredda"));
    expect(judge(links, water)).toEqual(right);
    expect(judge([...links.slice(0, 3), wire("c.2", "w.fredda", "fredda")], water)).toEqual(wrong);
  });
});

describe("scrivere un impianto", () => {
  const make = (parts: Parameters<typeof network>[2], links: Parameters<typeof network>[3], offered = ["marrone", "blu"]) => () => network(h, "electric", parts, links, offered);
  const q = ["quadro", 0] as [string, number], l = ["lampada", 1] as [string, number];
  it.each<[string, () => Puzzle]>([
    ["componente sconosciuto", make({ q, l: ["lampadario", 1] }, [["q.L", "l.L", "marrone"]])],
    ["componente dell'acqua", make({ q, l: ["lavabo", 1] }, [["q.L", "l.fredda", "marrone"]])],
    ["posto inesistente", make({ q, l: ["lampada", 8] }, [["q.L", "l.L", "marrone"]])],
    ["posto occupato", make({ q, l: ["lampada", 0] }, [["q.L", "l.L", "marrone"]])],
    ["morsetto sconosciuto", make({ q, l }, [["q.L", "l.X", "marrone"]])],
    ["materiale sconosciuto", make({ q, l }, [["q.L", "l.L", "marrone|viola"]])],
    ["materiale non offerto", make({ q, l }, [["q.L", "l.L", "nero"]])],
    ["cavo che finisce in una giunzione", make({ q, l, s: ["scatola", 2] }, [["q.L", "l.L", "marrone"], ["l.L", "s.L", "marrone"]])],
    ["nessun collegamento", make({ q, l }, [])],
  ])("errore: %s", (_name, build) => expect(build).toThrow());

  it("etichetta facoltativa, posizioni dei posti, componenti entro le misure", () => {
    const { nodes, materials, system } = network(h, "electric", { q, l: ["lampada", 5, "Lampada del bagno"] }, [["q.L", "l.L", "marrone"]], ["marrone", "giallo-verde-2.5"]).data as any;
    expect(system).toBe("electric");
    expect(nodes.map((n: any) => [n.label, n.x, n.y])).toEqual([["Quadro", -1.15, 1.75], ["Lampada del bagno", -0.38, 0.95]]);
    expect(materials[1]).toEqual({ id: "giallo-verde-2.5", label: "Filo giallo-verde da 2,5 mm²", color: "#e6cf1c", color2: "#2f9e44", size: 0.028 });
    expect(CELLS).toHaveLength(8);
    expect(Object.keys(MATERIALS)).toHaveLength(19);
    for (const [type, p] of Object.entries(PARTS)) {
      expect(Math.max(p.w, p.h), type).toBeLessThanOrEqual(0.6);
      p.terminals.forEach((a, i) => {
        expect(Math.abs(a.x) < p.w / 2 && Math.abs(a.y) < p.h / 2, `${type}.${a.id} fuori dal componente`).toBe(true);
        for (const b of p.terminals.slice(0, i)) expect(Math.hypot(a.x - b.x, a.y - b.y), `${type}: ${a.id}-${b.id}`).toBeGreaterThanOrEqual(0.13);
      });
      for (const id of p.swap?.flat() ?? []) expect(p.terminals.map((x) => x.id)).toContain(id);
    }
  });
});

describe("scrivere una rete informatica", () => {
  type Args = Parameters<typeof lan>;
  const parts: Args[1] = { a: ["pc", 0, "A", {}, { mode: "static", ip: "10.0.0.1", prefix: "24" }], b: ["pc", 1, "B", { mode: "static", prefix: "24" }], s: ["switch", 4] };
  const cables: [string, string, string][] = [["a.lan", "s.1", "cat6"], ["b.lan", "s.2", "cat6"]];
  const make = (p = parts, asks: Args[3] = [["a", "b", true]], c = cables, config: Record<string, Record<string, string>> = { b: { ip: "10.0.0.2" } }, offered = ["cat6"]) =>
    lan(h, p, offered, asks, [{ kind: "links", max: 2 }], { cables: c, config });

  it("richieste scritte da sole, campi bloccati, tempo in più per ogni passo; la regola sul numero di cavi vale", () => {
    const p = make();
    expect(p.data.tests).toEqual([{ id: "t1", label: "Da A a B: deve rispondere", from: "a", to: "b", ok: true }]);
    expect((p.data.nodes as any)[0].fields.map((f: any) => [f.id, f.value, f.locked])).toEqual([["mode", "static", true], ["ip", "10.0.0.1", true], ["prefix", "24", true], ["gateway", "", undefined]]);
    expect(p.expectedSec).toBe(60 + 3 * 10);
    const links = cables.map(([from, to, material]) => ({ from, to, material })), config = { b: { ip: "10.0.0.2" } };
    expect(evaluatePuzzle(p, { links, config })).toEqual(right);
    expect(evaluatePuzzle(p, { links: [...links, { from: "s.3", to: "s.4", material: "cat6" }], config })).toEqual(wrong);
    expect(PARTS.pc.fields!.every((f) => !f.locked)).toBe(true); // i valori di fabbrica non cambiano
  });

  it.each<[string, () => Puzzle]>([
    ["componente elettrico", () => make({ ...parts, q: ["quadro", 5] })],
    ["posto occupato", () => make({ ...parts, c: ["pc", 0] })],
    ["valore di partenza sbagliato", () => make({ ...parts, b: ["pc", 1, "B", { ip: "10.0.0.300" }] })],
    ["campo inesistente", () => make({ ...parts, b: ["pc", 1, "B", { dns: "1.1.1.1" }] })],
    ["richiesta verso un apparato che non c'è", () => make(parts, [["a", "z", true]])],
    ["cavo di esempio non offerto", () => make(parts, undefined, [["a.lan", "s.1", "fibra"], cables[1]])],
    ["due cavi nella stessa porta", () => make(parts, undefined, [cables[0], ["b.lan", "s.1", "cat6"]])],
    ["l'esempio cambia un campo bloccato", () => make(parts, undefined, cables, { a: { ip: "10.0.0.9" }, b: { ip: "10.0.0.2" } })],
    ["l'esempio non basta", () => make(parts, undefined, cables, {})],
    ["già risolta", () => make(parts, [["a", "b", false]])],
  ])("errore: %s", (_name, build) => expect(build).toThrow());

  it("fuori da Crea stanza: né apparati né cavi nel catalogo, e una bozza non li accetta", () => {
    expect(JSON.stringify(NETWORK_CATALOG)).not.toMatch(/"lan"|router|cat6/);
    const base = { title: "x", prompt: "x", skill: "logica", level: 1, hints: [], kind: "network", nodes: [], links: [], materials: [] };
    expect(["electric", "water", "lan"].map((system) => activitySchema.safeParse({ ...base, system }).success)).toEqual([true, true, false]);
  });
});

describe("impianti del catalogo", () => {
  // anche quelli fuori dal registro (impianti spenti, gioco idraulico): si prendono direttamente dai file
  const all = [...new Set([...ELECTRICIAN_NETWORK_PUZZLES, ...[...ROLE_IDRAULICO_ROOMS, ...ALL_ROOMS].flatMap((r) => r.puzzles.filter((p) => p.type === "network" && p.data.system !== "lan"))])];
  const hasWall = (r: { scene: { props: { type: string }[] } }) => r.scene.props.some((p) => p.type === "install-wall");

  it("ogni enigma accetta la propria soluzione, che non arriva al candidato", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) {
      const solution = p.solution as NetworkSolution;
      const { links, ...rest } = solvedAnswer(solution);
      const judge = (tried: NetworkLink[], puzzle: Puzzle) => evaluatePuzzle(puzzle, { links: tried, ...rest });
      expect(judge(links, p), p.id).toEqual(right);
      for (let i = 0; i < links.length; i++) expect(judge(links.filter((_, k) => k !== i), p), `${p.id} senza ${i}`).toEqual(wrong);
      expect(swapCount(solution.groups)).toBeLessThanOrEqual(MAX_SWAPS);
      const room = { ...ROLE_ELETTRICISTA_ROOMS[0], puzzles: [p] };
      const pub = toPublicRoom(room, { puzzleIds: [p.id], states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });
      expect(Object.keys(pub.puzzles[0].data).sort()).toEqual(["materials", ...(rest.mounted ? ["mounts"] : []), "nodes", ...(rest.mounted ? ["stock"] : []), "system"]);
      for (const key of ["solution", "nets", "groups", "links", "mounted", "hints"]) expect(JSON.stringify(pub)).not.toContain(`"${key}"`);
    }
  });

  it("elettrici: fase, neutro e terra mai uniti, blu solo per il neutro, giallo-verde solo per la terra, comandi solo sulla fase", () => {
    for (const p of all.filter((x) => x.data.system === "electric")) {
      const nodes = withMounted(p.data as unknown as NetworkData, solvedAnswer(p.solution as NetworkSolution).mounted ?? {})!;
      const typeOf = (t: string) => nodes.find((n) => n.id === t.split(".")[0])!.type;
      for (const { terminals, materials } of (p.solution as NetworkSolution).nets) {
        const pole = new Set(terminals.map((t) => t.split(".")[1]).filter((t) => /(^|-)(L|N|PE)$/.test(t)).map((t) => t.replace(/^(in|out)-/, "")));
        expect(pole.size, `${p.id} ${terminals}`).toBeLessThanOrEqual(1);
        const kind = pole.has("N") ? /^blu/ : pole.has("PE") ? /^giallo-verde/ : /^(marrone|nero|grigio)/;
        for (const m of materials) expect(m, `${p.id} ${terminals}`).toMatch(kind);
        if (pole.has("N") || pole.has("PE")) for (const t of terminals) expect(["interruttore", "pulsante", "deviatore", "invertitore"], p.id).not.toContain(typeOf(t));
      }
    }
  });

  it("sulla parete c'è sempre e solo un impianto, e il numero di enigmi non cambia", () => {
    for (const room of ALL_ROOMS) {
      expect(room.puzzles.some((p) => p.type === "network"), room.id).toBe(hasWall(room));
      if (!hasWall(room)) continue;
      for (let n = 0; n < 200; n++) {
        const puzzleIds = pickPuzzleIds(room.id, Math.random);
        expect(puzzleIds).toHaveLength(room.pick ?? room.puzzles.length);
        const { props, ...pub } = { ...toPublicRoom(room, { puzzleIds, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 }).scene };
        const placed = props.filter((p) => p.puzzleId).map((p) => [PUZZLES_BY_ID.get(p.puzzleId!)!.type === "network", p.type === "install-wall"]);
        expect(placed).toHaveLength(puzzleIds.length);
        expect(placed.filter(([isNetwork]) => isNetwork)).toHaveLength(1);
        for (const [isNetwork, onWall] of placed) expect(onWall).toBe(isNetwork);
        expect(pub.layout).toBe(room.scene.layout);
      }
    }
  });

  it("partite iniziate prima della parete: stessi enigmi sugli stessi arredi", () => {
    for (const room of ALL_ROOMS.filter((r) => r.role === "elettricista" && r.pick)) {
      const puzzleIds = room.puzzles.filter((p) => p.type !== "network").slice(0, room.pick).map((p) => p.id);
      const { props } = toPublicRoom(room, { puzzleIds, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 }).scene;
      const slots = room.scene.props.filter((p) => p.slot && p.type !== "install-wall");
      expect(props.filter((p) => p.puzzleId).map((p) => [p.id, p.puzzleId])).toEqual(slots.map((p, i) => [p.id, puzzleIds[i]]));
    }
  });
});
