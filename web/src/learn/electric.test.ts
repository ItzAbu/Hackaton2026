// Simulatore dell'impianto elettrico: componenti uguali a quelli del server, casi scritti a mano e un confronto a caso con le leggi di Kirchhoff.
import { describe, expect, it } from "vitest";
import type { NetworkData, NetworkLink } from "../types/api";
import { commandsOf, deadEnds, earthOf, explain, guardOf, simulate, type Positions, type State } from "./electric";
import { CELLS, PARTS, mount, node, piece, wires } from "./electric-parts";
import type { Build } from "./types";

const plant = (parts: Record<string, string>) => Object.entries(parts).map(([id, type], i) => node("it", id, type, i % CELLS.length));
/** "q.L i.1" con il marrone, oppure "q.L i.1 blu" */
const L = (...links: string[]): NetworkLink[] => links.map((x) => { const [from, to, material = "marrone"] = x.split(" "); return { from, to, material }; });
const when = (states: State[], positions: Positions) => states.find((s) => Object.entries(positions).every(([id, p]) => s.positions[id] === p))!;
const table = (states: State[], load: string) => states.map((s) => Number(s.loads[load].on)).join("");

const server = Object.values(import.meta.glob<Record<string, any>>("../../../server/src/rooms/network/parts.ts", { eager: true }))[0]; // eslint-disable-line @typescript-eslint/no-explicit-any
it.skipIf(!server)("componenti e fili sono quelli del server", () => {
  expect(CELLS).toEqual(server.CELLS);
  const electric = Object.entries<{ system: string }>(server.PARTS).filter(([, p]) => p.system === "electric").map(([type]) => type);
  expect(Object.keys(PARTS).sort()).toEqual(electric.sort());
  for (const type of electric) expect(node("it", "x", type, 3)).toEqual(server.networkNode("electric", "x", type, 3));
  const ids = Object.entries<{ system: string }>(server.MATERIALS).filter(([, m]) => m.system === "electric").map(([id]) => id);
  expect(ids).toHaveLength(10);
  expect(wires("it", ids)).toEqual(ids.map((id) => server.findMaterial("electric", id)));
  // in inglese cambiano solo i nomi
  const bare = (x: unknown) => JSON.stringify(x, (k, v) => (k === "label" ? "" : v));
  for (const type of electric) expect(bare(piece("en", type))).toBe(bare(piece("it", type)));
  expect(bare(wires("en", ids))).toBe(bare(wires("it", ids)));
});

