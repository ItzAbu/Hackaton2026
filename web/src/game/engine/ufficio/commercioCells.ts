// Arredi di magazzino e negozio, tutti in scatole (un disegno per arredo). Fronte verso +z.
import type { Palette } from "../layouts";
import { parcels } from "./assistenzaCells";
import type { Cell } from "./Boxes";
import type { TradeKind } from "./layouts";

const PAPER = "#f7f3e6";
const INK = "#3a3f44";
const DARK = "#2c3134";
const STEEL = "#8f979c";
const YELLOW = "#f2b81c";
const KRAFT = ["#b98d58", "#c79c66", "#a87d4a", "#d0a874"];

/** La stessa parte vista da dietro (mezzo giro attorno all'asse verticale). */
const turned = (cells: Cell[]): Cell[] => cells.map(([x, y, z, w, h, d, c, rz]) => [-x, y, -z, w, h, d, c, -(rz ?? 0)]);
const moved = (cells: Cell[], dx: number, dy: number, dz: number): Cell[] => cells.map(([x, y, z, ...r]) => [x + dx, y + dy, z + dz, ...r]);

/** Pedana di legno appoggiata a y = 0, alta 14 cm. */
export function palletBase(w: number, d: number): Cell[] {
  return [
    ...[-1, 0, 1].flatMap((s): Cell[] => [[s * (w / 2 - 0.06), 0.055, 0, 0.1, 0.07, d, "#a27a48"], [s * (w / 2 - 0.06), 0.01, 0, 0.12, 0.02, d, "#b98e58"]]),
    ...[-2, -1, 0, 1, 2].map((i): Cell => [0, 0.115, (i * (d - 0.13)) / 4, w, 0.025, 0.13, i % 2 ? "#c79a62" : "#b98e58"]),
  ];
}

/** Scatola chiusa con nastro ed etichetta sul fronte; y = base. */
export function carton(x: number, y: number, z: number, w: number, h: number, d: number, tone: number): Cell[] {
  const cy = y + h / 2, f = z + d / 2;
  return [
    [x, cy, z, w, h, d, KRAFT[tone % 4]], [x, y + h, z, 0.05, 0.004, d + 0.004, "#e3cfa4"], [x, y + h - 0.05, f, 0.05, 0.1, 0.006, "#e3cfa4"],
    [x + w * 0.22, cy - h * 0.08, f + 0.002, w * 0.36, h * 0.36, 0.006, PAPER], [x + w * 0.22, cy - h * 0.02, f + 0.005, w * 0.26, 0.012, 0.003, INK], [x + w * 0.2, cy - h * 0.12, f + 0.005, w * 0.2, 0.012, 0.003, INK],
  ];
}

const GOODS = ["#d2452f", "#2f7a5f", "#e9b23a", "#3d74a8", "#8a4f8f", "#e58a3c", "#6fa86a", "#c9566f"];
/** Scaffali di pacchi in grande (scatole da bancale), senza schienale (dietro c'è il muro), righe scritte e bollini: pesano sul disegno e non si notano. */
const BIG = 1.4;
const racks = (w: number, h: number, d: number, pal: Pick<Palette, "metal" | "accent" | "top">): Cell[] =>
  parcels(w / BIG, h / BIG, d, pal).filter((c) => c[2] > 0 && c[4] !== 0.008 && c[4] !== 0.06).map(([x, y, z, cw, ch, ...r]) => [x * BIG, y * BIG, z, cw * BIG, ch * BIG, ...r]);

