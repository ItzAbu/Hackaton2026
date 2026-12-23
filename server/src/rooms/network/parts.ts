// Componenti, materiali e posti della parete per impianti (docs/proposte/impianti.md). Misure in metri.
import type { NetworkMaterial, NetworkNode, NetworkSystem, NetworkTerminal } from "../types.js";

export interface NetworkPart {
  system: NetworkSystem; label: string; w: number; h: number; terminals: NetworkTerminal[];
  /** morsetti che si possono scambiare tra loro */
  swap?: string[][];
  /** morsetti facoltativi: servono solo a unire più cavi o tubi */
  junction?: true;
}

const t = (id: string, x: number, y: number, label = id): NetworkTerminal => ({ id, label, x, y });
/** Protezioni a due poli: si entra da sopra, si esce da sotto. */
const twoPoles = [t("in-L", -0.08, 0.2, "Ingresso L"), t("in-N", 0.08, 0.2, "Ingresso N"), t("out-L", -0.08, -0.2, "Uscita L"), t("out-N", 0.08, -0.2, "Uscita N")];
const lnpe = (y: number) => [t("L", -0.15, y), t("N", 0, y), t("PE", 0.15, y)];
const inOut = (x: number) => [t("in", -x, 0, "Ingresso"), t("out", x, 0, "Uscita")];
/** Attacchi dell'acqua come nella realtà: calda a sinistra, fredda a destra. */
const taps = (x: number, y: number) => [t("fredda", x, y, "Attacco acqua fredda"), t("calda", -x, y, "Attacco acqua calda")];
const drain = (x: number, y: number) => t("scarico", x, y, "Scarico");

