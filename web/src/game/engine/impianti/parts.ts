// Aspetto dei componenti, tutto qui: un elenco di pezzi per ogni tipo, in coordinate del componente (centro in x e y, z = 0 sulla superficie).
import type { NetworkData, NetworkMaterial, NetworkNode, NetworkSystem } from "../../../types/api";
import { deviceShapes, hank, rackFrame } from "./rack";
import { at, box, disc, rodX, rodY, type Shape, type V3 } from "./shapes";
import { FREE } from "../../puzzles/network/mounts";
import { benchArea, benchShelves, boardNodes, LAN, LAN_FACE, LAN_PORT, PLATE_Z as P, REEL_Y, reelX, TERMINAL_Z, WALL } from "./wall";

const IVORY = "#f3f1ea", GREY = "#8e949a", STEEL = "#c3cace", DARK = "#26292d", BRASS = "#c9a043", WHITE = "#fbfcfc", GLASS = "#9fd0e6", RED = "#c0392b", BLUE = "#2f7fd1";

const breaker = (toggle: string): Shape[] => [box(0, -0.043, P, 0.22, 0.09, 0.05, "#dcdad0"), box(0, -0.043, P + 0.05, 0.1, 0.06, 0.008, DARK), box(0, -0.033, P + 0.058, 0.07, 0.028, 0.022, toggle)];
const through = rodX(0, 0, 0.04, 0.34, 0.042, BRASS);
const rocker = (marks: number[]): Shape[] => [box(0, -0.026, P, 0.24, 0.046, 0.016, WHITE), ...marks.map((x) => box(x, -0.026, P + 0.016, 0.066, 0.034, 0.01, STEEL))];