/** Una fila di prodotti uguali a gruppi: scatole, barattoli e bottiglie; y = piano del ripiano, zf = fronte. */
export function goodsRow(x0: number, x1: number, y: number, zf: number, room: number, seed: number): Cell[] {
  const out: Cell[] = [];
  for (let x = x0, g = seed; ; g++) {
    const kind = ((g + seed) * 2) % 3, c = GOODS[(g * 3 + seed * 2) % 8], n = kind === 0 ? 3 : 4;
    const pw = [0.19, 0.13, 0.11][kind], ph = Math.min(room, [0.3, 0.21, 0.33][kind]), pd = [0.17, 0.13, 0.11][kind];
    const start = x;
    for (let i = 0; i < n && x + pw <= x1; i++, x += pw + 0.018) {
      const cx = x + pw / 2, z = zf - pd / 2;
      if (kind === 2) out.push([cx, y + ph * 0.34, z, pw, ph * 0.68, pd, c], [cx, y + ph * 0.84, z, pw * 0.4, ph * 0.32, pd * 0.4, c]);
      else out.push([cx, y + ph / 2, z, pw, ph, pd, c]);
      if (kind === 0) out.push([cx, y + ph / 2, zf + 0.002, pw * 0.72, ph * 0.3, 0.004, PAPER]);
    }
    const gw = x - 0.018 - start; // barattoli e bottiglie: una fascia sola per tutto il gruppo
    if (kind && gw > 0) out.push([start + gw / 2, y + ph * (kind === 1 ? 0.5 : 0.34), zf + 0.001, gw, ph * 0.26, 0.004, PAPER]);
    if (x + pw > x1) return out;
    x += 0.03;
  }
}

/** Tenda a righe sporgente, con il bordo a onda; y = attacco in alto. */
const awning = (w: number, y: number, d: number, c: string): Cell[] => {
  const n = Math.round(w / 0.18), s = w / n;
  return Array.from({ length: n }, (_, i): Cell[] => {
    const x = -w / 2 + (i + 0.5) * s, k = i % 2 ? PAPER : c;
    return [[x, y, d * 0.42, s, 0.1, d * 0.84, k], [x, y - 0.08, d * 0.86, s * (i % 2 ? 0.8 : 1), 0.22, 0.02, k]];
  }).flat();
};

/** Cartelli sulle due testate di uno scaffale in mezzo alla stanza: fascia colorata e righe, senza testo. */
const endSigns = (x: number, y: number, d: number, h: number, c: string): Cell[] => [-1, 1].flatMap((s): Cell[] => [
  [s * x, y, 0, 0.01, h, d, PAPER], [s * (x + 0.006), y + h * 0.36, 0, 0.01, h * 0.28, d, c],
  ...[0, 1, 2].map((i): Cell => [s * (x + 0.006), y + h * (0.08 - i * 0.18), 0, 0.01, h * 0.06, d * (0.7 - i * 0.14), INK]),
]);

/** Ripiani di prodotti con strisce dei prezzi. */
function goods(w: number, h: number, d: number, pal: Palette): Cell[] {
  const tiers = Math.max(1, Math.round(h / 0.5)), step = h / tiers, zc = d / 2 - 0.03, front = d - 0.03;
  const out: Cell[] = [...[-1, 1].map((s): Cell => [s * (w / 2 - 0.015), 0, zc, 0.03, h, d, pal.wood])];
  for (let t = 0; t < tiers; t++) {
    const y = -h / 2 + t * step + 0.02;
    out.push([0, y, zc, w, 0.03, d, pal.top], [0, y, front + 0.004, w - 0.04, 0.05, 0.008, pal.accent]);
    for (let i = 0; i < Math.floor(w / 0.38); i++) out.push([-w / 2 + 0.2 + i * 0.38, y, front + 0.01, 0.1, 0.04, 0.004, PAPER]);
    out.push(...goodsRow(-w / 2 + 0.05, w / 2 - 0.04, y + 0.015, front - 0.02, step - 0.08, t + Math.round(w * 10)));
  }
  return out;
}