export const PARTS: Record<string, NetworkPart> = {
  quadro: { system: "electric", label: "Quadro", w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
  magnetotermico: { system: "electric", label: "Magnetotermico", w: 0.36, h: 0.56, terminals: twoPoles },
  differenziale: { system: "electric", label: "Differenziale", w: 0.36, h: 0.56, terminals: twoPoles },
  interruttore: { system: "electric", label: "Interruttore", w: 0.34, h: 0.4, terminals: [t("1", -0.08, -0.13), t("2", 0.08, -0.13)], swap: [["1", "2"]] },
  pulsante: { system: "electric", label: "Pulsante", w: 0.34, h: 0.4, terminals: [t("1", -0.08, -0.13), t("2", 0.08, -0.13)], swap: [["1", "2"]] },
  deviatore: { system: "electric", label: "Deviatore", w: 0.34, h: 0.44, terminals: [t("C", 0, 0.15, "Comune"), t("1", -0.08, -0.15), t("2", 0.08, -0.15)], swap: [["1", "2"]] },
  invertitore: {
    system: "electric", label: "Invertitore", w: 0.34, h: 0.44,
    terminals: [t("1", -0.08, 0.15), t("2", 0.08, 0.15), t("3", -0.08, -0.15), t("4", 0.08, -0.15)], swap: [["1", "2"], ["3", "4"]],
  },
  rele: {
    system: "electric", label: "Relè", w: 0.36, h: 0.56,
    terminals: [t("A1", -0.08, 0.2, "Bobina A1"), t("A2", 0.08, 0.2, "Bobina A2"), t("1", -0.08, -0.2, "Contatto 1"), t("2", 0.08, -0.2, "Contatto 2")],
    swap: [["A1", "A2"], ["1", "2"]],
  },
  lampada: { system: "electric", label: "Lampada", w: 0.44, h: 0.44, terminals: lnpe(0.13) },
  presa: { system: "electric", label: "Presa", w: 0.44, h: 0.4, terminals: lnpe(-0.13) },
  scatola: { system: "electric", label: "Scatola di derivazione", w: 0.46, h: 0.32, terminals: lnpe(0), junction: true },

  arrivo: { system: "water", label: "Arrivo acqua", w: 0.3, h: 0.3, terminals: [t("out", 0, -0.08, "Uscita")] },
  contatore: { system: "water", label: "Contatore", w: 0.44, h: 0.34, terminals: inOut(0.17) },
  filtro: { system: "water", label: "Filtro", w: 0.4, h: 0.5, terminals: inOut(0.15) },
  riduttore: { system: "water", label: "Riduttore di pressione", w: 0.4, h: 0.4, terminals: inOut(0.15) },
  sifone: { system: "water", label: "Sifone", w: 0.4, h: 0.4, terminals: inOut(0.15) },
  valvola: { system: "water", label: "Valvola", w: 0.4, h: 0.3, terminals: [t("1", -0.15, 0), t("2", 0.15, 0)], swap: [["1", "2"]] },
  collettore: {
    system: "water", label: "Collettore", w: 0.56, h: 0.36,
    terminals: [t("in", -0.22, 0.08, "Ingresso"), t("1", -0.15, -0.12, "Uscita 1"), t("2", 0, -0.12, "Uscita 2"), t("3", 0.15, -0.12, "Uscita 3")], swap: [["1", "2", "3"]],
  },
  scaldabagno: { system: "water", label: "Scaldabagno", w: 0.44, h: 0.6, terminals: taps(0.1, -0.26) },
  miscelatore: { system: "water", label: "Miscelatore", w: 0.44, h: 0.36, terminals: taps(0.12, -0.1) },
  lavabo: { system: "water", label: "Lavabo", w: 0.56, h: 0.5, terminals: [...taps(0.16, -0.18), drain(0, -0.18)] },
  doccia: { system: "water", label: "Doccia", w: 0.5, h: 0.6, terminals: [...taps(0.14, 0), drain(0, -0.26)] },
  wc: { system: "water", label: "WC", w: 0.44, h: 0.6, terminals: [t("fredda", 0.14, 0.2, "Attacco acqua fredda"), drain(0, -0.24)] },
  lavatrice: { system: "water", label: "Lavatrice", w: 0.56, h: 0.6, terminals: [t("fredda", -0.14, 0.24, "Attacco acqua fredda"), drain(0.14, 0.24)] },
  raccordo: { system: "water", label: "Raccordo", w: 0.22, h: 0.22, terminals: [t("g", 0, 0, "Giunzione")], junction: true },
  colonna: { system: "water", label: "Colonna di scarico", w: 0.3, h: 0.6, terminals: [t("in", 0, 0, "Ingresso")] },
};

const WIRES: [string, string, string, string?][] = [
  ["marrone", "marrone", "#7a4522"], ["nero", "nero", "#1f1f22"], ["grigio", "grigio", "#8d9297"], ["blu", "blu", "#2b6fd4"],
  ["giallo-verde", "giallo-verde", "#e6cf1c", "#2f9e44"],
];
const wires = (suffix: string, section: string, size: number) => WIRES.map(([id, name, color, color2]) =>
  [id + suffix, { system: "electric", label: `Filo ${name} da ${section} mm²`, color, ...(color2 && { color2 }), size }] as const);
const pipe = (label: string, color: string, size: number) => ({ system: "water", label, color, size }) as const;

/** L'etichetta dice colore e misura, mai a che cosa serve. */
export const MATERIALS: Record<string, Omit<NetworkMaterial, "id"> & { system: NetworkSystem }> = {
  ...Object.fromEntries([...wires("", "1,5", 0.018), ...wires("-2.5", "2,5", 0.028)]),
  fredda: pipe("Tubo blu da 20 mm", "#2f7fd1", 0.03),
  calda: pipe("Tubo rosso da 20 mm", "#cf3f2e", 0.03),
  "scarico-40": pipe("Tubo grigio da 40 mm", "#a9afb5", 0.045),
  "scarico-110": pipe("Tubo grigio da 110 mm", "#747c84", 0.09),
};

/** Posti della parete: 0-3 in alto, 4-7 in basso, da sinistra. */
export const CELLS = [1.75, 0.95].flatMap((y) => [-1.15, -0.38, 0.38, 1.15].map((x) => ({ x, y })));

// hasOwn: tipi e materiali arrivano anche dalle bozze delle aziende ("constructor" non è un componente)
export const findPart = (system: NetworkSystem, type: string): NetworkPart | undefined =>
  Object.hasOwn(PARTS, type) && PARTS[type].system === system ? PARTS[type] : undefined;
export const findMaterial = (system: NetworkSystem, id: string): NetworkMaterial | undefined => {
  if (!Object.hasOwn(MATERIALS, id) || MATERIALS[id].system !== system) return undefined;
  const { system: _system, ...material } = MATERIALS[id];
  return { id, ...material };
};

export function networkNode(system: NetworkSystem, id: string, type: string, cell: number, label?: string): NetworkNode {
  const part = findPart(system, type);
  const place = CELLS[cell];
  if (!part) throw new Error(`Componente sconosciuto: ${id} (${type})`);
  if (!place) throw new Error(`Posto inesistente sulla parete: ${id} (${cell})`);
  return { id, type, label: label || part.label, ...place, w: part.w, h: part.h, terminals: part.terminals };
}

/** Quello che serve all'editor delle stanze delle aziende. */
export const NETWORK_CATALOG = {
  parts: Object.entries(PARTS).map(([type, { system, label, w, h, terminals }]) => ({ system, type, label, w, h, terminals })),
  materials: Object.entries(MATERIALS).map(([id, m]) => ({ id, ...m })),
  cells: CELLS,
};