const BODY: Record<string, Shape[]> = {
  // punto di fissaggio libero: staffa vuota con quattro viti e un più
  [FREE]: [
    ...[-0.2, 0.2].flatMap((v) => [box(0, v, 0, 0.42, 0.02, 0.022, "#3a4046"), box(v, 0, 0, 0.02, 0.42, 0.022, "#3a4046")]),
    box(0, 0, 0, 0.4, 0.4, 0.014, "#59626a"), ...[-0.165, 0.165].flatMap((x) => [-0.165, 0.1].map((y) => disc(x, y, 0.014, 0.014, 0.006, STEEL))),
    box(0, -0.005, 0.014, 0.15, 0.03, 0.006, WHITE), box(0, -0.005, 0.014, 0.03, 0.15, 0.006, WHITE),
  ],
  quadro: [
    box(0, 0.055, P, 0.45, 0.28, 0.008, "#3a4046"),
    ...[0.125, -0.012].flatMap((y) => [-0.17, -0.085, 0, 0.085, 0.17].flatMap((x) => [
      box(x, y, P + 0.008, 0.078, 0.115, 0.045, "#e8e6de"), box(x, y + 0.012, P + 0.053, 0.034, 0.045, 0.016, x === -0.17 && y > 0 ? RED : DARK),
    ])),
  ],
  magnetotermico: breaker("#e0731a"),
  differenziale: [...breaker(BLUE), box(0.08, -0.043, P + 0.05, 0.026, 0.026, 0.014, "#e8b923")],
  rele: [box(0, -0.043, P, 0.22, 0.09, 0.055, "#4d6b78"), box(-0.045, -0.043, P + 0.055, 0.07, 0.05, 0.008, "#b87333"), box(0.05, -0.043, P + 0.055, 0.05, 0.05, 0.008, STEEL)],
  interruttore: [box(0, 0.045, P, 0.16, 0.13, 0.014, WHITE), box(0, 0.065, P + 0.014, 0.075, 0.045, 0.02, "#dfe3e5"), box(0, 0.022, P + 0.014, 0.075, 0.041, 0.01, STEEL)],
  pulsante: [box(0, 0.045, P, 0.16, 0.13, 0.014, WHITE), disc(0, 0.045, P + 0.014, 0.048, 0.01, STEEL), disc(0, 0.045, P + 0.024, 0.034, 0.016, "#e0731a")],
  deviatore: rocker([-0.045, 0.045]),
  invertitore: rocker([-0.076, 0, 0.076]),
  lampada: [disc(0, -0.07, P, 0.085, 0.02, GREY), disc(0, -0.07, P + 0.02, 0.05, 0.02, STEEL)],
  presa: [box(0, 0.045, P, 0.16, 0.13, 0.012, WHITE), disc(0, 0.045, P + 0.012, 0.055, 0.008, STEEL), ...[-0.026, 0, 0.026].map((x) => disc(x, 0.045, P + 0.02, 0.0085, 0.002, "#101214"))],
  scatola: [box(0, 0, P, 0.44, 0.07, 0.012, "#3a4046"), ...[-0.2, 0.2].map((x) => disc(x, -0.13, P, 0.012, 0.006, GREY))],

  arrivo: [disc(0, -0.08, P, 0.06, 0.01, STEEL), rodY(0, -0.02, 0.04, 0.13, 0.045, BRASS), box(0, 0.035, 0.06, 0.15, 0.028, 0.02, BLUE)],
  contatore: [through, disc(0, 0, P, 0.08, 0.055, BLUE), disc(0, 0, P + 0.055, 0.066, 0.008, WHITE), box(0, 0.018, P + 0.063, 0.082, 0.022, 0.003, DARK), box(0.016, -0.026, P + 0.063, 0.034, 0.007, 0.003, RED)],
  filtro: [through, box(0, 0, P, 0.11, 0.075, 0.07, "#2b3a4a"), rodY(0, -0.125, 0.055, 0.17, 0.085, GLASS), box(0, -0.125, 0.095, 0.03, 0.13, 0.006, WHITE), disc(0, 0.07, P, 0.03, 0.03, "#2b3a4a")],
  riduttore: [through, rodY(0, -0.055, 0.05, 0.13, 0.075, BRASS), disc(0, 0.065, P, 0.052, 0.03, DARK), disc(0, 0.065, P + 0.03, 0.043, 0.005, WHITE), box(0.01, 0.073, P + 0.035, 0.036, 0.006, 0.003, RED)],
  sifone: [
    ...[-1, 1].flatMap((s) => [rodX(s * 0.115, 0, 0.045, 0.1, 0.05, WHITE), rodY(s * 0.075, -0.06, 0.045, 0.16, 0.05, WHITE), rodY(s * 0.075, -0.045, 0.045, 0.022, 0.062, STEEL)]),
    rodX(0, -0.135, 0.045, 0.2, 0.05, WHITE), rodY(0, -0.155, 0.045, 0.05, 0.05, STEEL),
  ],
  valvola: [through, { k: "ball", p: [0, 0, 0.045], s: [0.085, 0.085, 0.075], c: BRASS }, disc(0, 0, 0.075, 0.018, 0.018, STEEL), box(0, -0.045, 0.086, 0.03, 0.12, 0.012, RED)],
  collettore: [rodX(0, 0.03, 0.045, 0.5, 0.06, BRASS), rodY(-0.22, 0.06, 0.045, 0.07, 0.042, BRASS), ...[-0.15, 0, 0.15].flatMap((x) => [rodY(x, -0.05, 0.03, 0.13, 0.03, BRASS), rodY(x, 0.075, 0.045, 0.035, 0.045, RED)])],
  scaldabagno: [rodY(0, 0.035, 0.1, 0.36, 0.32, WHITE), rodY(0, 0.2, 0.1, 0.02, 0.33, STEEL), rodY(0, -0.13, 0.1, 0.02, 0.33, STEEL), disc(0, -0.05, 0.255, 0.03, 0.012, GREY), box(0, -0.036, 0.267, 0.007, 0.022, 0.003, RED)],
  miscelatore: [rodX(0, 0.05, 0.05, 0.3, 0.05, STEEL), box(0, 0.046, 0.06, 0.04, 0.026, 0.09, STEEL), box(0, 0.083, 0.04, 0.028, 0.016, 0.1, "#dfe5e8"), box(-0.12, 0.05, 0.075, 0.03, 0.03, 0.004, RED), box(0.12, 0.05, 0.075, 0.03, 0.03, 0.004, BLUE)],
  lavabo: [box(0, -0.02, P, 0.46, 0.09, 0.13, WHITE), box(0, 0.027, P, 0.4, 0.006, 0.115, "#b9c4ca"), rodY(0, 0.08, 0.04, 0.11, 0.034, STEEL), box(0, 0.125, 0.03, 0.03, 0.024, 0.075, STEEL), box(-0.075, 0.06, 0.03, 0.036, 0.036, 0.03, RED), box(0.075, 0.06, 0.03, 0.036, 0.036, 0.03, BLUE)],
  doccia: [rodY(0, 0.2, 0.03, 0.06, 0.022, STEEL), box(0, 0.2, 0.02, 0.022, 0.022, 0.075, STEEL), rodY(0, 0.182, 0.09, 0.02, 0.13, STEEL), box(0, -0.15, P, 0.36, 0.035, 0.14, WHITE)],
  wc: [box(-0.045, 0.115, P, 0.23, 0.17, 0.08, WHITE), box(-0.045, 0.204, 0.035, 0.05, 0.012, 0.04, STEEL), box(-0.02, 0.015, P, 0.2, 0.024, 0.15, STEEL), box(-0.02, -0.055, P, 0.17, 0.12, 0.13, WHITE)],
  lavatrice: [box(0, 0.105, P, 0.52, 0.045, 0.02, STEEL), disc(0.2, 0.105, P + 0.02, 0.017, 0.012, DARK), box(-0.17, 0.105, P + 0.02, 0.11, 0.028, 0.004, WHITE), disc(0, -0.075, P, 0.145, 0.025, GREY), disc(0, -0.075, P + 0.025, 0.112, 0.008, "#3b4a56")],
  raccordo: [rodX(0, 0, 0.035, 0.17, 0.045, BRASS), rodY(0, -0.02, 0.035, 0.13, 0.045, BRASS)],
  // il nome sta sotto il tubo: i tubi posati arrivano dall'alto
  colonna: [rodY(0, 0.06, 0.065, 0.46, 0.11, "#7d858d"), ...[-0.1, 0.22].map((y) => rodY(0, y, 0.065, 0.04, 0.125, "#636b73"))],
};
/** l'attacco della colonna sta davanti al tubo grosso; un cavo di rete parte dal retro del connettore */
export const terminalZ = (type: string): number => (type === "colonna" ? 0.135 : LAN.has(type) ? LAN_PORT + 0.02 : TERMINAL_Z);