/** Portone di carico: serranda a doghe, telaio a strisce gialle e nere, paracolpi e pulsantiera. */
function dock(w: number, h: number): Cell[] {
  const iw = w - 0.36, n = Math.round((h - 0.3) / 0.2), stripes = Math.round(h / 0.2);
  return [
    [0, 0, 0, w, h, 0.03, DARK],
    ...Array.from({ length: n }, (_, i): Cell => [0, -h / 2 + 0.12 + i * 0.2, 0.03, iw, 0.185, 0.03, i === n - 4 ? "#bfe0ee" : i % 2 ? "#c5cbce" : "#b7bec2"]),
    ...[-0.25, 0, 0.25].map((k): Cell => [k * iw, -h / 2 + 0.12 + (n - 4) * 0.2, 0.034, 0.08, 0.19, 0.03, "#c5cbce"]), // montanti degli oblò
    ...[-1, 1].flatMap((s) => Array.from({ length: stripes }, (_, i): Cell => [s * (w / 2 - 0.09), -h / 2 + (i + 0.5) * (h / stripes), 0.05, 0.18, h / stripes, 0.1, i % 2 ? DARK : YELLOW])),
    [0, h / 2 - 0.02, 0.09, w + 0.1, 0.24, 0.2, STEEL], [0, -h / 2 + 0.03, 0.05, iw, 0.06, 0.05, "#1b1e20"], [0, -h / 2 + 0.32, 0.055, 0.4, 0.04, 0.03, DARK],
    [w / 2 + 0.2, -0.15, 0.03, 0.14, 0.26, 0.08, YELLOW], [w / 2 + 0.2, -0.08, 0.075, 0.06, 0.06, 0.02, "#2f8a4e"], [w / 2 + 0.2, -0.2, 0.075, 0.06, 0.06, 0.02, "#b3392c"],
  ];
}

/** Passaggio per il retro: scaffale di scatole in penombra dietro una tenda a strisce mezza aperta. */
function backroom(w: number, h: number, pal: Palette): Cell[] {
  const iw = w - 0.2, dim = { metal: "#4a4036", accent: "#8a4a34", top: "#6b5a45" };
  return [
    [0, 0, -0.02, w, h, 0.02, "#3a3129"], ...moved(racks(iw, h - 0.3, 0.12, dim), 0, -0.05, 0.02),
    ...[-1, 1].map((s): Cell => [s * (w / 2 - 0.05), 0, 0.09, 0.1, h, 0.24, pal.wood]), [0, h / 2 - 0.06, 0.09, w + 0.1, 0.14, 0.26, pal.wood],
    ...Array.from({ length: 5 }, (_, i): Cell => [-iw / 2 + 0.08 + i * 0.13, -0.05, 0.15 + (i % 2) * 0.012, 0.125, h - 0.16, 0.008, i % 2 ? "#cfe0dc" : "#bcd2cd"]),
    [0, -h / 2 + 0.01, 0.12, iw, 0.02, 0.24, pal.fabric],
  ];
}

/** Ruota vista di lato (asse z): quattro barre incrociate fanno un ottagono. */
const wheel = (x: number, z: number, r: number): Cell[] => [
  ...[0, 1, 2, 3].map((k): Cell => [x, r, z, r * 1.9, r * 0.79, 0.18 - k * 0.002, "#1c1f21", (k * Math.PI) / 4]),
  [x, r, z, r * 0.8, r * 0.8, 0.2, STEEL, Math.PI / 4],
];

