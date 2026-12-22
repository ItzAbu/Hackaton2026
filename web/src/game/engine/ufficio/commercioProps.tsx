// Prop interattive di magazzino e negozio ("Crea stanza"). Fronte verso +z, retro contro il muro. Parti ferme in Boxes, parti mobili a parte.
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { phase, type AnimVal } from "../anim";
import { B } from "../props";
import { Boxes, type Cell } from "./Boxes";
import { carton, goodsRow, palletBase } from "./commercioCells";

type Anim = { anim: RefObject<AnimVal> };
const PAPER = "#f7f3e6";
const INK = "#3a3f44";
const DARK = "#2c3134";
const STEEL = "#8f979c";
const WOOD = "#a9744a", WOOD_D = "#7d5233", RED = "#d2452f", GREEN = "#2f7a5f";

/* ---------- Banco spedizioni 2.0 x 0.9: bilancia col pacco, stampante di etichette, nastro ---------- */
const T = 0.9;
const SHIPPING: Cell[] = [
  [0, T - 0.025, 0, 1.96, 0.05, 0.84, "#c9a06a"], [0, T - 0.07, 0.4, 1.9, 0.06, 0.03, "#2c5a94"], [0, 0.22, -0.02, 1.86, 0.03, 0.74, STEEL],
  ...[-1, 1].flatMap((x) => [-1, 1].map((z): Cell => [x * 0.93, T / 2 - 0.02, z * 0.37, 0.06, T - 0.04, 0.06, "#2c5a94"])),
  // pannello forato con attrezzi e rotolo di pluriball
  ...[-1, 1].map((s): Cell => [s * 0.93, 1.25, -0.4, 0.05, 0.75, 0.05, "#2c5a94"]), [0, 1.36, -0.41, 1.82, 0.5, 0.02, "#d9dcda"], [0, 1.62, -0.34, 1.9, 0.04, 0.2, "#e2702a"],
  [-0.7, 1.42, -0.39, 0.03, 0.26, 0.02, RED], [-0.7, 1.27, -0.39, 0.1, 0.06, 0.02, STEEL], [-0.52, 1.38, -0.39, 0.22, 0.03, 0.02, "#e9b92c"], [-0.52, 1.3, -0.39, 0.22, 0.03, 0.02, "#e9b92c"],
  [0.3, 1.38, -0.39, 0.24, 0.32, 0.01, PAPER], ...[0, 1, 2, 3].map((i): Cell => [0.28, 1.47 - i * 0.06, -0.383, 0.16 - (i % 2) * 0.04, 0.012, 0.004, INK]),
  [0.62, 1.38, -0.39, 0.24, 0.32, 0.01, "#cfe0ea"], ...[0, 1, 2, 3].map((i): Cell => [0.62, 1.47 - i * 0.06, -0.383, 0.17, 0.012, 0.004, i === 2 ? RED : INK]),
  // sotto: scatole da montare e scatole pronte
  ...[0, 1, 2, 3, 4].map((i): Cell => [-0.45, 0.26 + i * 0.03, 0, 0.8, 0.026, 0.55, i % 2 ? "#c79c66" : "#b98d58"]), ...carton(0.25, 0.235, 0.02, 0.38, 0.3, 0.45, 1), ...carton(0.67, 0.235, 0.02, 0.36, 0.38, 0.45, 3),
  // bilancia con display inclinato e pacco
  [-0.42, T + 0.03, 0.02, 0.62, 0.06, 0.5, DARK], [-0.42, T + 0.07, 0.02, 0.6, 0.02, 0.48, "#c5cbce"], ...carton(-0.42, T + 0.08, 0, 0.44, 0.3, 0.36, 3),
  [-0.85, T + 0.13, 0.1, 0.03, 0.26, 0.03, DARK], [-0.85, T + 0.27, 0.11, 0.2, 0.12, 0.05, DARK], [-0.85, T + 0.27, 0.137, 0.16, 0.07, 0.006, "#a8e8b4"], ...[0, 1, 2].map((i): Cell => [-0.89 + i * 0.04, T + 0.27, 0.142, 0.022, 0.04, 0.003, "#1c3a24"]),
  // stampante di etichette, tendinastro e penna ottica
  [0.42, T + 0.12, -0.08, 0.32, 0.24, 0.34, "#d9dcda"], [0.42, T + 0.25, -0.1, 0.28, 0.03, 0.28, DARK], [0.42, T + 0.1, 0.092, 0.24, 0.03, 0.01, DARK], [0.53, T + 0.19, 0.093, 0.04, 0.03, 0.01, "#5be08a"],
  [0.8, T + 0.04, 0.05, 0.1, 0.08, 0.3, RED], [0.8, T + 0.12, 0.0, 0.06, 0.16, 0.16, "#e3cfa4", Math.PI / 2], [0.8, T + 0.1, 0.19, 0.08, 0.06, 0.02, STEEL],
  [0.1, T + 0.02, 0.24, 0.07, 0.04, 0.16, "#e9b92c"], [0.1, T + 0.045, 0.16, 0.09, 0.05, 0.06, DARK],
];

