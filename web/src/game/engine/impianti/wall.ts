// Misure della parete di montaggio (docs/proposte/impianti.md). Metri, dal centro della parete: x verso destra, y dal pavimento, z = 0 sul pannello.
import type { NetworkData, NetworkLink, NetworkNode, NetworkPiece, NetworkSystem } from "../../../types/api";
import type { NetworkTarget } from "../../contracts";
import { isMount } from "../../puzzles/network/mounts";
import { tr } from "../../text";

export const WALL = { w: 3.2, h: 2.3 };
/** faccia del pannello nel sistema della prop (il retro sta a -0.15) */
export const PANEL_Z = -0.05;
/** fronte della piastra di ogni componente e punta dei morsetti */
export const PLATE_Z = 0.015;
export const TERMINAL_Z = 0.04;
export const REEL_Y = 0.35;
/** apparati di rete: fronte della scocca e delle porte */
export const LAN_FACE = 0.035;
export const LAN_PORT = 0.05;
export const LAN: ReadonlySet<string> = new Set(["internet", "router", "firewall", "switch", "pc", "server", "stampante", "telecamera", "access-point"]);
/** quanto stanno più avanti i cavi: gli apparati di rete sono più spessi delle placche */
export const cableLift = (system: NetworkSystem): number => (system === "lan" ? LAN_FACE - PLATE_Z : 0);

/** Bersaglio del mirino nella scena. toggle: interruttore a impianto finito, solo effetto locale, non esce dal motore. */
export type SceneTarget = NetworkTarget | { puzzleId: string; toggle: true };

/** Componenti sulla parete di montaggio; gli altri (place) stanno nella stanza. */
export const boardNodes = ({ nodes }: Pick<NetworkData, "nodes">): NetworkNode[] => nodes.filter((n) => !n.place);
export const inRoom = (data: NetworkData): boolean => data.nodes.some((n) => n.place);
export const SWITCHES: ReadonlySet<string> = new Set(["interruttore", "pulsante", "deviatore", "invertitore"]);
/** Leva sul quadro, dal centro del componente. */
export const LEVER = { x: 0.165, y: 0.055, w: 0.12, h: 0.28 };

export type XY = [number, number];
export interface TerminalSpot { ref: string; node: NetworkNode; x: number; y: number }
/** Targhetta con una scritta. tilt: inclinata verso chi guarda dall'alto */
export interface Plate { text: string; x: number; y: number; z: number; w: number; h: number; dark?: boolean; tilt?: number }
/** exit: il cavo continua nella stanza, l'ultimo punto è sul bordo in alto */
export interface Route { index: number; material: string; size: number; points: XY[]; exit?: boolean }

export const terminalSpots = ({ nodes }: Pick<NetworkData, "nodes">): TerminalSpot[] =>
  nodes.flatMap((node) => node.terminals.map((t) => ({ ref: `${node.id}.${t.id}`, node, x: node.x + t.x, y: node.y + t.y })));

export const reelX = (i: number, count: number): number => (i - (count - 1) / 2) * Math.min(0.52, (WALL.w - 0.15) / count);

/** Dove sta il nome quando in alto c'è altro (dal centro del componente). */
const NAME: Record<string, { x?: number; y: number; w?: number; h?: number }> = {
  magnetotermico: { y: 0.045, h: 0.07 }, differenziale: { y: 0.045, h: 0.07 }, rele: { y: 0.045, h: 0.07 },
  deviatore: { y: 0.026, h: 0.045 }, invertitore: { y: 0.026, h: 0.045 },
  lampada: { y: -0.185 }, valvola: { y: 0.126, h: 0.048 }, colonna: { y: -0.245 }, scatola: { y: 0.132, h: 0.048 }, lavatrice: { y: -0.262 }, collettore: { x: 0.08, y: 0.14, w: 0.36 }, quadro: { x: -0.03, y: 0.255, w: 0.41 },
};

/** piano delle scritte */
const plateZ = (n: NetworkNode): number => (LAN.has(n.type) ? LAN_FACE : PLATE_Z) + 0.004;

