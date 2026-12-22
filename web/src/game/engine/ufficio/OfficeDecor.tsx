// Arredi delle stanze di contabile, assistenza clienti, magazzino e negozio. Fronte verso +z, retro sul muro.
import { useMemo } from "react";
import { itemSize, type Item, type Palette } from "../layouts";
import { B } from "../props";
import { binderRow, Boxes, type Cell } from "./Boxes";
import { supportCells } from "./assistenzaCells";
import { tradeCells } from "./commercioCells";
import { isTradeKind, type OfficeKind } from "./layouts";

const PAPER = "#f7f3e6";
const INK = "#3a3f44";

function mailslots(w: number, h: number, d: number, pal: Palette): Cell[] {
  const out: Cell[] = [[0, 0, -0.02, w, h, 0.02, "#3d2817"]];
  const cols = 6, rows = 4;
  const z = d / 2 - 0.03;
  for (let c = 0; c <= cols; c++) out.push([-w / 2 + (c * w) / cols, 0, z, 0.022, h, d, pal.top]);
  for (let r = 0; r <= rows; r++) out.push([0, -h / 2 + (r * h) / rows, z, w + 0.022, 0.022, d, pal.top]);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + ((c + 0.5) * w) / cols, y = -h / 2 + (r * h) / rows + 0.011;
      out.push([x, y + 0.004, d - 0.022, 0.1, 0.022, 0.006, PAPER]); // targhetta
      const n = (c * 5 + r * 3) % 4; // buste
      for (let i = 0; i < n; i++) out.push([x + (i - 1) * 0.008, y + 0.02 + i * 0.016, z - 0.01, 0.2, 0.011, d * 0.78, ["#f7f3e6", "#e7d3a0", "#dfe7ee"][(i + c) % 3]]);
    }
  }
  return out;
}

function calendar(w: number, h: number, pal: Palette): Cell[] {
  const head = h * 0.17;
  const out: Cell[] = [[0, 0, 0, w, h, 0.02, PAPER], [0, h / 2 - head / 2, 0.012, w, head, 0.006, pal.accent], [0, h / 2 - head / 2, 0.017, w * 0.34, head * 0.3, 0.004, PAPER]];
  const cols = 7, rows = 5, gw = w * 0.94, gh = h - head - 0.05;
  const top = h / 2 - head - 0.02;
  for (let r = 0; r <= rows; r++) out.push([0, top - (r * gh) / rows, 0.012, gw, 0.005, 0.004, "#9aa0a2"]);
  for (let c = 0; c <= cols; c++) out.push([-gw / 2 + (c * gw) / cols, top - gh / 2, 0.012, 0.005, gh, 0.004, "#9aa0a2"]);
  const cw = gw / cols, ch = gh / rows;
  for (let i = 0; i < cols * rows; i++) {
    const x = -gw / 2 + ((i % cols) + 0.5) * cw, y = top - (Math.floor(i / cols) + 0.5) * ch;
    out.push([x - cw * 0.28, y + ch * 0.26, 0.013, cw * 0.2, ch * 0.16, 0.003, i % cols > 4 ? "#b3392c" : INK]);
    // il 16 e il 30: scadenze cerchiate; altri giorni con appunti
    if (i === 15 || i === 29) out.push([x, y - ch * 0.12, 0.014, cw * 0.8, ch * 0.42, 0.004, "#d6452f"]);
    else if (i % 5 === 2) out.push([x, y - ch * 0.14, 0.014, cw * 0.7, ch * 0.24, 0.004, ["#f0c24a", "#7fb08a", "#86a9cc"][i % 3]]);
  }
  return out;
}

function chart(w: number, h: number, pal: Palette): Cell[] {
  const out: Cell[] = [[0, 0, 0, w, h, 0.03, INK], [0, 0, 0.012, w - 0.06, h - 0.06, 0.016, PAPER], [-w * 0.2, h * 0.38, 0.022, w * 0.42, 0.035, 0.004, INK]];
  const bw = w * 0.8, base = -h * 0.36, bh = h * 0.62;
  for (let i = 0; i <= 4; i++) out.push([0, base + (i * bh) / 4, 0.021, bw, i ? 0.004 : 0.01, 0.003, i ? "#c4c1b4" : INK]);
  const v = [0.42, 0.5, 0.38, 0.62, 0.58, 0.74, 0.7, 0.92];
  v.forEach((k, i) => {
    const x = -bw / 2 + ((i + 0.5) * bw) / v.length;
    out.push([x - bw * 0.022, base + (k * bh) / 2, 0.024, bw * 0.045, k * bh, 0.006, pal.fabric]);
    out.push([x + bw * 0.026, base + (k * bh * 0.72) / 2, 0.024, bw * 0.045, k * bh * 0.72, 0.006, pal.accent]);
  });
  return out;
}

function notice(w: number, h: number, pal: Palette): Cell[] {
  const out: Cell[] = [[0, 0, 0, w, h, 0.03, pal.wood], [0, 0, 0.01, w - 0.07, h - 0.07, 0.02, "#c39a68"]];
  const sheets: [number, number, number, number, string][] = [
    [-0.32, 0.12, 0.2, 0.27, PAPER], [-0.08, 0.16, 0.19, 0.2, "#f0dc8a"], [0.2, 0.1, 0.22, 0.29, PAPER], [-0.28, -0.24, 0.24, 0.16, "#cfe0ea"], [0.02, -0.17, 0.19, 0.25, PAPER], [0.34, -0.22, 0.15, 0.15, "#f2b8a0"],
  ];
  const k = w / 1.2;
  sheets.forEach(([x, y, sw, sh, c], i) => {
    const rz = ((i % 3) - 1) * 0.04;
    out.push([x * k, y, 0.022 + i * 0.0005, sw, sh, 0.004, c, rz]);
    for (let l = 0; l < 3; l++) out.push([x * k - sw * 0.08, y + sh * (0.18 - l * 0.18), 0.026, sw * (0.66 - l * 0.12), 0.01, 0.002, "#83837c", rz]);
    out.push([x * k, y + sh / 2 - 0.02, 0.03, 0.022, 0.022, 0.014, i % 2 ? "#2f6db0" : "#c0392b"]);
  });
  return out;
}

