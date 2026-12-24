// Impianto da costruire: componenti, materiali e rete giusta di un'attività (docs/proposte/impianti.md).
import type { NetworkData, NetworkSystem } from "../../types/api";
import type { NetworkActivity, NetworkCatalog } from "./types";

/** senza "lan": le reti informatiche in "Crea stanza" non ci sono ancora */
export const SYSTEMS: Partial<Record<NetworkSystem, string>> = { electric: "Elettrico", water: "Idraulico" };
export const MAX_MATERIALS = 6;

/** Nome di un posto della parete, es. "In alto, 2 da sinistra". */
export const cellName = (cell: number): string => `${cell < 4 ? "In alto" : "In basso"}, ${(cell % 4) + 1}`;

/** Mette, cambia o toglie (type vuoto) il componente di un posto. I collegamenti del componente che c'era spariscono. */
export function setNode(a: NetworkActivity, cell: number, type: string): NetworkActivity {
  const old = a.nodes.find((n) => n.cell === cell);
  const nodes = a.nodes.filter((n) => n !== old);
  const links = old ? a.links.filter((l) => ![l.from, l.to].some((t) => t.startsWith(`${old.id}.`))) : a.links;
  if (!type) return { ...a, nodes, links };
  let n = 1;
  while (nodes.some((x) => x.id === `n${n}`)) n++;
  return { ...a, nodes: [...nodes, { id: `n${n}`, type, cell }], links };
}

/** I materiali restano nell'ordine del catalogo, così le bobine non si spostano a ogni clic. */
export function toggleMaterial(a: NetworkActivity, id: string, catalog: NetworkCatalog): NetworkActivity {
  const on = (m: string) => (m === id ? !a.materials.includes(m) : a.materials.includes(m));
  return { ...a, materials: catalog.materials.map((m) => m.id).filter(on) };
}

/** La parete com'è per il candidato: componenti e materiali, senza la rete giusta. */
export function networkData(a: NetworkActivity, { parts, materials, cells }: NetworkCatalog): NetworkData {
  return {
    system: a.system,
    nodes: a.nodes.flatMap(({ id, type, cell, label }) => {
      const part = parts.find((p) => p.type === type && p.system === a.system);
      if (!part || !cells[cell]) return [];
      const { w, h, terminals } = part;
      return [{ id, type, label: label?.trim() || part.label, ...cells[cell], w, h, terminals }];
    }),
    materials: materials.filter((m) => m.system === a.system && a.materials.includes(m.id)).map(({ id, label, color, color2, size }) => ({ id, label, color, ...(color2 && { color2 }), size })),
  };
}