function namePlate(n: NetworkNode): Plate {
  // a soffitto un cartellino pende dal bordo, inclinato: si legge da lontano e da sotto, il globo non lo copre
  if (n.place?.surface === "ceiling") return { text: n.label, x: n.x, y: n.y + 0.31, z: 0.11, w: 0.34, h: 0.08, dark: true, tilt: -0.95 };
  const at = Object.hasOwn(NAME, n.type) ? NAME[n.type] : { y: n.h / 2 - 0.04 };
  return { text: n.label, x: n.x + (at.x ?? 0), y: n.y + at.y, z: plateZ(n), w: at.w ?? n.w - 0.03, h: at.h ?? 0.055, dark: true };
}

/** Scritte dei morsetti: verso l'interno del componente, larghe quanto lascia il morsetto accanto. Con un morsetto solo basta il nome. */
export function terminalPlates(n: NetworkNode): Plate[] {
  if (n.terminals.length < 2) return [];
  return n.terminals.map((t) => {
    const gap = Math.min(...n.terminals.filter((o) => o !== t && Math.abs(o.y - t.y) < 0.06).map((o) => Math.abs(o.x - t.x)));
    // su uno switch basta il numero: così è grande
    const digit = n.type === "switch", w = digit ? 0.07 : Math.min(0.17, gap - 0.01, n.w - 2 * Math.abs(t.x) + 0.06);
    return { text: digit ? t.id : t.label, x: n.x + t.x, y: n.y + t.y + (t.y > 0.1 ? -0.07 : 0.07), z: plateZ(n), w, h: 0.055 };
  });
}

export const componentPlates = (n: NetworkNode): Plate[] => [namePlate(n), ...terminalPlates(n)];

/** Al posto dei componenti che stanno nella stanza, un cartellino dice dove cercarli. */
export const notePlates = ({ nodes }: Pick<NetworkData, "nodes">): Plate[] => nodes.flatMap((n) => (n.place
  ? [{ text: `${n.label}: ${n.place.surface === "ceiling" ? tr("sul soffitto") : tr("su una parete")}`, x: n.x, y: n.y, z: 0.004, w: 0.46, h: 0.13 }] : []));

export const leverPlates = (n: NetworkNode): Plate[] => [[tr("ACCESO"), 0.122], [tr("SPENTO"), -0.122]].map(([text, y]) => (
  { text: `${text}`, x: n.x + LEVER.x, y: n.y + LEVER.y + Number(y), z: 0.09, w: 0.11, h: 0.03, dark: true }));

export const plates = (data: NetworkData): Plate[] => [
  ...boardNodes(data).map(namePlate),
  ...boardNodes(data).flatMap(terminalPlates),
  ...notePlates(data),
  ...(inRoom(data) ? boardNodes(data).filter((n) => n.type === "quadro").flatMap(leverPlates) : []),
  ...data.materials.map((m, i) => ({ text: m.label, x: reelX(i, data.materials.length), y: 0.13, z: data.system === "lan" ? 0.225 : 0.17, w: Math.min(0.46, WALL.w / data.materials.length - 0.07), h: 0.12, tilt: -0.6 })),
];

/* ---------- banco dei pezzi ---------- */

/** Piano del banco nelle coordinate della parete: quasi contro il muro, così non toglie passaggio. */
export const BENCH_Z = -0.075;
const SHELVES = [1.41, 0.72], PITCH = 0.58;
/**
 * Ingombro del banco: appeso al muro a destra della parete di montaggio, due ripiani.
 * shortcut: il posto è libero in el-apprendista (fino a 8 pezzi), da guardare prima di dare punti di fissaggio ad altre stanze.
 */
export const benchArea = (count: number) => { const w = Math.ceil(count / 2) * PITCH + 0.06; return { x: WALL.w / 2 + 0.06 + w / 2, y: 1.42, w, h: 1.6 }; };
/** I pezzi offerti come componenti appoggiati sui ripiani; l'id è il tipo. */
export function stockNodes(stock: NetworkPiece[] = []): NetworkNode[] {
  const area = benchArea(stock.length), cols = Math.ceil(stock.length / 2);
  return stock.map((s, i) => ({ ...s, id: s.type, x: area.x + ((i % cols) - (cols - 1) / 2) * PITCH, y: SHELVES[Math.floor(i / cols)] + s.h / 2 + 0.012 }));
}
export const benchShelves = SHELVES;
export const benchPlates = (nodes: NetworkNode[]): Plate[] => {
  const { x, y, h } = benchArea(nodes.length);
  return [{ text: tr("Banco dei pezzi"), x, y: y + h / 2 - 0.07, z: 0.004, w: 0.8, h: 0.09, dark: true }, ...nodes.flatMap(componentPlates)];
};
export function stockPicker(puzzleId: string, nodes: NetworkNode[]): (x: number, y: number) => NetworkTarget | null {
  const targets = nodes.map((n) => ({ n, target: { puzzleId, stock: n.type } }));
  return (x, y) => targets.find(({ n }) => Math.abs(x - n.x) < n.w / 2 + 0.02 && Math.abs(y - n.y) < n.h / 2 + 0.02)?.target ?? null;
}