export function ShippingDesk({ anim }: Anim) {
  const label = useRef<Group>(null);
  useFrame(() => {
    if (label.current) label.current.position.z = 0.02 + phase(anim.current, 0.42, 1.0) * 0.17;
  });
  return (
    <group>
      <Boxes cells={SHIPPING} matte />
      {/* l'etichetta esce dalla stampante */}
      <group ref={label} position={[0.42, T + 0.1, 0.02]}>
        <B p={[0, 0, 0]} s={[0.2, 0.004, 0.22]} c="#ffffff" />
        <B p={[0, 0.003, 0.05]} s={[0.15, 0.002, 0.05]} c={INK} />
        <B p={[-0.02, 0.003, -0.02]} s={[0.1, 0.002, 0.012]} c={INK} />
      </group>
    </group>
  );
}

/* ---------- Bancale 1.3 x 0.9: due strati di scatole e una aperta in cima, con la distinta ---------- */
const OPEN_X = -0.24, OPEN_Y = 0.94;
const PALLET: Cell[] = [
  ...palletBase(1.2, 0.8),
  ...[0, 1].flatMap((l) => [-1, 0, 1].flatMap((x) => [-1, 1].flatMap((z) => carton(x * 0.39, 0.13 + l * 0.4, z * 0.19, 0.38, 0.395, 0.37, x + z + l + 4)))),
  ...carton(0.36, 0.935, -0.02, 0.42, 0.32, 0.5, 2),
  // reggette attorno al carico
  ...[-1, 1].flatMap((s): Cell[] => [[s * 0.2, 0.53, 0.381, 0.025, 0.8, 0.006, "#2c5a94"], [s * 0.2, 0.934, 0, 0.025, 0.006, 0.76, "#2c5a94"]]),
  // scatola aperta: pareti, fondo e contenuto
  [OPEN_X, OPEN_Y + 0.01, 0, 0.6, 0.02, 0.5, "#8f6a3c"], ...[-1, 1].flatMap((s): Cell[] => [[OPEN_X + s * 0.295, OPEN_Y + 0.14, 0, 0.012, 0.28, 0.5, "#c79c66"], [OPEN_X, OPEN_Y + 0.14, s * 0.245, 0.6, 0.28, 0.012, "#c79c66"]]),
  ...[0, 1, 2, 3, 4, 5].map((i): Cell => [OPEN_X - 0.18 + (i % 3) * 0.18, OPEN_Y + 0.12, i < 3 ? -0.11 : 0.11, 0.15, 0.2, 0.18, ["#3d74a8", PAPER, "#e2702a"][(i + (i > 2 ? 1 : 0)) % 3]]),
  // distinta in busta trasparente sul fronte
  [0, 0.62, 0.386, 0.24, 0.31, 0.006, "#2c5a94"], [0, 0.62, 0.391, 0.21, 0.28, 0.004, PAPER], ...[0, 1, 2, 3, 4].map((i): Cell => [-0.01, 0.71 - i * 0.04, 0.394, 0.15 - (i % 2) * 0.04, 0.01, 0.002, INK]),
];

export function PalletStack({ anim }: Anim) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(() => {
    const a = 0.25 + phase(anim.current, 0.35, 0.8) * 1.9; // le falde si aprono
    if (left.current) left.current.rotation.z = a;
    if (right.current) right.current.rotation.z = -a;
  });
  return (
    <group>
      <Boxes cells={PALLET} matte />
      <group ref={left} position={[OPEN_X - 0.295, OPEN_Y + 0.28, 0]}><B p={[0.14, 0, 0]} s={[0.28, 0.01, 0.49]} c="#d0a874" /></group>
      <group ref={right} position={[OPEN_X + 0.295, OPEN_Y + 0.28, 0]}><B p={[-0.14, 0, 0]} s={[0.28, 0.01, 0.49]} c="#d0a874" /></group>
    </group>
  );
}

