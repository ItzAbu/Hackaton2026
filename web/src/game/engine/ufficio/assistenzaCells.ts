// Arredi a parete del gioco ASSISTENZA CLIENTI, tutti in scatole (un disegno per arredo). Centro in mezzo all'oggetto, fronte verso +z.
import type { Palette } from "../layouts";
import type { Cell } from "./Boxes";
import type { SupportKind } from "./layouts";

const PAPER = "#f7f3e6";
const INK = "#3a3f44";
const DARK = "#2c3134";
const KRAFT = ["#b98d58", "#c79c66", "#a87d4a", "#d0a874"];

/** Scaffale di pacchi resi, a campate alte circa 55 cm: scatole con nastro, etichetta e, ogni tanto, bollino del reso. */
export function parcels(w: number, h: number, d: number, pal: Pick<Palette, "metal" | "accent" | "top">): Cell[] {
  const tiers = Math.max(1, Math.round(h / 0.55)), step = h / tiers, zc = d / 2 - 0.03, front = d - 0.03;
  const out: Cell[] = [[0, 0, -0.022, w, h, 0.012, "#b5ad9c"]];
  const bays = Math.max(1, Math.round(w / 1.4));
  for (let b = 0; b <= bays; b++) out.push([-w / 2 + 0.02 + (b * (w - 0.04)) / bays, 0, zc, 0.04, h, d, pal.metal]);
  for (let t = 0; t < tiers; t++) {
    const y = -h / 2 + t * step + 0.02;
    out.push([0, y, zc, w, 0.035, d, pal.top]);
    for (let b = 0; b < bays; b++) {
      let x = -w / 2 + (b * w) / bays + 0.06;
      const end = -w / 2 + ((b + 1) * w) / bays - 0.05;
      for (let i = 0; ; i++) {
        const r = (i * 5 + t * 3 + b * 7) % 8;
        const bw = 0.24 + (r % 4) * 0.055, bh = Math.min(step - 0.1, 0.2 + ((r * 3) % 5) * 0.05), bd = d - 0.06 - (r % 3) * 0.02;
        if (x + bw > end) break;
        if (r !== 7) { // ogni tanto un posto vuoto
          const cx = x + bw / 2, cy = y + 0.018 + bh / 2, z = front - 0.02;
          out.push([cx, cy, z - bd / 2, bw - 0.015, bh, bd, KRAFT[r % 4]]);
          out.push([cx, cy, z + 0.001, 0.045, bh, 0.004, "#e3cfa4"]); // nastro
          out.push([cx + bw * 0.22, cy - bh * 0.12, z + 0.004, bw * 0.36, bh * 0.4, 0.004, PAPER]);
          for (let l = 0; l < 3; l++) out.push([cx + bw * 0.22, cy - bh * (0.02 + l * 0.09), z + 0.007, bw * (0.26 - l * 0.05), 0.008, 0.002, INK]);
          if (r % 3 === 0) out.push([cx - bw * 0.26, cy + bh * 0.2, z + 0.004, 0.06, 0.06, 0.004, pal.accent, 0.12]);
        }
        x += bw + 0.012;
      }
    }
  }
  out.push([0, h / 2, zc, w, 0.03, d, pal.metal]);
  return out;
}

/** Cuffia con microfono vista di fronte, larga 17 cm; (x, y) = sommità dell'archetto. */
const headset = (x: number, y: number, z: number, c: string): Cell[] => [
  [x, y - 0.012, z, 0.09, 0.022, 0.03, DARK], [x - 0.062, y - 0.04, z, 0.075, 0.02, 0.03, DARK, 0.95], [x + 0.062, y - 0.04, z, 0.075, 0.02, 0.03, DARK, -0.95],
  [x - 0.085, y - 0.105, z, 0.018, 0.09, 0.03, DARK], [x + 0.085, y - 0.105, z, 0.018, 0.09, 0.03, DARK],
  [x - 0.08, y - 0.165, z + 0.004, 0.045, 0.09, 0.075, c], [x + 0.08, y - 0.165, z + 0.004, 0.045, 0.09, 0.075, c],
  [x - 0.045, y - 0.225, z + 0.02, 0.095, 0.012, 0.014, DARK, -0.55], [x + 0.002, y - 0.25, z + 0.022, 0.035, 0.024, 0.026, "#15181a"],
];

function headsets(w: number, h: number, pal: Palette): Cell[] {
  const n = Math.max(2, Math.floor(w / 0.27));
  return [
    [0, 0, 0, w, h, 0.03, pal.wood], [0, h / 2 - 0.05, 0.02, w - 0.06, 0.05, 0.02, pal.top], [0, -h / 2 + 0.02, 0.05, w, 0.025, 0.11, pal.top],
    ...Array.from({ length: n }, (_, i): Cell[] => {
      const x = -w / 2 + ((i + 0.5) * w) / n, y = h / 2 - 0.09;
      const peg: Cell = [x, y - 0.034, 0.05, 0.022, 0.022, 0.09, pal.metal];
      return i % 5 === 3 ? [peg] : [peg, ...headset(x, y, 0.07, i % 2 ? pal.accent : pal.fabric)]; // un gancio libero: qualcuno è al telefono
    }).flat(),
  ];
}

