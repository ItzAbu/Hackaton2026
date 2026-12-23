// Collegamenti di un impianto: regole di posa e nomi da leggere. Se la rete è giusta lo sa solo il server.
import type { NetworkData, NetworkLink, NetworkNode, NetworkSystem } from "../../../types/api";

export const MAX_LINKS = 24;
/** come si chiamano quello che si posa e il punto dove si attacca */
export const PIECE: Record<NetworkSystem, { one: string; many: string; end: string }> = {
  electric: { one: "cavo", many: "cavi", end: "morsetto" }, water: { one: "tubo", many: "tubi", end: "attacco" },
};

/** Stessi due morsetti, in qualsiasi verso e con qualsiasi materiale. */
export const sameLink = (a: Pick<NetworkLink, "from" | "to">, b: Pick<NetworkLink, "from" | "to">): boolean =>
  (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from);

/** Perché il collegamento non si può posare; null = si può. */
export function linkError(links: NetworkLink[], link: NetworkLink): string | null {
  if (link.from === link.to) return "Scegli due punti diversi.";
  if (links.some((l) => sameLink(l, link))) return "Questi due punti sono già collegati.";
  if (links.length >= MAX_LINKS) return `Hai già posato ${MAX_LINKS} collegamenti: è il massimo.`;
  return null;
}

/** Posa un collegamento. Se non si può restituisce lo stesso elenco. */
export const addLink = (links: NetworkLink[], link: NetworkLink): NetworkLink[] => (linkError(links, link) ? links : [...links, link]);

export const removeLink = (links: NetworkLink[], index: number): NetworkLink[] => links.filter((_, i) => i !== index);

export function findTerminal(data: NetworkData, ref: string) {
  for (const node of data.nodes) {
    const terminal = node.terminals.find((t) => `${node.id}.${t.id}` === ref);
    if (terminal) return { node, terminal };
  }
  return undefined;
}

/** Etichetta del componente, con un numero se più componenti si chiamano uguale: "Lampada (2)". */
export function nodeName(data: NetworkData, node: NetworkNode): string {
  const same = data.nodes.filter((n) => n.label === node.label);
  return same.length > 1 ? `${node.label} (${same.indexOf(node) + 1})` : node.label;
}

/** "Quadro L" */
export function terminalName(data: NetworkData, ref: string): string {
  const f = findTerminal(data, ref);
  return f ? `${nodeName(data, f.node)} ${f.terminal.label}` : ref;
}

export const materialName = (data: NetworkData, id: string): string => data.materials.find((m) => m.id === id)?.label ?? id;

/** "Quadro L con Interruttore 1, marrone" */
export const linkName = (data: NetworkData, l: NetworkLink): string =>
  `${terminalName(data, l.from)} con ${terminalName(data, l.to)}, ${materialName(data, l.material)}`;