/* ---------- Banco cassa 2.0 x 0.9: nastro, registratore con cassetto, lettore di carte ---------- */
const K = 0.92, RX = 0.5;
const CHECKOUT: Cell[] = [
  [0, K / 2 - 0.02, -0.02, 1.92, K - 0.04, 0.78, WOOD], [0, 0.05, 0, 1.86, 0.1, 0.8, WOOD_D], [0, K - 0.02, 0, 2.0, 0.05, 0.88, "#f3e8d2"],
  ...Array.from({ length: 9 }, (_, i): Cell => [-0.88 + i * 0.22, 0.46, 0.375, 0.2, 0.62, 0.02, i % 2 ? PAPER : GREEN]),
  // nastro con la spesa e il divisorio
  [-0.42, K + 0.015, 0.02, 1.02, 0.03, 0.52, "#1f2426"], ...[-1, 1].map((s): Cell => [-0.42, K + 0.025, 0.02 + s * 0.28, 1.06, 0.05, 0.04, STEEL]),
  ...goodsRow(-0.86, -0.38, K + 0.03, 0.02, 0.27, 1), ...goodsRow(-0.74, -0.42, K + 0.03, 0.2, 0.2, 4), [-0.2, K + 0.055, 0.02, 0.05, 0.05, 0.46, RED],
  [0.0, K + 0.035, 0.02, 0.16, 0.01, 0.3, "#9fb8c0"], [0.0, K + 0.042, 0.02, 0.02, 0.006, 0.26, RED], // lettore ottico
  // registratore: base col cassetto, tasti, schermo del totale
  [RX, K + 0.12, -0.12, 0.56, 0.06, 0.5, DARK], ...[-1, 1].map((s): Cell => [RX + s * 0.265, K + 0.05, -0.12, 0.03, 0.12, 0.5, DARK]), [RX, K + 0.05, -0.35, 0.5, 0.12, 0.02, DARK],
  [RX, K + 0.2, -0.16, 0.46, 0.12, 0.36, "#e4dfcd"], [RX - 0.08, K + 0.27, -0.06, 0.26, 0.02, 0.15, "#c9c2ac"],
  ...Array.from({ length: 12 }, (_, i): Cell => [RX - 0.18 + (i % 4) * 0.062, K + 0.285, -0.11 + Math.floor(i / 4) * 0.045, 0.048, 0.02, 0.034, i % 4 === 3 ? (i === 11 ? GREEN : RED) : PAPER]),
  [RX + 0.15, K + 0.29, -0.1, 0.12, 0.06, 0.14, "#c9c2ac"], [RX + 0.15, K + 0.38, -0.1, 0.09, 0.14, 0.004, "#ffffff"], ...[0, 1, 2].map((i): Cell => [RX + 0.15, K + 0.41 - i * 0.03, -0.096, 0.06, 0.008, 0.002, INK]), // scontrino
  [RX - 0.03, K + 0.36, -0.26, 0.05, 0.24, 0.05, DARK], [RX - 0.03, K + 0.55, -0.24, 0.4, 0.24, 0.05, DARK], [RX - 0.03, K + 0.55, -0.212, 0.36, 0.2, 0.006, "#17414a"],
  [RX - 0.03, K + 0.6, -0.208, 0.3, 0.05, 0.004, "#bff2e6"], ...[0, 1].map((i): Cell => [RX - 0.07 + i * 0.03, K + 0.52 - i * 0.04, -0.208, 0.2, 0.014, 0.004, "#8fe3d2"]),
  // lettore di carte e sacchetti
  [0.88, K + 0.06, 0.16, 0.05, 0.08, 0.05, DARK], [0.88, K + 0.12, 0.17, 0.11, 0.04, 0.18, "#3a4348"], [0.88, K + 0.142, 0.12, 0.08, 0.006, 0.05, "#a8e8b4"], ...[0, 1, 2, 3, 4, 5].map((i): Cell => [0.855 + (i % 3) * 0.025, K + 0.143, 0.18 + Math.floor(i / 3) * 0.03, 0.018, 0.008, 0.02, PAPER]),
  [0.88, K + 0.17, -0.24, 0.18, 0.34, 0.12, "#c79c66"], [0.88, K + 0.17, -0.178, 0.09, 0.09, 0.004, GREEN], ...[-1, 1].map((s): Cell => [0.88 + s * 0.035, K + 0.38, -0.19, 0.01, 0.09, 0.01, WOOD_D]), [0.88, K + 0.425, -0.19, 0.08, 0.01, 0.01, WOOD_D],
];
const CASH: Cell[] = [
  [0, 0, 0, 0.5, 0.1, 0.02, "#444b51"], [0, 0.01, 0.014, 0.12, 0.02, 0.012, STEEL], [0, -0.04, -0.2, 0.48, 0.01, 0.38, DARK], ...[-1, 1].map((s): Cell => [s * 0.24, -0.01, -0.2, 0.01, 0.07, 0.38, DARK]),
  ...["#8fb09a", "#d9a08a", "#9fb6cc", "#e0c27a"].flatMap((c, i): Cell[] => [[-0.17 + i * 0.113, -0.02, -0.27, 0.09, 0.02, 0.18, c], [-0.17 + i * 0.113, -0.02, -0.09, 0.07, 0.02, 0.07, i % 2 ? "#c9a14e" : "#c4c9c6"]]), // banconote e monete
];

