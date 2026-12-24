// Mattoni comuni ai cataloghi dei ruoli senza codice (elettricista, contabile): enigmi mescolati e prop.
import { MAX_LINKS, MAX_SWAPS, groupsOf, netsOf, swapCount, terminalsOf } from "./network/check.js";
import { checkLan, isLanConfig, onePlugEach } from "./network/lan-check.js";
import { CELLS, PARTS, findMaterial, networkNode } from "./network/parts.js";
import { shuffled, shuffledChoice, shuffledMatch, shuffledSequence } from "./shuffle.js";
import type { NetworkConfig, NetworkData, NetworkRule, NetworkSystem, Puzzle, PuzzleView, SceneProp } from "./types.js";

type Head = { id: string; level: number; skill: string; title: string; prompt: string; hints: string[] };
const EXPECTED_SEC = [60, 90, 120, 150, 180];
/** Tempo previsto di un enigma, dal livello (1-5). */
export const expectedSec = (level: number): number => EXPECTED_SEC[level - 1] ?? 120;
const head = (h: Head) => ({
  id: h.id, level: h.level, skill: h.skill, title: h.title, prompt: h.prompt, hints: h.hints,
  expectedSec: expectedSec(h.level), points: 100,
});
export const H = (id: string, level: number, skill: string, title: string, prompt: string, ...hints: [string, string]): Head => ({
  id, level, skill, title, prompt, hints,
});

/** Per i `panel` gli id delle opzioni sono q1, q2... (interruttori del quadro). */
export function choice(h: Head, options: string[], correct: number, view?: PuzzleView): Puzzle {
  const c = shuffledChoice(h.id, options, correct, view === "panel" ? (i) => `q${i + 1}` : undefined);
  return { ...head(h), type: "choice", solution: c.solution, data: { options: c.options, ...(view && { view }) } };
}

export function numeric(h: Head, value: number, unit?: string, view?: PuzzleView, tolerance = 0): Puzzle {
  return { ...head(h), type: "numeric", solution: { value, tolerance }, data: { ...(unit && { unit }), ...(view && { view }) } };
}

export function sequence(h: Head, steps: string[], view?: PuzzleView): Puzzle {
  const { items, solution } = shuffledSequence(h.id, steps);
  return { ...head(h), type: "sequence", solution, data: { items, ...(view && { view }) } };
}

export function match(h: Head, pairs: [string, string][], view?: PuzzleView): Puzzle {
  const { left, right, solution } = shuffledMatch(h.id, pairs);
  return { ...head(h), type: "match", solution, data: { left, right, ...(view && { view }) } };
}

type Fail = (why: string) => never;
/** Componenti sulla parete: id semplici, uno per posto. */
function wallNodes(fail: Fail, system: NetworkSystem, parts: Record<string, readonly [type: string, cell: number, label?: string, ...rest: unknown[]]>) {
  const nodes = Object.entries(parts).map(([id, [type, cell, label]]) =>
    /^[a-z0-9-]+$/i.test(id) ? networkNode(system, id, type, cell, label) : fail(`id non valido ${id}`));
  if (new Set(Object.values(parts).map(([, cell]) => cell)).size !== nodes.length) fail("due componenti nello stesso posto");
  return nodes;
}

type WallParts = Record<string, [type: string, cell: number, label?: string]>;
/**
 * Pezzi che monta il candidato. points: id del punto -> [tipi ammessi ("a|b", "" = resta libero), posto 0-7, dove si trova];
 * extra: pezzi offerti che non servono, anche di un altro mestiere. Il posto nella stanza è `places[<id del punto>]`.
 */
export interface MountPlan { points: Record<string, [types: string, cell: number, label: string]>; extra: string[] }

/** Dati pubblici e soluzione dei punti di fissaggio, e i pezzi giusti come componenti della parete. */
function mountPoints(fail: Fail, puzzleId: string, parts: WallParts, { points, extra }: MountPlan) {
  const list = Object.entries(points).map(([id, [types, cell, label]]) => ({ id, types: types ? types.split("|") : [], cell, label }));
  const piece = (type: string) => {
    if (!Object.hasOwn(PARTS, type)) return fail(`pezzo sconosciuto ${type}`);
    const { label, w, h, terminals } = PARTS[type];
    return { type, label, w, h, terminals };
  };
  // ordine mescolato: non si vede quali pezzi sono in più
  const stock = shuffled(`${puzzleId}|stock`, [...new Set([...list.flatMap((p) => p.types), ...extra])]).map(piece);
  const shape = (type: string) => JSON.stringify([PARTS[type].terminals.map((t) => t.id), PARTS[type].swap, PARTS[type].junction]);
  const cells = [...Object.values(parts), ...Object.values(points)].map(([, cell]) => cell);
  if (new Set(cells).size !== cells.length) fail("due componenti nello stesso posto");
  for (const { id, types, cell, label } of list) {
    if (!/^[a-z0-9-]+$/i.test(id) || Object.hasOwn(parts, id) || Object.hasOwn(PARTS, id)) fail(`id non valido per un punto: ${id}`);
    if (!CELLS[cell]) fail(`posto inesistente sulla parete: ${id}`);
    if (types.some((type) => shape(type) !== shape(types[0]))) fail(`pezzi ammessi con morsetti diversi in ${id}`);
    if (stock.some((s) => label.toLowerCase().includes(s.label.toLowerCase()))) fail(`il nome del punto ${id} dice un pezzo`);
  }
  return {
    right: Object.fromEntries(list.filter((p) => p.types.length).map((p) => [p.id, [p.types[0], p.cell]])) as WallParts,
    data: { mounts: list.map(({ id, label, cell }) => ({ id, label, ...CELLS[cell] })), stock },
    mounted: Object.fromEntries(list.map((p) => [p.id, p.types])),
  };
}