/** Postazione a parete: pannelli fonoassorbenti, mensola, schermo, tastiera, telefono e cuffia appesa. */
function station(w: number, h: number, d: number, pal: Palette): Cell[] {
  const base = -h / 2 + 0.08, zc = d / 2 - 0.03, sx = -w * 0.1;
  return [
    [0, 0, 0, w, h, 0.04, pal.fabric],
    ...[-0.25, 0, 0.25].map((k): Cell => [k * w, 0.04, 0.021, 0.008, h - 0.1, 0.004, DARK]),
    [0, h / 2, 0.01, w, 0.03, 0.07, pal.top],
    ...[-1, 1].map((s): Cell => [s * (w / 2 - 0.015), 0.04, zc, 0.03, h - 0.1, d, pal.fabric]), // spalle
    [0, base, zc, w, 0.04, d, pal.top], [0, base - 0.04, d - 0.05, w, 0.05, 0.02, pal.wood],
    // schermo con le schede dei clienti (righe senza testo)
    [sx, base + 0.05, 0.08, 0.2, 0.05, 0.1, DARK], [sx, base + 0.31, 0.07, 0.56, 0.42, 0.05, "#e4dfcd"], [sx, base + 0.32, 0.097, 0.48, 0.33, 0.006, "#17414a"],
    [sx, base + 0.455, 0.101, 0.48, 0.045, 0.004, pal.accent],
    ...[0, 1, 2, 3].flatMap((i): Cell[] => [[sx - 0.19, base + 0.39 - i * 0.062, 0.102, 0.04, 0.036, 0.003, "#8fe3d2"], [sx + 0.02 - (i % 2) * 0.04, base + 0.39 - i * 0.062, 0.102, 0.3 - (i % 2) * 0.08, 0.016, 0.003, "#bff2e6"]]),
    [sx, base + 0.03, 0.18, 0.42, 0.02, 0.12, "#d5d0bf"], ...[0, 1, 2].map((r): Cell => [sx, base + 0.043, 0.145 + r * 0.034, 0.37, 0.008, 0.022, "#8c8f8c"]),
    // telefono
    [w * 0.33, base + 0.04, 0.13, 0.17, 0.04, 0.18, DARK], [w * 0.33 - 0.055, base + 0.075, 0.13, 0.04, 0.035, 0.19, "#15181a"], [w * 0.33 + 0.03, base + 0.063, 0.15, 0.07, 0.008, 0.09, "#c9ccce"],
    [w * 0.36, h / 2 - 0.13, 0.05, 0.02, 0.02, 0.07, pal.metal], ...headset(w * 0.36, h / 2 - 0.1, 0.075, pal.accent),
    ...[["#f0dc8a", -0.05], ["#f2b8a0", 0.05]].map(([c, rz], i): Cell => [-w * 0.41, h * 0.3 - i * 0.14, 0.025, 0.09, 0.09, 0.004, c as string, rz as number]),
  ];
}

const SHIFT = ["#4f93c4", "#e8b23c", "#7a62a8"];
/** Tabellone dei turni: persone sulle righe, giorni sulle colonne, una calamita colorata per turno. */
function shifts(w: number, h: number, pal: Palette): Cell[] {
  const cols = 7, rows = 6, gx = -w / 2 + w * 0.2, gw = w * 0.77, head = h * 0.13, gh = h * 0.8, top = h / 2 - 0.03 - head;
  const cw = gw / cols, ch = gh / rows;
  const out: Cell[] = [
    [0, 0, 0, w, h, 0.03, pal.metal], [0, 0, 0.012, w - 0.05, h - 0.05, 0.02, "#fbfaf5"], [0, h / 2 - 0.03 - head / 2, 0.024, w - 0.05, head, 0.004, pal.fabric],
    [0, -h / 2 - 0.01, 0.045, w * 0.5, 0.02, 0.08, pal.metal], [-w * 0.08, -h / 2 + 0.008, 0.05, 0.12, 0.018, 0.018, "#b3392c"], [w * 0.08, -h / 2 + 0.008, 0.05, 0.12, 0.018, 0.018, "#2f6db0"],
  ];
  for (let c = 0; c < cols; c++) out.push([gx + (c + 0.5) * cw, h / 2 - 0.03 - head / 2, 0.028, cw * 0.4, head * 0.28, 0.003, PAPER]);
  for (let c = 0; c <= cols; c++) out.push([gx + c * cw, top - gh / 2, 0.023, 0.005, gh, 0.003, "#b9bdbb"]);
  for (let r = 0; r < rows; r++) {
    const y = top - (r + 0.5) * ch;
    out.push([0, y - ch / 2, 0.023, w - 0.05, 0.005, 0.003, "#b9bdbb"]);
    out.push([-w / 2 + w * 0.05, y, 0.026, ch * 0.55, ch * 0.55, 0.006, [pal.accent, "#6f9c86", "#a86a5a"][r % 3]], [-w / 2 + w * 0.135, y, 0.026, w * 0.09, ch * 0.16, 0.004, INK]);
    for (let c = 0; c < cols; c++) {
      const k = (c * 3 + r * 5) % 7;
      if (k < 5) out.push([gx + (c + 0.5) * cw, y, 0.029, cw * 0.78, ch * 0.58, 0.012, SHIFT[(r + Math.floor(c / 2)) % 3]]);
    }
  }
  return out;
}

