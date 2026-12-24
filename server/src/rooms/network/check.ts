// Confronto tra i collegamenti posati e la soluzione: contano i gruppi di morsetti uniti, non i singoli cavi.
import type { NetworkData, NetworkLink, NetworkMounted, NetworkNode, NetworkSolution } from "../types.js";
import { PARTS } from "./parts.js";

export const MAX_LINKS = 24;
/** Tetto agli scambi di morsetti da provare: chi scrive un enigma non può superarlo, quindi il controllo li prova sempre tutti. */
export const MAX_SWAPS = 4096;

export const terminalsOf = (nodes: NetworkNode[]) => new Set(nodes.flatMap((n) => n.terminals.map((t) => `${n.id}.${t.id}`)));

/** Gruppi di morsetti uniti, senza quelli delle giunzioni. null se un cavo finisce solo in una giunzione. */
export function netsOf(nodes: NetworkNode[], links: NetworkLink[]): NetworkSolution["nets"] | null {
  const junctions = terminalsOf(nodes.filter((n) => PARTS[n.type]?.junction));
  const near = new Map<string, Set<string>>();
  for (const { from, to } of links) for (const [a, b] of [[from, to], [to, from]]) near.set(a, (near.get(a) ?? new Set()).add(b));
  if ([...near].some(([terminal, others]) => junctions.has(terminal) && others.size < 2)) return null;

  const nets: NetworkSolution["nets"] = [];
  const seen = new Set<string>();
  for (const start of near.keys()) {
    if (seen.has(start)) continue;
    const group = new Set([start]);
    for (const x of group) for (const y of near.get(x)!) group.add(y); // un Set si può allungare mentre lo si scorre
    group.forEach((x) => seen.add(x));
    const terminals = [...group].filter((x) => !junctions.has(x)).sort();
    if (terminals.length < 2) return null;
    nets.push({ terminals, materials: [...new Set(links.filter((l) => group.has(l.from)).map((l) => l.material))] });
  }
  return nets;
}

/** Morsetti intercambiabili dei componenti usati nella soluzione. */
export function groupsOf(nodes: NetworkNode[], nets: NetworkSolution["nets"]): string[][] {
  const used = new Set(nets.flatMap((n) => n.terminals));
  return nodes.flatMap((n) => (PARTS[n.type]?.swap ?? []).map((g) => g.map((id) => `${n.id}.${id}`))).filter((g) => g.some((x) => used.has(x)));
}

const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
export const swapCount = (groups: string[][]) => groups.reduce((total, g) => total * factorial(g.length), 1);

const permutations = (xs: string[]): string[][] =>
  xs.length < 2 ? [xs] : xs.flatMap((x, i) => permutations(xs.filter((_, j) => j !== i)).map((rest) => [x, ...rest]));

/** true se i collegamenti danno gli stessi gruppi della soluzione, con i materiali ammessi (formato già controllato). */
export function checkNetwork(nodes: NetworkNode[], solution: NetworkSolution, links: NetworkLink[]): boolean {
  const built = netsOf(nodes, links);
  if (!built || built.length !== solution.nets.length) return false;
  const key = (terminals: string[]) => [...terminals].sort().join(" ");
  const allowed = new Map(solution.nets.map((n) => [key(n.terminals), n.materials]));
  const swapped = new Map<string, string>();
  const matches = () => built.every((net) => {
    const materials = allowed.get(key(net.terminals.map((x) => swapped.get(x) ?? x)));
    return materials !== undefined && net.materials.every((m) => materials.includes(m));
  });
  const tryFrom = (i: number): boolean => {
    const group = solution.groups[i];
    if (!group) return matches();
    return permutations(group).some((order) => {
      group.forEach((x, k) => swapped.set(x, order[k]));
      return tryFrom(i + 1);
    });
  };
  return tryFrom(0);
}

/** Nodi già montati più i pezzi del candidato, che prendono l'id del loro punto. null se il formato è sbagliato o un punto o un pezzo non esiste. */
export function withMounted({ nodes, mounts = [], stock = [] }: NetworkData, mounted: unknown): NetworkNode[] | null {
  if (typeof mounted !== "object" || mounted === null || Array.isArray(mounted)) return null;
  const added: NetworkNode[] = [];
  for (const [id, type] of Object.entries(mounted)) { // chiavi proprie: "__proto__" è un punto sconosciuto come gli altri
    const point = mounts.find((m) => m.id === id);
    const piece = stock.find((s) => s.type === type);
    if (!point || !piece) return null;
    added.push({ ...piece, id, x: point.x, y: point.y });
  }
  return [...nodes, ...added];
}

/** true se ogni punto ha un pezzo ammesso e quelli da lasciare liberi sono vuoti (formato già controllato). */
export const piecesFit = ({ mounted: allowed = {} }: NetworkSolution, mounted: NetworkMounted): boolean =>
  Object.entries(allowed).every(([id, types]) => (types.length ? types.includes(mounted[id]) : !Object.hasOwn(mounted, id)));

/** Una risposta giusta, in cascata: per i test e per le prove automatiche. */
export const solvedLinks = ({ nets }: NetworkSolution): NetworkLink[] =>
  nets.flatMap(({ terminals, materials }) => terminals.slice(1).map((to, i) => ({ from: terminals[i], to, material: materials[0] })));

/** Come solvedLinks, con i pezzi da montare se ce ne sono: la risposta intera. */
export const solvedAnswer = (solution: NetworkSolution): { links: NetworkLink[]; mounted?: NetworkMounted } => ({
  links: solvedLinks(solution),
  ...(solution.mounted && { mounted: Object.fromEntries(Object.entries(solution.mounted).flatMap(([id, [type]]) => (type ? [[id, type]] : []))) }),
});
