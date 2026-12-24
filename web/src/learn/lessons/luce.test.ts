// Lezione "luce": soluzioni, passi, errori tipici, posti nella stanza, due lingue e nessun contenuto preso dalle stanze di valutazione.
import { describe, expect, it } from "vitest";
import { LAYOUT_DEFS, PROP_SIZE, footprint, itemSize, type Box } from "../../game/engine/layouts";
import { benchArea } from "../../game/engine/impianti/wall";
import { MAX_LINKS } from "../../game/puzzles/network/links";
import { builtData } from "../../game/puzzles/network/mounts";
import type { NetworkData, NetworkLink, NetworkPlace } from "../../types/api";
import { explain } from "../electric";
import { EMPTY_BUILD, type Build, type Exercise } from "../types";
import { luce } from "./luce";

const it_ = luce("it"), en = luce("en");
const all = [it_.half, it_.full, ...it_.variants];
const byId = (id: string) => all.find((e) => e.id === id)!;
const wire = (x: string): NetworkLink => { const [from, to, material = "marrone"] = x.split(" "); return { from, to, material }; };
/** La soluzione senza alcuni fili ("a.L b.L") e con altri in più. */
const but = (e: Exercise, out: string[], more: string[] = [], mounted = e.solution.mounted): Build =>
  ({ ...e.solution, mounted, links: [...e.solution.links.filter((l) => !out.includes(`${l.from} ${l.to}`)), ...more.map(wire)] });
const ids = (e: Exercise, b: Build) => e.check(b).map((p) => p.id);
const strings = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(strings) : []);
const refsOf = (data: NetworkData, b: Build) => new Set(builtData(data, b.mounted).nodes.flatMap((n) => n.terminals.map((t) => `${n.id}.${t.id}`)));

describe("lezione", () => {
  it.each(all.map((e) => [e.id, e] as const))("%s: la soluzione dà zero problemi e usa solo ciò che c'è", (_, e) => {
    expect(e.check(e.solution)).toEqual([]);
    expect(e.solution.links.length).toBeLessThanOrEqual(MAX_LINKS);
    const known = refsOf(e.data, e.solution), offered = e.data.materials.map((m) => m.id);
    for (const l of [...e.solution.links, ...(e.start?.links ?? [])]) expect([known.has(l.from), known.has(l.to), offered.includes(l.material)], JSON.stringify(l)).toEqual([true, true, true]);
    for (const [id, type] of Object.entries(e.solution.mounted)) expect([e.data.mounts!.some((m) => m.id === id), e.data.stock!.some((s) => s.type === type)]).toEqual([true, true]);
    expect(e.check(EMPTY_BUILD).length).toBeGreaterThan(0);
  });

  it("esempio: ogni passo aggiunge fili al precedente e l'ultimo è un impianto giusto", () => {
    const { data, steps } = it_.example;
    steps.slice(1).forEach((s, i) => {
      expect(s.build.links.slice(0, steps[i].build.links.length)).toEqual(steps[i].build.links);
      expect(s.build.links.length).toBeGreaterThan(steps[i].build.links.length);
    });
    const last = steps.at(-1)!.build, known = refsOf(data, last);
    for (const l of last.links) expect(known.has(l.from) && known.has(l.to)).toBe(true);
    expect(explain(data, last, last, "it")).toEqual([]);
    expect(explain(data, last, steps.at(-2)!.build, "it").map((p) => p.id)).toEqual(["earth-missing"]);
  });

  it("metà: parte dalla soluzione, con la causa vera al primo controllo", () => {
    const { start, solution } = it_.half;
    for (const l of start!.links) expect(solution.links).toContainEqual(l);
    expect(start!.links.length).toBeLessThan(solution.links.length);
    expect(ids(it_.half, start!)).toEqual(["dead-end"]);
  });

  it("indizi solo dove servono, almeno 4 varianti, domande con la risposta tra le opzioni, id unici", () => {
    expect([it_.half.hints.length, it_.full.hints.length, ...it_.variants.map((v) => v.hints.length)]).toEqual([3, 3, 0, 0, 0, 0]);
    for (const q of it_.entry) expect(q.options.map((o) => o.id)).toContain(q.answer);
    const unique = (xs: string[]) => expect(new Set(xs).size).toBe(xs.length);
    unique(all.map((e) => e.id)); unique(it_.entry.map((q) => q.id)); unique(it_.scene.props.map((p) => p.id));
    for (const { data } of [it_.example, ...all]) {
      unique([...data.nodes, ...(data.mounts ?? [])].map((n) => n.id));
      unique([...data.nodes, ...(data.mounts ?? [])].map((n) => `${n.x} ${n.y}`)); // un posto ciascuno nello schema 2D
      unique((data.stock ?? []).map((s) => s.type));
    }
  });

  it("italiano e inglese hanno la stessa struttura e testi diversi", () => {
    const shape = (x: unknown): unknown => (typeof x === "function" ? "f" : typeof x === "string" ? "" : Array.isArray(x) ? x.map(shape)
      : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, ["id", "answer", "type", "from", "to", "material", "layout", "surface"].includes(k) ? v : shape(v)])) : x);
    expect(shape(en)).toEqual(shape(it_));
    const a = strings(it_), b = strings(en);
    a.forEach((s, i) => { if (s.includes(" ")) expect(b[i], s).not.toBe(s); });
  });
});