/** Insegna del servizio: due fumetti su doghe di legno, nessun testo. */
function bubbles(w: number, h: number, pal: Palette): Cell[] {
  const n = Math.round(w / 0.12);
  const bubble = (x: number, y: number, bw: number, bh: number, z: number, c: string, dot: string, s: 1 | -1): Cell[] => [
    [x, y, z, bw, bh - 0.06, 0.03, c], [x, y, z, bw - 0.06, bh, 0.03, c], // angoli smussati
    [x + s * bw * 0.24, y - bh / 2 - 0.02, z, 0.12, 0.09, 0.028, c, s * 0.6],
    ...[-1, 0, 1].map((i): Cell => [x + i * bw * 0.22, y, z + 0.018, bw * 0.11, bw * 0.11, 0.01, dot]),
  ];
  return [
    [0, 0, 0, w, h, 0.02, pal.wood],
    ...Array.from({ length: n }, (_, i): Cell => [-w / 2 + ((i + 0.5) * w) / n, 0, 0.02, w / n - 0.022, h, 0.025, pal.top]),
    ...bubble(-w * 0.12, h * 0.1, w * 0.48, h * 0.5, 0.05, pal.accent, PAPER, -1),
    ...bubble(w * 0.22, -h * 0.14, w * 0.36, h * 0.38, 0.075, pal.fabric, PAPER, 1),
  ];
}

/** Sportello: serranda a metà, retro con la posta, mensola con campanello, numeretti e opuscoli. */
function hatch(w: number, h: number, d: number, pal: Palette): Cell[] {
  const ledge = -h / 2 + 0.03, iw = w - 0.16, top = ledge + 0.02;
  const out: Cell[] = [
    [0, 0, 0, w, h, 0.03, pal.wood], [0, 0.02, 0.018, iw, h - 0.14, 0.006, "#3b4a4c"],
    ...[-1, 1].map((s): Cell => [s * (w / 2 - 0.04), 0, 0.04, 0.08, h, 0.09, pal.top]), [0, h / 2 - 0.08, 0.06, w, 0.16, 0.13, pal.top],
    [0, ledge, d / 2 - 0.03, w + 0.06, 0.045, d, pal.top], [0, ledge - 0.05, 0.05, w - 0.1, 0.06, 0.1, pal.wood],
  ];
  for (let i = 0; i < 5; i++) out.push([0, h / 2 - 0.19 - i * 0.05, 0.05, iw, 0.044, 0.02, i % 2 ? "#c9cfcd" : "#b7bfbd"]); // serranda
  // retro: ripiano con scatole e cartelle
  out.push([0, -h * 0.1, 0.03, iw, 0.02, 0.02, pal.metal]);
  for (let i = 0; i < Math.floor(iw / 0.2); i++) {
    const bh = 0.1 + (i % 3) * 0.035;
    if (i % 5 !== 3) out.push([-iw / 2 + 0.12 + i * 0.2, -h * 0.1 + 0.01 + bh / 2, 0.028, 0.15, bh, 0.012, [KRAFT[1], pal.accent, "#6f9c94", KRAFT[3]][i % 4]]);
  }
  out.push(
    [0, top + 0.012, d * 0.55, 0.13, 0.02, 0.13, DARK], [0, top + 0.045, d * 0.55, 0.1, 0.05, 0.1, "#d9b04c"], [0, top + 0.08, d * 0.55, 0.05, 0.03, 0.05, "#d9b04c"], [0, top + 0.103, d * 0.55, 0.018, 0.02, 0.018, DARK], // campanello
    [w * 0.33, top + 0.11, d * 0.45, 0.15, 0.22, 0.13, "#b3392c"], [w * 0.33, top + 0.08, d * 0.45 + 0.068, 0.07, 0.012, 0.006, DARK], [w * 0.33, top + 0.045, d * 0.45 + 0.072, 0.06, 0.07, 0.004, PAPER], // numeretti
    ...[0, 1, 2].map((i): Cell => [-w * 0.36 + i * 0.13, top + 0.09, d * 0.4, 0.1, 0.17, 0.02, [PAPER, pal.fabric, "#f0dc8a"][i]]),
    [-w * 0.36 + 0.13, top + 0.04, d * 0.4 + 0.02, 0.4, 0.08, 0.02, pal.metal],
  );
  return out;
}

export function supportCells(kind: SupportKind, w: number, d: number, h: number, pal: Palette): Cell[] {
  switch (kind) {
    case "parcels": return parcels(w, h, d, pal);
    case "headsets": return headsets(w, h, pal);
    case "station": return station(w, h, d, pal);
    case "shifts": return shifts(w, h, pal);
    case "bubbles": return bubbles(w, h, pal);
    case "hatch": return hatch(w, h, d, pal);
  }
}
