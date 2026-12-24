// Collegamenti di un impianto: regole di posa e nomi da leggere. Se la rete è giusta lo sa solo il server.
import type { NetworkData, NetworkLink, NetworkNode, NetworkSystem } from "../../../types/api";

export const MAX_LINKS = 24;
/** come si chiamano quello che si posa, il punto dove si attacca e il pulsante di invio */
export const PIECE: Record<NetworkSystem, { one: string; many: string; end: string; first: string; other: string; send: string }> = {
  electric: { one: "cavo", many: "cavi", end: "morsetto", first: "il primo morsetto", other: "l'altro morsetto", send: "Prova l'impianto" },
  water: { one: "tubo", many: "tubi", end: "attacco", first: "il primo attacco", other: "l'altro attacco", send: "Prova l'impianto" },
  lan: { one: "cavo", many: "cavi", end: "porta", first: "la prima porta", other: "l'altra porta", send: "Consegna la rete" },
};

/** Stessi due morsetti, in qualsiasi verso e con qualsiasi materiale. */
export const sameLink = (a: Pick<NetworkLink, "from" | "to">, b: Pick<NetworkLink, "from" | "to">): boolean =>
  (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from);

export const PORT_TAKEN = "Questa porta è già occupata.";
/** In rete una porta tiene un cavo solo; a un morsetto se ne attaccano quanti servono. */
export const portTaken = (system: NetworkSystem, links: NetworkLink[], ref: string): boolean =>
  system === "lan" && links.some((l) => l.from === ref || l.to === ref);

/** Perché il collegamento non si può posare; null = si può. */
export function linkError(system: NetworkSystem, links: NetworkLink[], link: NetworkLink): string | null {
  if (link.from === link.to) return "Scegli due punti diversi.";
  if (links.some((l) => sameLink(l, link))) return "Questi due punti sono già collegati.";
  if (portTaken(system, links, link.from) || portTaken(system, links, link.to)) return PORT_TAKEN;
  if (links.length >= MAX_LINKS) return `Hai già posato ${MAX_LINKS} collegamenti: è il massimo.`;
  return null;
}

/** Posa un collegamento. Se non si può restituisce lo stesso elenco. */
export const addLink = (system: NetworkSystem, links: NetworkLink[], link: NetworkLink): NetworkLink[] => (linkError(system, links, link) ? links : [...links, link]);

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
