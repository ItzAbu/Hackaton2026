// Pezzi da scegliere e montare prima di collegare (docs/proposte/impianti.md, M-C).
import { describe, expect, it } from "vitest";
import { evaluatePuzzle } from "../answer.js";
import { H, network, type MountPlan } from "../build.js";
import { activitySchema } from "../custom/draft.js";
import { ELECTRICIAN_NETWORK_PUZZLES } from "../role-elettricista/rooms.js";
import type { NetworkData, NetworkMounted, NetworkSolution, Puzzle } from "../types.js";
import { solvedAnswer } from "./check.js";
import { PARTS } from "./parts.js";

const right = { valid: true, correct: true };
const wrong = { valid: true, correct: false };
const invalid = { valid: false, correct: false };
const h = H("prova-montaggio", 1, "circuiti", "Punto luce", "Monta e collega.", "uno", "due");
const plan: MountPlan = {
  points: { alto: ["lampada", 1, "In alto"], porta: ["interruttore|pulsante", 5, "Accanto alla porta"], basso: ["", 6, "In basso"] },
  extra: ["presa", "valvola"],
};
const wiring: [string, string, string][] = [["q.L", "porta.1", "marrone"], ["porta.2", "alto.L", "marrone"], ["q.N", "alto.N", "blu"]];
const make = (mount: Partial<MountPlan> = {}, links = wiring) => network(h, "electric", { q: ["quadro", 0] }, links, ["marrone", "blu"], { ...plan, ...mount });
const puzzle = make();
const links = wiring.map(([from, to, material]) => ({ from, to, material }));
const good = { alto: "lampada", porta: "interruttore" };
const judge = (mounted: unknown, wires: unknown = links) => evaluatePuzzle(puzzle, { links: wires, mounted });

describe("controllo dei pezzi montati", () => {
  it("pezzi e collegamenti giusti, con ogni tipo ammesso e i morsetti scambiabili", () => {
    expect(judge(good)).toEqual(right);
    expect(judge({ ...good, porta: "pulsante" })).toEqual(right);
    expect(judge(good, [{ ...links[0], to: "porta.2" }, { ...links[1], from: "porta.1" }, links[2]])).toEqual(right);
  });

  it("pezzo sbagliato, mancante o in un punto da lasciare libero: solo non corretto", () => {
    expect(judge({ ...good, alto: "presa" })).toEqual(wrong); // stessi morsetti della lampada, collegamenti giusti
    expect(judge({ ...good, basso: "presa" })).toEqual(wrong);
    expect(judge({ ...good, basso: "valvola" })).toEqual(wrong);
    expect(judge({ alto: "lampada" }, [links[2]])).toEqual(wrong);
    expect(judge({}, [])).toEqual(wrong);
  });

  it("pezzi giusti ma collegamenti sbagliati", () => {
    expect(judge(good, [])).toEqual(wrong);
    expect(judge(good, links.slice(1))).toEqual(wrong);
    expect(judge(good, [{ ...links[0], material: "blu" }, ...links.slice(1)])).toEqual(wrong);
  });

  it("collegamenti solo a morsetti di pezzi montati", () => {
    expect(judge({ alto: "lampada" })).toEqual(invalid);
    expect(judge({ ...good, porta: "valvola", alto: "valvola" })).toEqual(invalid); // la valvola non ha L e N
    expect(judge(good, [...links, { from: "q.L", to: "basso.L", material: "marrone" }])).toEqual(invalid);
  });

  it("formato non valido e input ostili", () => {
    const huge = "a".repeat(1_000_000);
    for (const mounted of [
      undefined, null, "alto", 3, [], ["lampada"], { ...good, tetto: "lampada" }, { ...good, q: "quadro" }, { ...good, alto: "router" }, { ...good, alto: "constructor" },
      { ...good, alto: ["lampada"] }, { ...good, alto: { type: "lampada" } }, { ...good, alto: null }, { ...good, basso: "" }, { ...good, [huge]: "lampada" }, { ...good, alto: huge },
      JSON.parse('{"alto":"lampada","porta":"interruttore","__proto__":"presa"}'), JSON.parse('{"alto":"__proto__","porta":"interruttore"}'), { ...good, constructor: "presa" },
    ]) expect(judge(mounted), JSON.stringify(mounted)?.slice(0, 80)).toEqual(invalid);
    expect(evaluatePuzzle(puzzle, { links })).toEqual(invalid);
    expect(evaluatePuzzle(puzzle, { links, mounted: good, altro: 1 })).toEqual(invalid);
  });

  it("un impianto senza punti di fissaggio resta come prima", () => {
    const plain = network(h, "electric", { q: ["quadro", 0], l: ["lampada", 1] }, [["q.L", "l.L", "marrone"]], ["marrone"]);
    const wires = [{ from: "q.L", to: "l.L", material: "marrone" }];
    expect(Object.keys(plain.data)).toEqual(["system", "nodes", "materials"]);
    expect(Object.keys(plain.solution)).toEqual(["nets", "groups"]);
    expect(evaluatePuzzle(plain, { links: wires })).toEqual(right);
    expect(evaluatePuzzle(plain, { links: wires, mounted: {} })).toEqual(invalid);
  });
});