describe("simulatore", () => {
  const light = plant({ q: "quadro", i: "interruttore", l: "lampada" });

  it("comando sulla fase: accesa solo da chiuso, da spenta senza tensione", () => {
    const states = simulate(light, L("q.L i.1", "i.2 l.L", "l.N q.N"));
    expect(when(states, { i: 1 }).loads.l).toEqual({ on: true, dim: false, live: false });
    expect(when(states, { i: 0 }).loads.l).toEqual({ on: false, dim: false, live: false });
    expect(commandsOf(states, "l")).toEqual(["i"]);
  });

  it("comando sul neutro: da spenta resta in tensione", () => {
    expect(when(simulate(light, L("q.N i.1", "i.2 l.N", "q.L l.L")), { i: 0 }).loads.l).toEqual({ on: false, dim: false, live: true });
  });

  it("corto circuito solo quando il comando in parallelo chiude", () => {
    const states = simulate(light, L("q.L i.1", "i.2 q.N", "q.L l.L", "q.N l.N"));
    expect([when(states, { i: 0 }).short, when(states, { i: 1 }).short]).toEqual([false, true]);
  });

  it("due deviatori e un invertitore: ogni manovra cambia lo stato", () => {
    const three = plant({ q: "quadro", a: "deviatore", x: "invertitore", b: "deviatore", l: "lampada" });
    const states = simulate(three, L("q.L a.C", "a.1 x.1", "a.2 x.2", "x.3 b.1", "x.4 b.2", "b.C l.L", "q.N l.N"));
    expect(states).toHaveLength(8);
    for (const s of states) for (const id of ["a", "x", "b"])
      expect(when(states, { ...s.positions, [id]: s.positions[id] ? 0 : 1 }).loads.l.on).toBe(!s.loads.l.on);
  });

  it("relè passo-passo: il contatto si muove solo se la bobina può ricevere corrente", () => {
    const relay = plant({ q: "quadro", p: "pulsante", k: "rele", l: "lampada" });
    const contact = ["q.L k.1", "k.2 l.L", "q.N l.N"];
    expect(table(simulate(relay, L(...contact)), "l")).toBe("00");
    const states = simulate(relay, L(...contact, "q.L p.1", "p.2 k.A1", "k.A2 q.N"));
    expect([commandsOf(states, "k"), commandsOf(states, "l")]).toEqual([["p"], ["k"]]);
  });

  it("due lampade in serie, nessuna alimentata a piena tensione", () => {
    const [s] = simulate(plant({ q: "quadro", a: "lampada", b: "lampada" }), L("q.L a.L", "a.N b.L", "b.N q.N"));
    expect([s.loads.a.dim, s.loads.b.dim, s.loads.a.on]).toEqual([true, true, false]);
  });

  it("protezione: attraversata bene, saltata, con i poli scambiati, alla rovescia", () => {
    const parts = plant({ q: "quadro", d: "differenziale", l: "lampada" });
    const judge = (...links: string[]) => { const wired = L(...links); return guardOf(parts, wired, simulate(parts, wired)[0], "l", "d"); };
    expect(judge("q.L d.in-L", "q.N d.in-N", "d.out-L l.L", "d.out-N l.N")).toBe("ok");
    expect(judge("q.L d.in-L", "d.out-L l.L", "q.N l.N")).toBe("phase-only");
    expect(judge("q.N d.in-N", "d.out-N l.N", "q.L l.L")).toBe("neutral-only");
    expect(judge("q.L l.L", "q.N l.N")).toBe("none");
    expect(judge("q.L d.in-N", "q.N d.in-L", "d.out-N l.L", "d.out-L l.N")).toBe("poles");
    expect(judge("q.L d.out-L", "q.N d.out-N", "d.in-L l.L", "d.in-N l.N")).toBe("reversed");
  });

  it("terra diretta, attraverso la scatola, interrotta o assente", () => {
    const parts = plant({ q: "quadro", i: "interruttore", s: "scatola", l: "lampada" });
    const judge = (...links: string[]) => { const wired = L(...links); return earthOf(parts, wired, simulate(parts, wired), "l"); };
    expect([judge("q.PE l.PE"), judge("q.PE s.L", "s.L l.PE"), judge("q.PE i.1", "i.2 l.PE"), judge()]).toEqual(["ok", "ok", "broken", "missing"]);
  });

  it("fili senza uscita: giunzioni, comandi e poli collegati a metà", () => {
    const parts = plant({ q: "quadro", s: "scatola", i: "interruttore", d: "deviatore", m: "magnetotermico" });
    expect(deadEnds(parts, L("q.L s.L", "s.L i.1", "q.L m.in-L", "m.out-L d.1", "d.2 q.L"))).toEqual(["i.1", "d.1", "d.2"]);
    expect(deadEnds(parts, L("q.PE s.PE", "q.N m.in-N", "q.L i.1", "i.2 q.L"))).toEqual(["s.PE", "m.in-N"]);
  });
});