/** Muletto visto di lato, forche verso +x, con un bancale caricato. */
function forklift(): Cell[] {
  const load = [...palletBase(0.95, 0.95), ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => carton(x * 0.23, 0.13, z * 0.23, 0.44, 0.4, 0.44, x + z + 3))), ...carton(-0.2, 0.53, 0.1, 0.46, 0.34, 0.5, 1)];
  return [
    [-0.55, 0.44, 0, 1.5, 0.32, 0.86, YELLOW], [-1.22, 0.66, 0, 0.4, 0.66, 0.92, "#444b51"], [-1.24, 1.0, 0, 0.36, 0.06, 0.86, DARK],
    ...[-2, -1, 0, 1, 2].map((i): Cell => [-1.425, 0.66, i * 0.17, 0.012, 0.16, 0.09, i % 2 ? DARK : YELLOW]),
    [-0.75, 0.72, 0, 0.56, 0.26, 0.66, YELLOW], [-0.66, 0.9, 0, 0.46, 0.1, 0.5, DARK], [-0.92, 1.16, 0, 0.1, 0.46, 0.48, DARK, 0.14], // sedile
    [0.06, 0.8, 0, 0.18, 0.44, 0.8, "#444b51"], [-0.12, 1.06, 0, 0.26, 0.04, 0.05, DARK, -0.6], [-0.2, 1.13, 0, 0.04, 0.3, 0.32, DARK, 0.9], // piantone e volante
    ...[-1, 1].flatMap((s): Cell[] => [[-1.1, 1.52, s * 0.4, 0.06, 1.1, 0.06, DARK, -0.06], [0.1, 1.48, s * 0.4, 0.06, 1.24, 0.06, DARK, 0.1], [-0.52, 2.08, s * 0.4, 1.2, 0.06, 0.06, DARK]]),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i): Cell => [-0.52 + i * 0.18, 2.09, 0, 0.05, 0.05, 0.8, DARK]),
    [-0.98, 2.17, 0.3, 0.1, 0.12, 0.1, "#ff8a1c"], // lampeggiante
    ...[-1, 1].map((s): Cell => [0.2, 0.86, s * 0.34, 0.04, 0.12, 0.12, "#fff3c4"]),
    ...[-1, 1].flatMap((s): Cell[] => [[0.36, 1.16, s * 0.3, 0.1, 2.2, 0.08, STEEL], [0.45, 0.6, s * 0.34, 0.05, 0.9, 0.05, DARK], [0.94, 0.27, s * 0.24, 0.98, 0.04, 0.12, "#5c646a"]]),
    ...[0.3, 1.2, 2.24].map((y): Cell => [0.36, y, 0, 0.08, 0.08, 0.6, STEEL]), ...[0.36, 0.68, 1.04].map((y): Cell => [0.45, y, 0, 0.05, 0.06, 0.72, DARK]),
    ...wheel(0.02, 0.44, 0.3), ...wheel(0.02, -0.44, 0.3), ...wheel(-1.08, 0.44, 0.25), ...wheel(-1.08, -0.44, 0.25),
    ...moved(load, 0.96, 0.29, 0),
  ];
}

/** Ordinate dal fronte al fondo: ciò che sta dietro (schienali, ripiani) non si colora due volte. */
export const tradeCells = (kind: TradeKind, w: number, d: number, h: number, pal: Palette): Cell[] => cellsOf(kind, w, d, h, pal).sort((a, b) => b[2] + b[5] / 2 - a[2] - a[5] / 2);

function cellsOf(kind: TradeKind, w: number, d: number, h: number, pal: Palette): Cell[] {
  switch (kind) {
    case "racks": return racks(w, h, d, pal);
    case "goods": return [...goods(w, h, d, pal), ...awning(w + 0.06, h / 2 + 0.06, 0.5, pal.accent)];
    case "gondola": {
      const side = goods(w, h, d / 2, pal);
      return [...moved(side, 0, 0, 0.03), ...turned(moved(side, 0, 0, 0.03)), [0, 0, 0, w, h, 0.02, "#dccfb2"], [0, h / 2 + 0.02, 0, w + 0.04, 0.04, 0.2, pal.accent], ...[-1, 1].map((s): Cell => [s * (w / 2 + 0.01), 0, 0, 0.03, h, d, pal.fabric]), ...endSigns(w / 2 + 0.03, h * 0.14, d * 0.6, h * 0.42, pal.accent)];
    }
    case "aisle": {
      const side = moved(racks(w, h, d / 2, pal), 0, 0, 0.03);
      return [...side, ...turned(side), [0, 0, 0, w, h, 0.02, "#b5ad9c"], ...endSigns(w / 2 + 0.005, h * 0.2, d * 0.62, 0.4, YELLOW)];
    }
    case "dock": return dock(w, h);
    case "backroom": return backroom(w, h, pal);
    case "forklift": return forklift();
    case "marks": return [...[-1, 1].map((s): Cell => [s * (w / 2), 0.006, 0, 0.1, 0.012, d + 0.1, YELLOW]), ...[-1, 1].map((s): Cell => [0, 0.006, s * (d / 2), w, 0.012, 0.1, YELLOW])];
  }
}