export function Checkout({ anim }: Anim) {
  const cash = useRef<Group>(null);
  useFrame(() => {
    if (cash.current) cash.current.position.z = 0.135 + phase(anim.current, 0.45, 0.8) * 0.26;
  });
  return (
    <group>
      <Boxes cells={CHECKOUT} matte />
      <group ref={cash} position={[RX, K + 0.055, 0.135]}><Boxes cells={CASH} matte /></group>
    </group>
  );
}

/* ---------- Espositore 1.3 x 0.65 x 1.75: tre gradini di prodotti, cartello dell'offerta ---------- */
const STEPS: [number, number][] = [[0.38, 0.3], [0.72, 0.1], [1.06, -0.1]]; // [quota, fronte]
const DISPLAY: Cell[] = [
  [0, 0.05, 0, 1.22, 0.1, 0.6, WOOD_D],
  ...STEPS.flatMap(([y, z], i): Cell[] => [
    [0, y / 2 + 0.03, (z - 0.31) / 2, 1.2, y, z + 0.31, i % 2 ? "#b9835a" : WOOD], [0, y + 0.035, (z - 0.31) / 2, 1.24, 0.03, z + 0.31, "#f3e8d2"], [0, y - 0.01, z + 0.006, 1.2, 0.06, 0.012, RED],
    ...[-0.42, 0, 0.42].map((x): Cell => [x, y - 0.01, z + 0.014, 0.16, 0.05, 0.004, PAPER]),
    ...goodsRow(-0.58, i === 1 ? -0.1 : 0.58, y + 0.05, z - 0.03, 0.26, i * 2 + 1), ...(i === 1 ? goodsRow(0.12, 0.58, y + 0.05, z - 0.03, 0.26, 6) : []),
  ]),
  // cartello: cornice e grande bollino, senza testo
  ...[-1, 1].map((s): Cell => [s * 0.52, 1.35, -0.27, 0.04, 0.7, 0.04, WOOD_D]), [0, 1.58, -0.26, 1.2, 0.34, 0.04, RED], [0, 1.58, -0.236, 1.12, 0.26, 0.006, "#f9e7b8"],
  ...[0, 1, 2].map((k): Cell => [-0.36, 1.58, -0.23 + k * 0.001, 0.18, 0.18, 0.006, RED, (k * Math.PI) / 6]), [-0.36, 1.58, -0.222, 0.1, 0.022, 0.006, PAPER, 0.8], [-0.39, 1.61, -0.222, 0.03, 0.03, 0.006, PAPER], [-0.33, 1.55, -0.222, 0.03, 0.03, 0.006, PAPER],
  [0.12, 1.62, -0.23, 0.6, 0.05, 0.006, GREEN], [0.04, 1.54, -0.23, 0.44, 0.03, 0.006, INK],
];
const PICK: Cell[] = [[0, 0.13, 0, 0.16, 0.26, 0.14, "#e9b23a"], [0, 0.14, 0.072, 0.12, 0.12, 0.004, PAPER], [0, 0.15, 0.076, 0.08, 0.04, 0.003, RED], [0, 0.235, 0.072, 0.16, 0.03, 0.004, GREEN]];

export function DisplayStand({ anim }: Anim) {
  const pick = useRef<Group>(null);
  useFrame(() => {
    const g = pick.current;
    if (!g) return;
    const k = phase(anim.current, 0.38, 0.8);
    g.position.set(0.01, 0.77 + k * 0.1, k * 0.2);
    g.rotation.y = k * 0.5;
  });
  return (
    <group>
      <Boxes cells={DISPLAY} matte />
      <group ref={pick} position={[0.01, 0.77, 0]}><Boxes cells={PICK} matte /></group>
    </group>
  );
}