/** Morsetto: vite in ottone nel suo blocchetto, oppure attacco filettato. */
const terminal = (system: NetworkSystem, front: number): Shape[] => system === "electric"
  ? [box(0, 0, P, 0.066, 0.066, front - P - 0.01, "#5c636a"), disc(0, 0, front - 0.01, 0.026, 0.01, BRASS), box(0, 0, front, 0.036, 0.008, 0.002, DARK)]
  : [disc(0, 0, P, 0.036, front - P - 0.012, "#a8812c"), disc(0, 0, front - 0.012, 0.031, 0.012, "#e0b95a"), disc(0, 0, front, 0.018, 0.002, DARK)];

/** raggio della plafoniera */
export const CEILING_R = 0.3;

/** Un componente nelle sue coordinate: dove metterlo e come girarlo lo decide chi lo disegna. */
export function componentShapes(system: NetworkSystem, n: Pick<NetworkNode, "type" | "w" | "h" | "terminals" | "place">): Shape[] {
  if (n.type === FREE) return BODY[FREE];
  const ceiling = n.place?.surface === "ceiling", back = n.place ? "#98a1a8" : IVORY; // sul muro la placca bianca deve staccare
  // a soffitto la base è un disco (plafoniera), sulle pareti la placca
  const base = (color: string, front: number, edge: string): Shape[] => (ceiling
    ? [disc(0, 0, 0, CEILING_R, front - 0.004, edge), disc(0, 0, 0, CEILING_R - 0.012, front, color)]
    : [box(0, 0, 0, n.w + 0.014, n.h + 0.014, front - 0.004, edge), box(0, 0, 0, n.w, n.h, front, color)]);
  if (system === "lan") return deviceShapes(n, (color) => base(ceiling ? "#b9c3ca" : color, LAN_FACE, "#98a2ab"));
  const body = Object.hasOwn(BODY, n.type) ? BODY[n.type] : [box(0, 0, P, n.w * 0.5, n.h * 0.35, 0.04, STEEL)];
  return [
    ...base(ceiling ? WHITE : back, P, "#6f767c"), ...body, ...n.terminals.flatMap((t) => at(t.x, t.y, terminal(system, terminalZ(n.type)))),
  ];
}