describe("errori tipici: il primo problema è la causa vera", () => {
  const cases: [name: string, id: string, build: (e: Exercise) => Build, expected: string[]][] = [
    ["comando sul neutro", "luce-lavanderia", (e) => but(e, ["m.out-L i.1", "i.2 l.L", "m.out-N l.N"], ["m.out-N i.1 blu", "i.2 l.N blu", "m.out-L l.L"]), ["neutral-switched"]],
    ["comando in parallelo alla lampada", "luce-lavanderia", (e) => but(e, ["m.out-L i.1", "i.2 l.L"], ["m.out-L l.L", "i.1 l.L", "i.2 l.N"]), ["short"]],
    ["fase e neutro uniti", "luce-lavanderia", (e) => but(e, [], ["i.2 l.N"]), ["short"]],
    ["fase dritta alla lampada", "luce-lavanderia", (e) => but(e, ["i.2 l.L"], ["m.out-L l.L"]), ["on"]],
    ["ponte sull'interruttore", "luce-lavanderia", (e) => but(e, [], ["i.1 i.2"]), ["on"]],
    ["manca il ritorno dal comando", "luce-lavanderia", (e) => but(e, ["i.2 l.L"]), ["dead-end"]],
    ["manca il neutro", "luce-lavanderia", (e) => but(e, ["m.out-N l.N"]), ["dead-end"]],
    ["manca la fase dal quadro", "luce-lavanderia", (e) => but(e, ["q.L m.in-L"]), ["dead-end"]],
    ["fase dal quadro dritta alla lampada", "luce-lavanderia", (e) => but(e, ["q.L m.in-L"], ["q.L l.L"]), ["on"]],
    ["neutro preso prima della protezione", "luce-lavanderia", (e) => but(e, ["m.out-N l.N"], ["q.N l.N blu"]), ["protection"]],
    ["fase presa prima della protezione", "luce-lavanderia", (e) => but(e, ["m.out-L i.1"], ["q.L i.1"]), ["protection"]],
    ["fase e neutro scambiati alla lampada", "luce-lavanderia", (e) => but(e, ["i.2 l.L", "m.out-N l.N"], ["i.2 l.N", "m.out-N l.L blu"]), ["swapped"]],
    ["fase sul morsetto di terra", "luce-lavanderia", (e) => but(e, ["i.2 l.L"], ["i.2 l.PE"]), ["earth-fault"]],
    ["terra al posto del neutro", "luce-lavanderia", (e) => but(e, ["m.out-N l.N"], ["l.PE l.N blu"]), ["earth-return"]],
    ["terra mancante", "luce-lavanderia", (e) => but(e, ["q.PE l.PE"]), ["earth-missing"]],
    ["giallo-verde per la fase", "luce-lavanderia", (e) => but(e, ["i.2 l.L"], ["i.2 l.L giallo-verde"]), ["color"]],
    ["blu per la fase", "luce-lavanderia", (e) => but(e, ["i.2 l.L"], ["i.2 l.L blu"]), ["color"]],
    ["nessun filo", "luce-cantina", (e) => but(e, e.solution.links.map((l) => `${l.from} ${l.to}`)), ["empty"]],
    ["pulsante invece dell'interruttore", "luce-cantina", (e) => but(e, [], [], { soffitto: "lampada", porta: "pulsante" }), ["piece-wrong-porta"]],
    ["comando mancante, non anche la luce spenta", "luce-cantina", (e) => but(e, ["m.out-L porta.1", "porta.2 soffitto.L"], [], { soffitto: "lampada" }), ["piece-missing-porta"]],
    ["presa al posto della lampada", "luce-cantina", (e) => but(e, [], [], { soffitto: "presa", porta: "interruttore" }), ["piece-wrong-soffitto"]],
    ["pezzo di troppo", "luce-cantina", (e) => but(e, [], [], { ...e.solution.mounted, destra: "presa" }), ["piece-extra-destra"]],
    ["pezzo di troppo e neutro mancante: due cause", "luce-cantina", (e) => but(e, ["m.out-N soffitto.N"], [], { ...e.solution.mounted, destra: "presa" }), ["dead-end", "piece-extra-destra"]],
    ["lampade in serie", "luce-taverna", (e) => but(e, ["lampada-a.L lampada-b.L", "m.out-N lampada-a.N", "lampada-a.N lampada-b.N"], ["lampada-a.N lampada-b.L nero", "lampada-b.N m.out-N blu"]), ["series"]],
    ["una lampada senza neutro", "luce-taverna", (e) => but(e, ["lampada-a.N lampada-b.N"]), ["off"]],
    ["una lampada senza terra", "luce-taverna", (e) => but(e, ["lampada-a.PE lampada-b.PE"]), ["earth-missing"]],
    ["presa comandata", "luce-officina", (e) => but(e, ["s.L basso.L"], ["porta.2 basso.L marrone-2.5"]), ["control"]],
    ["lampada senza comando", "luce-officina", (e) => but(e, ["porta.2 soffitto.L"], ["s.L soffitto.L marrone-2.5"]), ["on"]],
    ["filo troppo sottile", "luce-officina", (e) => but(e, ["porta.2 soffitto.L"], ["porta.2 soffitto.L"]), ["size"]],
    ["filo fermo nella scatola", "luce-officina", (e) => but(e, ["m.out-N s.N", "s.N soffitto.N", "s.N basso.N"], ["m.out-N soffitto.N blu-2.5", "s.N basso.N blu-2.5"]), ["dead-end"]],
    ["comandi incrociati", "luce-bagno", (e) => but(e, ["porta.2 lampada-b.L", "destra.2 lampada-a.L"], ["porta.2 lampada-a.L", "destra.2 lampada-b.L"]), ["control", "control-2"]],
    ["fase su un morsetto numerato del deviatore", "luce-camera", (e) => but(e, ["m.out-L porta.C", "porta.1 letto.1"], ["m.out-L porta.1", "porta.C letto.1"]), ["control"]],
    ["un filo solo tra i deviatori", "luce-camera", (e) => but(e, ["porta.2 letto.2"]), ["control"]],
    ["deviatori sul neutro", "luce-camera", (e) => but(e, ["m.out-L porta.C", "letto.C soffitto.L", "m.out-N soffitto.N"], ["m.out-N porta.C blu", "letto.C soffitto.N blu", "m.out-L soffitto.L"]), ["neutral-switched"]],
    ["un interruttore al posto di un deviatore", "luce-camera", (e) => but(e, ["letto.C soffitto.L"], ["letto.2 soffitto.L nero"], { ...e.solution.mounted, letto: "interruttore" }), ["piece-wrong-letto"]],
  ];
  it.each(cases)("%s (%s)", (_, id, make, expected) => {
    const e = byId(id);
    expect(ids(e, make(e))).toEqual(expected);
    const english = [en.half, en.full, ...en.variants].find((x) => x.id === id)!;
    for (const p of [...e.check(make(e)), ...english.check(make(e))]) for (const text of [p.what, p.why, p.look]) expect(text, p.id).toMatch(/^[^\s:].*[.?]$/);
    expect(ids(english, make(e))).toEqual(expected);
  });
});

