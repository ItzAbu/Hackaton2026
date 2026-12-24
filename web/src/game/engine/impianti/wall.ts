// Misure della parete di montaggio (docs/proposte/impianti.md). Metri, dal centro della parete: x verso destra, y dal pavimento, z = 0 sul pannello.
import type { NetworkData, NetworkNode } from "../../../types/api";
import type { NetworkTarget } from "../../contracts";

export const WALL = { w: 3.2, h: 2.3 };
/** faccia del pannello nel sistema della prop (il retro sta a -0.15) */
export const PANEL_Z = -0.05;
/** fronte della piastra di ogni componente e punta dei morsetti */
export const PLATE_Z = 0.015;
export const TERMINAL_Z = 0.04;
export const REEL_Y = 0.35;

export type XY = [number, number];
export interface TerminalSpot { ref: string; node: NetworkNode; x: number; y: number }
/** Targhetta con una scritta. tilt: inclinata verso chi guarda dall'alto */
export interface Plate { text: string; x: number; y: number; z: number; w: number; h: number; dark?: boolean; tilt?: number }
export interface Route { index: number; material: string; size: number; points: XY[] }

export const terminalSpots = ({ nodes }: NetworkData): TerminalSpot[] =>
  nodes.flatMap((node) => node.terminals.map((t) => ({ ref: `${node.id}.${t.id}`, node, x: node.x + t.x, y: node.y + t.y })));

export const reelX = (i: number, count: number): number => (i - (count - 1) / 2) * Math.min(0.52, (WALL.w - 0.15) / count);

/** Dove sta il nome quando in alto c'è altro (dal centro del componente). */
const NAME: Record<string, { x?: number; y: number; w?: number; h?: number }> = {
  magnetotermico: { y: 0.045, h: 0.07 }, differenziale: { y: 0.045, h: 0.07 }, rele: { y: 0.045, h: 0.07 },
  deviatore: { y: 0.026, h: 0.045 }, invertitore: { y: 0.026, h: 0.045 },
  lampada: { y: -0.185 }, valvola: { y: 0.126, h: 0.048 }, colonna: { y: -0.245 }, scatola: { y: 0.132, h: 0.048 }, lavatrice: { y: -0.262 }, collettore: { x: 0.08, y: 0.14, w: 0.36 }, quadro: { x: -0.03, y: 0.255, w: 0.41 },
};

function namePlate(n: NetworkNode): Plate {
  const at = Object.hasOwn(NAME, n.type) ? NAME[n.type] : { y: n.h / 2 - 0.04 };
  return { text: n.label, x: n.x + (at.x ?? 0), y: n.y + at.y, z: PLATE_Z + 0.004, w: at.w ?? n.w - 0.03, h: at.h ?? 0.055, dark: true };
}

/** Scritte dei morsetti: verso l'interno del componente, larghe quanto lascia il morsetto accanto. Con un morsetto solo basta il nome. */
export function terminalPlates(n: NetworkNode): Plate[] {
  if (n.terminals.length < 2) return [];
  return n.terminals.map((t) => {
    const gap = Math.min(...n.terminals.filter((o) => o !== t && Math.abs(o.y - t.y) < 0.06).map((o) => Math.abs(o.x - t.x)));
    const w = Math.min(0.17, gap - 0.01, n.w - 2 * Math.abs(t.x) + 0.06);
    return { text: t.label, x: n.x + t.x, y: n.y + t.y + (t.y > 0.1 ? -0.07 : 0.07), z: PLATE_Z + 0.004, w, h: 0.055 };
  });
}

export const plates = ({ nodes, materials }: NetworkData): Plate[] => [
  ...nodes.map(namePlate),
  ...nodes.flatMap(terminalPlates),
  ...materials.map((m, i) => ({ text: m.label, x: reelX(i, materials.length), y: 0.13, z: 0.17, w: Math.min(0.46, WALL.w / materials.length - 0.07), h: 0.12, tilt: -0.6 })),
];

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

/** Bersaglio in un punto della parete. I bersagli si creano una volta sola: finché i cavi non cambiano, stesso punto = stesso oggetto. */
export function targetPicker(puzzleId: string, data: NetworkData, routes: Route[]): (x: number, y: number) => NetworkTarget | null {
  const terminals = terminalSpots(data).map((t) => ({ ...t, target: { puzzleId, terminal: t.ref } }));
  const reels = data.materials.map((m, i) => ({ x: reelX(i, data.materials.length), target: { puzzleId, material: m.id } }));
  const cables = routes.map((r) => ({ ...r, target: { puzzleId, link: r.index } }));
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
    return cable ?? near;
  };
}