/**
 * Impianto da costruire: si danno i componenti (id: [tipo, posto 0-7, etichetta]) e i collegamenti giusti, la soluzione si calcola qui.
 * Il materiale di un collegamento può avere alternative ("marrone|nero"): contano solo quelle offerte e valgono per tutto il gruppo di morsetti.
 * Con `mount` parts sono i componenti già montati; nei collegamenti i punti si usano come gli altri componenti.
 */
export function network(
  h: Head, system: NetworkSystem, parts: WallParts,
  wiring: [from: string, to: string, material: string][], offered: string[], mount?: MountPlan,
): Puzzle {
  const fail = (why: string): never => { throw new Error(`Impianto ${h.id}: ${why}`); };
  const mounting = mount && mountPoints(fail, h.id, parts, mount);
  const nodes = wallNodes(fail, system, { ...parts, ...mounting?.right }); // l'impianto finito
  const material = (id: string) => findMaterial(system, id) ?? fail(`materiale sconosciuto ${id}`);
  const known = terminalsOf(nodes);
  const links = wiring.flatMap(([from, to, names]) => {
    for (const x of [from, to]) if (!known.has(x)) fail(`morsetto sconosciuto ${x}`);
    if (from === to) fail(`${from} collegato con sé stesso`);
    const usable = names.split("|").filter((id) => offered.includes(material(id).id));
    return usable.length ? usable.map((id) => ({ from, to, material: id })) : fail(`materiale non offerto ${names}`);
  });
  if (wiring.length === 0 || wiring.length > MAX_LINKS) fail(`collegamenti da 1 a ${MAX_LINKS}`);
  const nets = netsOf(nodes, links) ?? fail("un cavo finisce in una giunzione");
  const groups = groupsOf(nodes, nets);
  if (swapCount(groups) > MAX_SWAPS) fail("troppi morsetti scambiabili");
  return {
    ...head(h), type: "network", solution: { nets, groups, ...(mounting && { mounted: mounting.mounted }) },
    data: { system, nodes: nodes.filter((n) => Object.hasOwn(parts, n.id)), materials: offered.map(material), ...mounting?.data },
  };
}

/** Un cavo o un valore in più da mettere, in secondi. */
const LAN_STEP_SEC = 10;
type LanPart = [type: string, cell: number, label?: string, start?: Record<string, string>, locked?: Record<string, string>];
/**
 * Rete informatica da costruire: apparati (id: [tipo, posto 0-7, etichetta, valori di partenza, valori bloccati]), cavi offerti,
 * richieste [da, a, deve rispondere], regole e UNA rete giusta di esempio. Si ferma se l'esempio non va o se la rete vuota basta già.
 */
export function lan(
  h: Head, parts: Record<string, LanPart>, offered: string[], asks: [from: string, to: string, ok: boolean][], rules: NetworkRule[],
  example: { cables: [from: string, to: string, material: string][]; config?: NetworkConfig },
): Puzzle {
  const fail: Fail = (why) => { throw new Error(`Rete ${h.id}: ${why}`); };
  const nodes = wallNodes(fail, "lan", parts);
  const node = (id: string) => nodes.find((n) => n.id === id) ?? fail(`apparato sconosciuto ${id}`);
  for (const [id, [, , , start = {}, locked = {}]] of Object.entries(parts)) {
    const given = [start, locked].filter((values) => Object.keys(values).length);
    if (!given.every((values) => isLanConfig(nodes, { [id]: values }))) fail(`valori di partenza sbagliati in ${id}`);
    for (const f of node(id).fields ?? []) Object.assign(f, f.id in start && { value: start[f.id] }, f.id in locked && { value: locked[f.id], locked: true });
  }
  const name = (id: string) => (node(id).type === "internet" ? "internet" : node(id).label);
  const tests = asks.map(([from, to, ok], i) => ({ id: `t${i + 1}`, label: `Da ${name(from)} a ${name(to)}: ${ok ? "deve rispondere" : "non deve rispondere"}`, from, to, ok }));
  const materials = offered.map((id) => findMaterial("lan", id) ?? fail(`materiale sconosciuto ${id}`));
  const data: NetworkData = { system: "lan", nodes, materials, tests };

  const known = terminalsOf(nodes), config = example.config ?? {};
  const links = example.cables.map(([from, to, material]) => ({ from, to, material }));
  for (const l of links) if (!known.has(l.from) || !known.has(l.to) || !offered.includes(l.material)) fail(`cavo di esempio sbagliato ${l.from} ${l.to}`);
  if (links.length > MAX_LINKS || !onePlugEach(links)) fail("cavi di esempio: troppi, o due nella stessa porta");
  if (!isLanConfig(nodes, config)) fail("configurazione di esempio non valida");
  if (!checkLan(data, { rules }, links, config)) fail("la rete di esempio non rispetta le richieste");
  if (checkLan(data, { rules }, [], {})) fail("le richieste sono già rispettate senza fare nulla");
  const steps = links.length + Object.values(config).flatMap(Object.keys).length;
  const base = head(h);
  return { ...base, expectedSec: base.expectedSec + steps * LAN_STEP_SEC, type: "network", solution: { rules, example: { links, config } }, data: { ...data } };
}

export const door = (depth: number): SceneProp => ({ id: "porta", type: "door", position: [0, 0, -depth / 2 + 0.1], locked: true, label: "Porta" });
export const slot = (p: SceneProp): SceneProp => ({ ...p, slot: true });
export const W = Math.PI / 2; // prop alla parete ovest, guarda verso +x
export const E = -Math.PI / 2; // prop alla parete est, guarda verso -x