describe("scrivere un impianto da montare", () => {
  it("dati pubblici: punti, pezzi mescolati una volta sola, solo i nodi già montati; la soluzione a parte", () => {
    const data = puzzle.data as unknown as NetworkData;
    expect(data.nodes.map((n) => n.id)).toEqual(["q"]);
    expect(data.mounts).toEqual([{ id: "alto", label: "In alto", x: -0.38, y: 1.75 }, { id: "porta", label: "Accanto alla porta", x: -0.38, y: 0.95 }, { id: "basso", label: "In basso", x: 0.38, y: 0.95 }]);
    expect(data.stock!.map((s) => s.type).sort()).toEqual(["interruttore", "lampada", "presa", "pulsante", "valvola"]);
    const { label, w, h: height, terminals } = PARTS.lampada;
    expect(data.stock!.find((s) => s.type === "lampada")).toEqual({ type: "lampada", label, w, h: height, terminals });
    expect((puzzle.solution as NetworkSolution).mounted).toEqual({ alto: ["lampada"], porta: ["interruttore", "pulsante"], basso: [] });
  });

  const { alto, porta, basso } = plan.points;
  it.each<[string, () => Puzzle]>([
    ["pezzo in più sconosciuto", () => make({ extra: ["constructor"] })],
    ["pezzo giusto dell'altro genere", () => make({ points: { porta, alto: ["lavabo", 1, "In alto"] } })],
    ["pezzi ammessi con morsetti diversi", () => make({ points: { porta, alto: ["lampada|interruttore", 1, "In alto"] } })],
    ["posto occupato da un componente", () => make({ points: { alto, porta, basso: ["", 0, "In basso"] } })],
    ["posto inesistente", () => make({ points: { alto, porta, basso: ["", 8, "In basso"] } })],
    ["id già usato", () => make({ points: { alto, porta, q: basso } })],
    ["id che dice il pezzo", () => make({ points: { alto, porta, presa: basso } })],
    ["id con un punto", () => make({ points: { alto, porta, "a.b": basso } })],
    ["nome del punto che dice il pezzo", () => make({ points: { alto, porta, basso: ["", 6, "Per la presa"] } })],
    ["collegamento a un punto da lasciare libero", () => make({}, [...wiring, ["q.L", "basso.L", "marrone"]])],
  ])("errore: %s", (_name, build) => expect(build).toThrow(/Impianto prova-montaggio|Componente sconosciuto/));

  it("Crea stanza non offre il montaggio: una bozza con i punti si rifiuta", () => {
    const base = { title: "x", prompt: "x", skill: "logica", level: 1, hints: [], kind: "network", system: "electric", nodes: [], links: [], materials: [] };
    expect(activitySchema.safeParse(base).success).toBe(true);
    expect(activitySchema.safeParse({ ...base, mounts: [] }).success).toBe(false);
  });
});

describe("prove del catalogo", () => {
  const all = ELECTRICIAN_NETWORK_PUZZLES.filter((p) => p.data.mounts);

  it("ogni pezzo diverso da quello giusto, in ogni punto, è un errore", () => {
    expect(all.map((p) => p.id)).toEqual(["el-1-20", "el-1-22", "el-2-20", "el-3-20", "el-4-20"]);
    for (const p of all) {
      const { links: wires, mounted } = solvedAnswer(p.solution as NetworkSolution);
      const { mounts, stock } = p.data as unknown as NetworkData;
      const verdict = (m: NetworkMounted) => evaluatePuzzle(p, { links: wires, mounted: m }).correct;
      expect(verdict(mounted!), p.id).toBe(true);
      for (const { id } of mounts!) for (const { type } of stock!)
        if (mounted![id] !== type) expect(verdict({ ...mounted!, [id]: type }), `${p.id} ${id} ${type}`).toBe(false);
      expect(mounts!.length).toBeGreaterThan(Object.keys(mounted!).length); // almeno un punto resta libero
      if (p.level === 1) expect(stock!.some((s) => PARTS[s.type].system !== "electric")).toBe(true);
    }
  });

  it("el-1-20 a mano: quadro, interruttore, lampada; con il pulsante no", () => {
    const wires = [["parete.L", "banco.2", "nero"], ["banco.1", "soffitto.L", "marrone"], ["parete.N", "soffitto.N", "blu"], ["parete.PE", "soffitto.PE", "giallo-verde"]]
      .map(([from, to, material]) => ({ from, to, material }));
    const mounted = { parete: "quadro", banco: "interruttore", soffitto: "lampada" };
    expect(evaluatePuzzle(all[0], { links: wires, mounted })).toEqual(right);
    expect(evaluatePuzzle(all[0], { links: wires, mounted: { ...mounted, banco: "pulsante" } })).toEqual(wrong);
  });
});