// ---------------------------------------------------------------- Prove a caso (seme fisso)
let seed = 7;
const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
const shuffled = <T,>(xs: T[]) => xs.map((x) => [random(1e6), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
/** Gli stessi gruppi di morsetti, con altri fili: a stella, in cascata, con i morsetti scambiabili girati. */
function rewired({ links, mounted, config }: Build, nodes: NetworkData["nodes"]): Build {
  const turned = nodes.filter((n) => ["interruttore", "deviatore"].includes(n.type) && random(2)).map((n) => n.id);
  const turn = (ref: string) => { const [id, x] = ref.split("."); return turned.includes(id) && x !== "C" ? `${id}.${x === "1" ? 2 : 1}` : ref; };
  const groups: { refs: string[]; material: string }[] = [];
  for (const l of links) {
    const [a, b] = [l.from, l.to].map((r) => groups.find((g) => g.refs.includes(r)));
    if (a && b) { if (a !== b) { a.refs.push(...b.refs); groups.splice(groups.indexOf(b), 1); } }
    else if (a ?? b) (a ?? b)!.refs.push(a ? l.to : l.from);
    else groups.push({ refs: [l.from, l.to], material: l.material });
  }
  return { mounted, config, links: shuffled(groups).flatMap(({ refs, material }) => {
    const order = shuffled(refs.filter((r) => !r.startsWith("s."))).map(turn); // la scatola è facoltativa
    return order.slice(1).map((to, i) => ({ from: order[random(i + 1)], to, material }));
  }) };
}

it("un impianto giusto cablato in un altro modo resta giusto", () => {
  for (const e of all) for (let k = 0; k < 60; k++) {
    const other = rewired(e.solution, builtData(e.data, e.solution.mounted).nodes);
    expect(e.check(other), `${e.id} ${JSON.stringify(other.links)}`).toEqual([]);
  }
});

const glob = <T,>(files: Record<string, T>): T | undefined => Object.values(files)[0];
/* eslint-disable @typescript-eslint/no-explicit-any */
const judge = glob(import.meta.glob<any>("../../../../server/src/rooms/network/check.ts", { eager: true }));
const electrician = glob(import.meta.glob<any>("../../../../server/src/rooms/role-elettricista/rooms.ts", { eager: true }));
const demo = glob(import.meta.glob<any>("../../../../server/src/rooms/demo/rooms.ts", { eager: true }));
/* eslint-enable @typescript-eslint/no-explicit-any */
const sources = Object.values(import.meta.glob<string>(["../../../../server/src/rooms/role-elettricista/*.ts", "../../../../server/src/rooms/demo/*.ts"], { query: "?raw", import: "default", eager: true }));

it.skipIf(!judge)("impianti rovinati a caso: ciò che passa il confronto severo del server passa anche qui", () => {
  let right = 0, wrong = 0;
  for (const e of all) {
    const nodes = builtData(e.data, e.solution.mounted).nodes, refs = [...refsOf(e.data, e.solution)];
    const nets = judge.netsOf(nodes, e.solution.links), groups = judge.groupsOf(nodes, nets);
    for (const n of nets) if (n.materials.some((m: string) => ["marrone", "nero"].includes(m))) n.materials = ["marrone", "nero"];
    for (let k = 0; k < 150; k++) {
      const { links } = rewired(e.solution, nodes);
      const cut = random(links.length), made = random(3) ? links.map((l, i) => (i === cut ? { ...l, to: refs[random(refs.length)] } : l)).filter((l) => l.from !== l.to) : links;
      const strict = judge.checkNetwork(nodes, { nets, groups }, made), problems = e.check({ ...e.solution, links: made });
      if (strict) { right++; expect(problems, JSON.stringify(made)).toEqual([]); } else wrong++;
    }
  }
  expect(right).toBeGreaterThan(100); expect(wrong).toBeGreaterThan(100);
});

describe.skipIf(!sources.length)("niente dalle stanze di valutazione e dalla demo", () => {
  it("nessun testo uguale", () => {
    const labels = strings([it_.scene, en.scene, ...[it_, en].flatMap((l) => [l.example.data, ...[l.half, l.full, ...l.variants].map((e) => e.data)].map(({ nodes, materials, stock }) => [nodes, materials, stock]))]);
    const texts = strings([it_, en]).filter((s) => s.includes(" ") && !labels.includes(s));
    expect(texts.length).toBeGreaterThan(120);
    for (const s of texts) for (const source of sources) expect(source.includes(s.length > 15 ? s : `"${s}"`), s).toBe(false);
  });

  it("nessun impianto uguale", () => {
    const TURN: Record<string, string> = { "interruttore.2": "interruttore.1", "pulsante.2": "pulsante.1", "deviatore.2": "deviatore.1" };
    /** gruppi di morsetti con il tipo al posto dell'id: due impianti uguali hanno la stessa firma */
    const signature = (nodes: NetworkData["nodes"], nets: { terminals: string[] }[]) => JSON.stringify(nets.map((n) => n.terminals.map((ref) => {
      const [id, x] = ref.split("."), name = `${nodes.find((o) => o.id === id)!.type}.${x}`;
      return TURN[name] ?? name;
    }).sort().join(" ")).sort());
    const taken = [electrician, demo].flatMap((m) => Object.values(m).flat(3)).flatMap((x) => [x, ...((x as { puzzles?: unknown[] })?.puzzles ?? [])]) as { type?: string; data: NetworkData; solution: { nets: { terminals: string[] }[]; mounted?: Record<string, string[]> } }[];
    const theirs = taken.filter((p) => p?.type === "network" && p.data.system === "electric")
      .map(({ data, solution }) => signature(builtData(data, Object.fromEntries(Object.entries(solution.mounted ?? {}).map(([id, [type]]) => [id, type]))).nodes, solution.nets));
    expect(theirs.length).toBeGreaterThan(5);
    const mine = [...all.map((e) => ({ data: e.data, build: e.solution })), { data: it_.example.data, build: it_.example.steps.at(-1)!.build }];
    for (const { data, build } of mine) {
      const { nodes } = builtData(data, build.mounted);
      expect(theirs).not.toContain(signature(nodes, judge.netsOf(nodes, build.links)));
    }
  });
});

// Come server/src/rooms/network/places.test.ts: ogni posto è libero, dentro la stanza e raggiungibile
describe("posti nella stanza", () => {
  const def = LAYOUT_DEFS[it_.scene.layout], W = def.width, D = def.depth, H = def.height;
  const wall = it_.scene.props.find((p) => p.type === "install-wall")!;
  const things = [
    { id: "faretto", box: footprint(0, 0, 0.16, 0.16), low: H - 0.1, top: H },
    ...def.items.filter((i) => !["tarp", "cardboard", "tape"].includes(i.k)).map((i) => {
      const [w, d, h] = itemSize(i), low = i.y === undefined ? 0 : i.y - h / 2;
      return { id: i.k as string, box: footprint(i.x, i.z, w, d, i.ry), low, top: ["lamp", "hangcables", "vduct"].includes(i.k) ? H : low + h };
    }),
    ...it_.scene.props.map((p) => ({ id: p.id, box: footprint(p.position[0], p.position[2], ...(PROP_SIZE[p.type] ?? [1.4, 0.2]), p.rotationY), low: 0, top: 2.3 })),
  ];
  const touching = (z: Box, low: number, top: number, skip = "") => things.filter(({ id, box, ...t }) => id !== skip && t.top > low && t.low < top
    && box.minX < z.maxX && box.maxX > z.minX && box.minZ < z.maxZ && box.maxZ > z.minZ).map((t) => t.id);
  const spot = ({ surface, x, y }: NetworkPlace): [number, number] =>
    surface === "ceiling" ? [x, y] : surface === "north" ? [x, -D / 2] : surface === "south" ? [-x, D / 2] : surface === "west" ? [-W / 2, -x] : [W / 2, x];

  it("arredi della scena dentro la stanza e senza sovrapposizioni", () => {
    for (const p of it_.scene.props.filter((x) => x.type !== "door")) {
      const { box } = things.find((t) => t.id === p.id)!;
      expect([box.minX >= -W / 2, box.maxX <= W / 2, box.minZ >= -D / 2, box.maxZ <= D / 2], p.id).toEqual([true, true, true, true]);
      expect(touching(box, 0, 2.3, p.id), p.id).toEqual([]);
    }
  });

  it("ogni componente e ogni punto ha il suo posto libero", () => {
    for (const { data } of [it_.example, ...all]) {
      const used = [...data.nodes, ...(data.mounts ?? [])].flatMap((n) => (n.place ? [n.place] : []));
      expect(new Set(used.map((p) => JSON.stringify(p))).size).toBe(used.length);
      expect(used.length).toBeGreaterThan(1);
      for (const place of used) {
        const [x, z] = spot(place), up = place.surface === "ceiling", side = place.surface === "west" || place.surface === "east", s = 0.44; // il pezzo più grande del banco
        const zone = up ? footprint(x, z, s, s) : footprint(x - (side ? Math.sign(x) * 0.3 : 0), z - (side ? 0 : Math.sign(z) * 0.3), s, 0.6, side ? Math.PI / 2 : 0);
        expect(touching(zone, up ? H - 0.3 : place.y - s / 2, up ? H : place.y + s / 2), JSON.stringify(place)).toEqual([]);
        const steps = Math.hypot(x - wall.position[0], z - wall.position[2]);
        expect(steps > 3 && steps < 11, JSON.stringify(place)).toBe(true);
      }
      if (!data.stock) continue;
      // banco dei pezzi di fianco alla parete, con 90 cm liberi davanti
      const { x, y, w, h } = benchArea(data.stock.length), r = wall.rotationY!, lz = 0.3;
      const zone = footprint(wall.position[0] + x * Math.cos(r) + lz * Math.sin(r), wall.position[2] - x * Math.sin(r) + lz * Math.cos(r), w, 0.9, r);
      expect(zone.minX > -W / 2 && zone.maxX < W / 2).toBe(true);
      expect(touching(zone, 0.05, y + h / 2, wall.id)).toEqual([]);
    }
  });
});
