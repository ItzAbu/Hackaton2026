// Mattoni comuni ai cataloghi dei ruoli senza codice (elettricista, contabile): enigmi mescolati e prop.
import { MAX_LINKS, MAX_SWAPS, groupsOf, netsOf, swapCount, terminalsOf } from "./network/check.js";
import { findMaterial, networkNode } from "./network/parts.js";
import { shuffledChoice, shuffledMatch, shuffledSequence } from "./shuffle.js";
import type { NetworkSystem, Puzzle, PuzzleView, SceneProp } from "./types.js";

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

/**
 * Impianto da costruire: si danno i componenti (id: [tipo, posto 0-7, etichetta]) e i collegamenti giusti, la soluzione si calcola qui.
 * Il materiale di un collegamento può avere alternative ("marrone|nero"): contano solo quelle offerte e valgono per tutto il gruppo di morsetti.
 */
export function network(
  h: Head, system: NetworkSystem, parts: Record<string, [type: string, cell: number, label?: string]>,
  wiring: [from: string, to: string, material: string][], offered: string[],
): Puzzle {
  const fail = (why: string): never => { throw new Error(`Impianto ${h.id}: ${why}`); };
  const nodes = Object.entries(parts).map(([id, [type, cell, label]]) =>
    /^[a-z0-9-]+$/i.test(id) ? networkNode(system, id, type, cell, label) : fail(`id non valido ${id}`));
  if (new Set(Object.values(parts).map(([, cell]) => cell)).size !== nodes.length) fail("due componenti nello stesso posto");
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
  return { ...head(h), type: "network", solution: { nets, groups }, data: { system, nodes, materials: offered.map(material) } };
}

export const door = (depth: number): SceneProp => ({ id: "porta", type: "door", position: [0, 0, -depth / 2 + 0.1], locked: true, label: "Porta" });
export const slot = (p: SceneProp): SceneProp => ({ ...p, slot: true });
export const W = Math.PI / 2; // prop alla parete ovest, guarda verso +x
export const E = -Math.PI / 2; // prop alla parete est, guarda verso -x