/** Paesaggio a campiture in cornice dorata con passe-partout; c = colore delle colline. */
function painting(w: number, h: number, c: string): Cell[] {
  const iw = w - 0.26, ih = h - 0.26;
  return [
    [0, 0, 0, w, h, 0.05, "#a07a34"], [0, 0, 0.022, w - 0.07, h - 0.07, 0.014, "#5e451c"], [0, 0, 0.026, w - 0.12, h - 0.12, 0.012, "#ece4cd"],
    [0, 0, 0.032, iw, ih, 0.008, "#d9d2b4"], [0, ih * 0.2, 0.034, iw, ih * 0.6, 0.008, "#b9c8c4"],
    [iw * 0.22, ih * 0.24, 0.039, ih * 0.16, ih * 0.16, 0.004, "#f0d48a"],
    [-iw * 0.2, -ih * 0.07, 0.04, iw * 0.6, ih * 0.22, 0.004, "#8b9c94"], [iw * 0.2, -ih * 0.17, 0.042, iw * 0.6, ih * 0.24, 0.004, c],
    [0, -ih * 0.39, 0.044, iw, ih * 0.22, 0.004, "#5b5a3a"],
    [-iw * 0.3, -ih * 0.16, 0.046, iw * 0.025, ih * 0.3, 0.004, "#3b2d1c"], [-iw * 0.3, ih * 0.05, 0.047, iw * 0.13, ih * 0.24, 0.004, "#3f5a3a"],
  ];
}

function cellsOf(kind: OfficeKind, w: number, d: number, h: number, pal: Palette, c?: string): Cell[] {
  if (isTradeKind(kind)) return tradeCells(kind, w, d, h, pal);
  switch (kind) {
    case "mailslots": return mailslots(w, h, d, pal);
    case "calendar": return calendar(w, h, pal);
    case "chart": return chart(w, h, pal);
    case "notice": return notice(w, h, pal);
    case "painting": return painting(w, h, c ?? pal.accent);
    case "binders": return [
      [0, -h / 2, d / 2 - 0.03, w, 0.03, d, pal.top],
      ...[-1, 1].map((s): Cell => [s * (w / 2 - 0.12), -h / 2 - 0.07, d / 2 - 0.06, 0.03, 0.12, d * 0.7, pal.metal]),
      ...binderRow(-w / 2 + 0.03, w / 2 - 0.03, -h / 2 + 0.015, d - 0.05, Math.round(w * 10) % 6, d - 0.04),
    ];
    case "pie": return [[0, 0, 0, w, h, 0.03, INK], [0, 0, 0.012, w - 0.06, h - 0.06, 0.016, PAPER], [0, h * 0.39, 0.022, w * 0.5, 0.035, 0.004, INK],
      ...[0, 1, 2].map((i): Cell => [-w * 0.26 + i * w * 0.26, -h * 0.4, 0.022, w * 0.14, 0.03, 0.004, [pal.fabric, pal.accent, "#8aa394"][i]])];
    case "clock": return Array.from({ length: 12 }, (_, i): Cell => {
      const a = (i * Math.PI) / 6;
      return [Math.sin(a) * w * 0.38, Math.cos(a) * w * 0.38, 0.045, i % 3 ? 0.01 : 0.018, i % 3 ? 0.026 : 0.045, 0.004, INK, -a];
    });
    default: return supportCells(kind, w, d, h, pal);
  }
}

export function OfficeBody({ it, kind, pal }: { it: Item; kind: OfficeKind; pal: Palette }) {
  const [w, d, h] = itemSize(it);
  const cells = useMemo(() => cellsOf(kind, w, d, h, pal, it.c), [kind, w, d, h, pal, it.c]);
  return (
    <group position={[0, it.y ?? 1.7, 0]}>
      <Boxes cells={cells} matte={isTradeKind(kind)} />
      {kind === "clock" && (
        <>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[w / 2, w / 2, 0.05, 24]} />
            <meshStandardMaterial color={pal.wood} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <circleGeometry args={[w * 0.44, 24]} />
            <meshStandardMaterial color={PAPER} roughness={0.9} />
          </mesh>
          {/* le nove e dieci */}
          <B p={[-w * 0.12, w * 0.01, 0.048]} s={[0.018, w * 0.24, 0.004]} c={INK} r={[0, 0, 1.48]} />
          <B p={[w * 0.139, w * 0.08, 0.052]} s={[0.012, w * 0.32, 0.004]} c={INK} r={[0, 0, -1.047]} />
          <B p={[0, 0, 0.054]} s={[0.022, 0.022, 0.006]} c={pal.accent} />
        </>
      )}
      {kind === "pie" && [[0, 2.7, pal.fabric], [2.7, 2.1, pal.accent], [4.8, Math.PI * 2 - 4.8, "#8aa394"]].map(([a, len, c], i) => (
        <mesh key={i} position={[0, 0.02, 0.022]}>
          <circleGeometry args={[w * 0.29, 24, a as number, len as number]} />
          <meshStandardMaterial color={c as string} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}