/** Distanza da un punto alla spezzata. */
function distance(x: number, y: number, points: XY[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], dx = points[i][0] - ax, dy = points[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

/** Componenti con un clic fuori dai morsetti: punti di fissaggio, liberi o con il loro pezzo, e apparati di rete con una scheda da compilare. */
export const deviceTargets = (puzzleId: string, data: NetworkData): { node: NetworkNode; target: NetworkTarget }[] => data.nodes.flatMap((node): { node: NetworkNode; target: NetworkTarget }[] => {
  if (isMount(data, node.id)) return [{ node, target: { puzzleId, mount: node.id } }];
  return data.system === "lan" && node.fields?.length ? [{ node, target: { puzzleId, node: node.id } }] : [];
});
/** Componente puntato fuori dai morsetti. */
export const aimedNode = (aim: SceneTarget | null): string | undefined => (!aim ? undefined : "node" in aim ? aim.node : "mount" in aim ? aim.mount : undefined);

/** Cavo da accendere: quello puntato e, in una rete, quello della porta puntata (con tanti cavi uguali si vede dove va). */
export const cableAimed = (system: NetworkSystem, aim: SceneTarget | null, link: NetworkLink, index: number): boolean =>
  !!aim && ("link" in aim ? aim.link === index : system === "lan" && "terminal" in aim && [link.from, link.to].includes(aim.terminal));

/** Bersaglio in un punto della parete. I bersagli si creano una volta sola: finché i cavi non cambiano, stesso punto = stesso oggetto. */
export function targetPicker(puzzleId: string, data: NetworkData, routes: Route[]): (x: number, y: number) => NetworkTarget | null {
  const terminals = terminalSpots(data).map((t) => ({ ...t, target: { puzzleId, terminal: t.ref } }));
  const reels = data.materials.map((m, i) => ({ x: reelX(i, data.materials.length), target: { puzzleId, material: m.id } }));
  const cables = routes.map((r) => ({ ...r, target: { puzzleId, link: r.index } }));
  const devices = deviceTargets(puzzleId, data);
  const half = Math.min(0.24, WALL.w / data.materials.length / 2);
  return (x, y) => {
    if (y < 0.58) return reels.find((r) => Math.abs(x - r.x) < half)?.target ?? null;
    let near: NetworkTarget | null = null, d = 0.085;
    for (const t of terminals) {
      const dt = Math.hypot(x - t.x, y - t.y);
      if (dt < d) [near, d] = [t.target, dt];
    }
    if (near && d < 0.055) return near;
    // vicino a un morsetto vince il cavo solo se è puntato in pieno
    let cable: NetworkTarget | null = null, best = near ? 0.02 : 0.035;
    for (const c of cables) {
      const dc = Math.max(0, distance(x, y, c.points) - c.size / 2);
      if (dc < best) [cable, best] = [c.target, dc];
    }
    return cable ?? near ?? devices.find(({ node: n }) => Math.abs(x - n.x) < n.w / 2 && Math.abs(y - n.y) < n.h / 2)?.target ?? null;
  };
}

/** Comandi della parete quando l'impianto è in tutta la stanza: la leva del quadro e, a impianto finito, gli interruttori. */
export function controlPicker(puzzleId: string, data: NetworkData, solved: boolean): (x: number, y: number) => SceneTarget | null {
  const target: SceneTarget = solved ? { puzzleId, toggle: true } : { puzzleId, breaker: true };
  const areas = boardNodes(data).flatMap((n) => {
    if (solved) return SWITCHES.has(n.type) ? [n] : [];
    return n.type === "quadro" ? [{ x: n.x + LEVER.x, y: n.y + LEVER.y, w: LEVER.w, h: LEVER.h }] : [];
  });
  return (x, y) => (areas.some((a) => Math.abs(x - a.x) < a.w / 2 && Math.abs(y - a.y) < a.h / 2) ? target : null);
}