/** Bobina di filo su un'asta, con le spire a vista. */
function reel({ color, color2, size }: NetworkMaterial, flange = "#b98d56"): Shape[] {
  const turns = Math.max(5, Math.min(9, Math.round(0.2 / (size * 1.4)))), w = 0.21 / turns;
  return [
    ...[-0.12, 0.12].map((x) => rodX(x, 0, 0.09, 0.018, 0.27, flange)),
    rodX(0, 0, 0.09, 0.22, 0.17, DARK),
    ...Array.from({ length: turns }, (_, i) => rodX(-0.105 + w * (i + 0.5), 0, 0.09, w * 0.86, 0.22, color2 && i % 2 ? color2 : color)),
  ];
}

/** Fascio di tubi legato con due fascette. */
function bundle({ color, size }: NetworkMaterial): Shape[] {
  const rows = size > 0.06 ? [2, 1] : size > 0.04 ? [3, 2] : [4, 3, 2];
  const pipes = rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => [-0.135 + size * (0.5 + r * 0.87), 0.09 + (i - (n - 1) / 2) * size]));
  const h = size * (1 + (rows.length - 1) * 0.87), d = rows[0] * size + 0.008;
  return [
    ...pipes.flatMap(([y, z]) => [rodX(0, y, z, 0.4, size, color), rodX(0, y, z, 0.404, size * 0.72, "#1c2024")]),
    ...[-0.12, 0.12].map((x) => box(x, -0.135 + h / 2, 0.09 - d / 2, 0.02, h + 0.008, d, DARK)),
  ];
}

const STUD = "#a4acb0";
/** dal pannello al muro ci sono 10 cm: montanti e lastra */
const BACK = -0.1;

