// Pezzi da montare prima di collegare (docs/proposte/impianti.md, M-C). Se il pezzo è quello giusto lo sa solo il server.
import type { NetworkData, NetworkLink, NetworkMounted, NetworkNode } from "../../../types/api";
import { tr } from "../../text";

/** Tipo del componente finto che segna un punto di fissaggio ancora libero: non ha morsetti. */
export const FREE = "punto";
export const isMount = (data: NetworkData, id: string): boolean => !!data.mounts?.some((m) => m.id === id);

/** Impianto com'è adesso: i pezzi messi diventano componenti con l'id del loro punto. Senza punti di fissaggio sono gli stessi dati. */
export function builtData(data: NetworkData, mounted: NetworkMounted = {}): NetworkData {
  if (!data.mounts) return data;
  const points = data.mounts.map((m): NetworkNode => {
    const piece = data.stock?.find((s) => s.type === mounted[m.id]);
    return { type: FREE, w: 0.42, h: 0.42, terminals: [], ...piece, ...m, label: piece?.label ?? tr("Punto libero") };
  });
  return { ...data, nodes: [...data.nodes, ...points] };
}

const onNode = (l: NetworkLink, id: string) => l.from.startsWith(`${id}.`) || l.to.startsWith(`${id}.`);
export const hasLinks = (links: NetworkLink[], id: string): boolean => links.some((l) => onNode(l, id));

export interface Build { links: NetworkLink[]; mounted: NetworkMounted }

/** Mette un pezzo in un punto; type vuoto = lo lascia libero. I cavi del pezzo che c'era si tolgono. */
export function mountPiece({ links, mounted }: Build, id: string, type: string): Build {
  const next = { ...mounted, [id]: type };
  if (!type) delete next[id];
  return { links: links.filter((l) => !onNode(l, id)), mounted: next };
}