describe("spiegazioni su impianti senza lezione", () => {
  const ids = (parts: Record<string, string>, right: NetworkLink[], made: NetworkLink[]) => {
    const data: NetworkData = { system: "electric", nodes: plant(parts), materials: wires("it", ["marrone", "blu", "giallo-verde"]) };
    const as = (links: NetworkLink[]): Build => ({ links, mounted: {}, config: {} });
    expect(explain(data, as(right), as(right), "it")).toEqual([]);
    const [it_, en] = (["it", "en"] as const).map((lang) => explain(data, as(right), as(made), lang));
    expect(en.map((p) => p.id)).toEqual(it_.map((p) => p.id));
    for (const p of [...it_, ...en]) expect(`${p.what}${p.why}${p.look}`, p.id).not.toMatch(/undefined|null|: \.|\s{2}/);
    return it_.map((p) => p.id);
  };
  const relay = { q: "quadro", a: "pulsante", b: "pulsante", k: "rele", l: "lampada" };
  const stairs = L("q.L a.1", "a.1 b.1", "a.2 b.2", "a.2 k.A1", "k.A2 q.N blu", "q.L k.1", "k.2 l.L", "q.N l.N blu", "q.PE l.PE giallo-verde");
  const but = (links: NetworkLink[], out: string, ...more: string[]) => [...links.filter((l) => !out.split(", ").includes(`${l.from} ${l.to}`)), ...L(...more)];

  it("luce scale con relè", () => {
    // contatto e bobina scambiano i lati: stesso funzionamento
    expect(ids(relay, stairs, but(stairs, "q.L k.1, k.2 l.L", "q.L k.2", "k.1 l.L"))).toEqual([]);
    expect(ids(relay, stairs, but(stairs, "k.A2 q.N", "k.A2 q.L"))[0]).toBe("off");
    // premendo un pulsante la fase tocca il neutro: la bobina è saltata
    expect(ids(relay, stairs, but(stairs, "", "b.2 q.N blu"))).toEqual(["short"]);
    // i due pulsanti in serie: bisogna premerli insieme
    expect(ids(relay, stairs, but(stairs, "a.1 b.1, a.2 b.2, a.2 k.A1", "a.2 b.1", "b.2 k.A1"))).toEqual(["control"]);
  });

  it("due linee con le loro protezioni: il neutro preso dall'altra linea", () => {
    const parts = { q: "quadro", a: "differenziale", b: "differenziale", l: "lampada", p: "presa" };
    const right = L("q.L a.in-L", "q.N a.in-N blu", "a.in-L b.in-L", "a.in-N b.in-N blu", "a.out-L l.L", "a.out-N l.N blu", "b.out-L p.L", "b.out-N p.N blu", "q.PE l.PE giallo-verde", "q.PE p.PE giallo-verde");
    expect(ids(parts, right, but(right, "a.out-N l.N", "b.out-N l.N blu"))).toEqual(["protection"]);
    expect(ids(parts, right, but(right, "a.out-L l.L", "b.out-L l.L"))).toEqual(["protection"]);
    // le due linee si possono invertire solo se ogni apparecchio resta dietro la sua protezione
    expect(ids(parts, right, but(right, "a.out-N l.N, b.out-N p.N", "a.out-N p.N blu", "b.out-N l.N blu"))).toEqual(["protection"]);
  });

  it("pericoli: corto diretto, fase sulla terra, carcassa in tensione, neutro sulla terra, terra come neutro", () => {
    const parts = { q: "quadro", i: "interruttore", l: "lampada" };
    const right = L("q.L i.1", "i.2 l.L", "q.N l.N blu", "q.PE l.PE giallo-verde");
    expect(ids(parts, right, but(right, "", "q.L q.N"))).toEqual(["short"]);
    expect(ids(parts, right, but(right, "", "q.L l.PE"))).toEqual(["earth-fault"]);
    expect(ids(parts, right, but(right, "q.PE l.PE", "i.2 l.PE"))).toEqual(["earth-fault"]);
    expect(ids(parts, right, but(right, "", "l.N l.PE"))).toEqual(["neutral-earth"]);
    expect(ids(parts, right, but(right, "q.N l.N", "q.PE l.N"))).toEqual(["earth-return"]);
    // fase e terra scambiate alla lampada
    expect(ids(parts, right, but(right, "i.2 l.L, q.PE l.PE", "i.2 l.PE", "q.PE l.L"))).toEqual(["earth-fault"]);
  });

  it("il corto dice quale filo o quale comando guardare", () => {
    const data: NetworkData = { system: "electric", nodes: plant({ q: "quadro", i: "interruttore", s: "scatola", l: "lampada" }), materials: wires("it", ["marrone"]) };
    const say = (...links: string[]) => explain(data, { links: [], mounted: {}, config: {} }, { links: L(...links), mounted: {}, config: {} }, "it")[0];
    expect(say("q.L s.N", "s.N l.N", "q.N s.N", "q.L i.1").look).toContain("Quadro L – Scatola di derivazione N");
    expect(say("q.L i.1", "i.2 q.N").what).toContain("Interruttore");
    expect(say("q.L i.1", "i.2 q.N").why).toContain("c'è solo «Interruttore»");
  });
});

// Calcolo indipendente: fili e contatti come resistenze piccolissime, lampade come resistenze grandi; si risolve la rete con Kirchhoff.
// Fase a 230 V, neutro a 0, terra a 1000 (valore finto): la tensione ai capi della lampada dice da sola a che cosa è collegata.
function voltages(refs: string[], wires: [string, string][], loads: [string, string][], fixed: Record<string, number>): Map<string, number> {
  const n = refs.length, at = new Map(refs.map((r, i) => [r, i]));
  const m = refs.map((_, i) => Array.from({ length: n + 1 }, (_x, j) => (i === j ? 1e-9 : 0)));
  const add = (a: number, b: number, g: number) => { m[a][a] += g; m[b][b] += g; m[a][b] -= g; m[b][a] -= g; };
  for (const [a, b] of wires) add(at.get(a)!, at.get(b)!, 1e4);
  for (const [a, b] of loads) add(at.get(a)!, at.get(b)!, 1e-2);
  for (const [r, v] of Object.entries(fixed)) { const i = at.get(r)!; m[i][i] += 1e6; m[i][n] += 1e6 * v; } // generatore con resistenza interna minima
  for (let c = 0; c < n; c++) {
    const p = m.slice(c).reduce((best, row, k) => (Math.abs(row[c]) > Math.abs(m[best][c]) ? c + k : best), c);
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]; }
  }
  return new Map(refs.map((r, i) => [r, m[i][n] / m[i][i]]));
}