/** Struttura: montanti a vista, lastra chiara dietro i componenti, ripiano per i materiali. */
function frame(system: NetworkSystem): Shape[] {
  const top = WALL.h, bottom = 0.56, mid = 1.35, h = top - 0.05 - bottom;
  const board = system === "electric"
    ? [box(0, bottom + h / 2, -0.02, 3.1, h, 0.02, "#d3ccb9"), ...[-0.765, 0, 0.765].map((x) => box(x, bottom + h / 2, 0, 0.004, h, 0.0008, "#b9b19c"))]
    : [
      box(0, (bottom + mid) / 2, -0.02, 3.1, mid - bottom, 0.02, "#b9cbbb"),
      box(0, (mid + top - 0.05) / 2, -0.02, 3.1, top - 0.05 - mid, 0.02, "#9fb0b8"),
      ...Array.from({ length: 60 }, (_, k) => box(-1.442 + (k % 15) * 0.206, mid + 0.112 + Math.floor(k / 15) * 0.224, 0, 0.198, 0.216, 0.003, (k * 5) % 7 ? "#eef3f4" : "#e2eaed")),
    ];
  return [
    ...[-1.575, -1.05, -0.525, 0, 0.525, 1.05, 1.575].map((x) => box(x, top / 2, BACK, 0.05, top, 0.08, STUD)),
    ...[0.02, bottom - 0.02, top - 0.02].map((y) => box(0, y, BACK, WALL.w, 0.04, 0.085, STUD)),
    ...board,
    // ripiano dei materiali
    box(0, 0.205, 0, 3.12, 0.02, 0.19, "#7a8288"), box(0, REEL_Y, 0.082, 3.12, 0.016, 0.016, DARK),
    ...[-1.56, 1.56].map((x) => box(x, REEL_Y - 0.03, 0, 0.02, 0.26, 0.19, "#7a8288")),
    // lampada da lavoro sopra la parete
    ...[-0.5, 0.5].map((x) => box(x, top + 0.02, -0.06, 0.03, 0.03, 0.26, DARK)), box(0, top + 0.02, 0.17, 1.3, 0.05, 0.06, DARK),
  ];
}

/** Tutta la parete ferma in un elenco solo: si fonde in una geometria. */
export function wallShapes(data: NetworkData | undefined): Shape[] {
  if (!data) return [...frame("electric"), ...[0.95, 1.75].map((y) => box(0, y, 0, 2.7, 0.035, 0.012, STUD))]; // guide vuote
  const stock = (m: NetworkMaterial) => (data.system === "water" ? bundle(m) : data.system === "electric" ? reel(m) : m.id === "fibra" ? reel(m, "#d9dfe2") : hank(m));
  return [
    ...(data.system === "lan" ? rackFrame() : frame(data.system)),
    ...boardNodes(data).flatMap((n) => at(n.x, n.y, componentShapes(data.system, n))),
    ...data.materials.flatMap((m, i) => at(reelX(i, data.materials.length), REEL_Y, stock(m))),
  ];
}

/** Banco dei pezzi: pannello appeso, due ripiani e i pezzi appoggiati. */
export function benchShapes(system: NetworkSystem, nodes: NetworkNode[]): Shape[] {
  const { x, y, w, h } = benchArea(nodes.length);
  return [
    box(x, y, -0.02, w, h, 0.02, "#6d5a42"), ...[-1, 1].map((s) => box(x + (s * w) / 2, y, -0.02, 0.025, h, 0.05, DARK)),
    ...benchShelves.flatMap((s) => [box(x, s - 0.012, 0, w, 0.024, 0.11, "#b98d56"), box(x, s - 0.004, 0.11, w, 0.04, 0.008, DARK)]),
    ...nodes.flatMap((n) => at(n.x, n.y, componentShapes(system, n))),
  ];
}

/** Lampadina: centro del globo, nelle coordinate del componente. */
export const BULB: V3 = [0, -0.07, 0.085];
/** Dove si vede l'acqua, nelle coordinate del componente: getto (dall'alto, lunghezza, diametro) e specchio. */
export const WATER: Record<string, { jet?: { p: V3; len: number; d: number }; pool?: Shape }> = {
  lavabo: { jet: { p: [0, 0.115, 0.095], len: 0.085, d: 0.022 }, pool: box(0, 0.029, P + 0.004, 0.37, 0.006, 0.107, "#58b4ea") },
  doccia: { jet: { p: [0, 0.172, 0.09], len: 0.3, d: 0.1 }, pool: box(0, -0.132, P + 0.01, 0.33, 0.005, 0.12, "#58b4ea") },
  miscelatore: { jet: { p: [0, 0.034, 0.135], len: 0.2, d: 0.024 } },
  wc: { pool: box(-0.02, 0.028, P + 0.025, 0.14, 0.005, 0.1, "#58b4ea") },
  lavatrice: { pool: box(0, -0.12, P + 0.034, 0.17, 0.07, 0.003, "#58b4ea") },
};