it("mille impianti a caso: stesse lampade accese, stessi corti e stesse tensioni del calcolo con Kirchhoff", () => {
  let seed = 20261224;
  const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const parts = plant({ q: "quadro", i: "interruttore", d: "deviatore", e: "deviatore", m: "magnetotermico", a: "lampada", b: "lampada" });
  const refs = parts.flatMap((n) => n.terminals.map((t) => `${n.id}.${t.id}`));
  // lampade e quadro più spesso degli altri: così escono anche le serie
  const pool = [...refs, ...Array.from({ length: 5 }, () => ["q.L", "q.N", "a.L", "a.N", "b.L", "b.N"]).flat()];
  const seen = { on: 0, short: 0, live: 0, dim: 0 };
  for (let k = 0; k < 1000; k++) {
    const links = Array.from({ length: 3 + random(6) }, () => ({ from: pool[random(pool.length)], to: pool[random(pool.length)], material: "marrone" })).filter((l) => l.from !== l.to);
    for (const s of simulate(parts, links)) {
      const closed: [string, string][] = [["m.in-L", "m.out-L"], ["m.in-N", "m.out-N"], ...links.map((l): [string, string] => [l.from, l.to])];
      if (s.positions.i) closed.push(["i.1", "i.2"]);
      for (const id of ["d", "e"]) closed.push([`${id}.C`, `${id}.${s.positions[id] + 1}`]);
      const v = voltages(refs, closed, [["a.L", "a.N"], ["b.L", "b.N"]], { "q.L": 230, "q.N": 0, "q.PE": 1000 });
      // in corto il generatore non tiene più la sua tensione, comprese le terre
      const held = (["q.L", "q.N", "q.PE"] as const).every((r, i) => Math.abs(v.get(r)! - [230, 0, 1000][i]) < 0.05);
      const touching = ["q.L", "q.N", "q.PE"].some((r) => s.at(r).includes(" "));
      expect(touching, JSON.stringify(links)).toBe(!held);
      if (s.short) seen.short++;
      if (touching) continue;
      for (const id of ["a", "b"]) {
        const x = v.get(`${id}.L`)!, y = v.get(`${id}.N`)!, { on, dim, live } = s.loads[id];
        expect(on, JSON.stringify([links, s.positions, id, x, y])).toBe(Math.abs(Math.abs(x - y) - 230) < 0.1 && Math.min(Math.abs(x), Math.abs(y)) < 0.1);
        // lontano dalla terra finta: in serie = una parte della tensione; in tensione da spenta = volt su un morsetto e niente corrente
        if (Math.max(x, y) < 230.1) expect(dim, JSON.stringify([links, s.positions, id, x, y])).toBe(!on && Math.abs(x - y) > 1);
        if (Math.max(x, y) < 230.1 && !on && !dim) expect(live).toBe(Math.max(x, y) > 1);
        seen.on += Number(on); seen.dim += Number(dim); seen.live += Number(live);
      }
    }
  }
  for (const [what, count] of Object.entries(seen)) expect(count, what).toBeGreaterThan(20);
});

it("i punti di fissaggio vuoti non danno errori", () => {
  const data: NetworkData = {
    system: "electric", nodes: plant({ q: "quadro" }), materials: wires("it", ["marrone"]),
    mounts: [mount("alto", "In alto", 1, { surface: "ceiling", x: 0, y: 0 })], stock: [piece("it", "lampada"), piece("it", "presa")],
  };
  const right: Build = { links: L("q.L alto.L", "q.N alto.N blu", "q.PE alto.PE giallo-verde"), mounted: { alto: "lampada" }, config: {} };
  const ids = (b: Partial<Build>) => explain(data, right, { links: [], mounted: {}, config: {}, ...b }, "it").map((p) => p.id);
  expect(ids({})).toEqual(["piece-missing-alto"]);
  expect(ids({ mounted: { alto: "lampada" } })).toEqual(["empty"]);
  expect(ids({ mounted: { alto: "presa" }, links: right.links })).toEqual(["piece-wrong-alto"]);
});
