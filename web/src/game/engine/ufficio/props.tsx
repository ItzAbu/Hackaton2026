// Prop interattive del gioco del CONTABILE. Fronte verso +z, retro contro il muro. Parti ferme in Boxes (un disegno solo), parti mobili a parte.
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { phase, type AnimVal } from "../anim";
import { B } from "../props";
import { parcels } from "./assistenzaCells";
import { ASSISTENZA_DEFS } from "./assistenza";
import { binderRow, Boxes, type Cell } from "./Boxes";

type Anim = { anim: RefObject<AnimVal> };
const H = Math.PI / 2;
const PAPER = "#f7f3e6";
const STEEL = "#7f8b87";
const FRONT = "#96a29d";
const DARK = "#2c3134";
const BRASS = "#c9a14e";

/* ---------- Schedario 1.0 x 0.6 x 1.4: due colonne di quattro cassetti ---------- */
const DW = 0.46, DH = 0.3;
const drawerFront = (x: number, y: number, z: number): Cell[] => [
  [x, y, z, DW, DH, 0.022, FRONT],
  [x, y + 0.07, z + 0.014, 0.17, 0.06, 0.008, "#c4c9c6"], // portaetichetta
  [x, y + 0.07, z + 0.019, 0.15, 0.042, 0.004, PAPER],
  [x - 0.02, y + 0.074, z + 0.022, 0.09, 0.008, 0.002, "#55534c"],
  [x, y - 0.035, z + 0.03, 0.16, 0.018, 0.018, DARK], // maniglia
  [x - 0.07, y - 0.035, z + 0.018, 0.014, 0.018, 0.02, DARK], [x + 0.07, y - 0.035, z + 0.018, 0.014, 0.018, 0.02, DARK],
];
const CAB_YS = [0.22, 0.54, 0.86, 1.18];
const FILING: Cell[] = [
  [0, 0.7, -0.02, 1.0, 1.32, 0.54, STEEL], [0, 0.03, -0.03, 0.94, 0.06, 0.5, DARK], [0, 1.385, 0, 1.0, 0.03, 0.6, "#6c7773"],
  ...[-1, 1].flatMap((s) => CAB_YS.filter((y) => !(s === 1 && y === 0.86)).flatMap((y) => drawerFront(s * 0.24, y, 0.262))),
  [0.24, 0.86, 0.252, DW, DH, 0.004, "#23282a"], // vano del cassetto che si apre
  [0.44, 1.355, 0.256, 0.03, 0.03, 0.012, BRASS], // serratura
  // sopra: vaschetta con pratiche e scatola d'archivio
  [-0.24, 1.415, 0.02, 0.36, 0.015, 0.28, DARK], [-0.415, 1.445, 0.02, 0.012, 0.07, 0.28, DARK], [-0.065, 1.445, 0.02, 0.012, 0.07, 0.28, DARK],
  [-0.24, 1.44, 0.02, 0.3, 0.03, 0.22, PAPER], [-0.235, 1.462, 0.025, 0.3, 0.012, 0.22, "#e7d3a0"],
  [0.25, 1.5, -0.08, 0.34, 0.2, 0.26, "#a98455"], [0.25, 1.595, -0.08, 0.36, 0.03, 0.28, "#93703f"], [0.25, 1.5, 0.053, 0.14, 0.07, 0.004, PAPER],
];
const FOLDER_COLORS = ["#e7c873", "#8fb09a", "#e7c873", "#c98a6a", "#e7c873", "#86a3bf"];
const DRAWER: Cell[] = [
  ...drawerFront(0, 0, 0),
  [0, -DH / 2 + 0.02, -0.23, DW - 0.05, 0.012, 0.44, STEEL], [-DW / 2 + 0.03, -0.03, -0.23, 0.01, 0.2, 0.44, STEEL], [DW / 2 - 0.03, -0.03, -0.23, 0.01, 0.2, 0.44, STEEL],
  ...Array.from({ length: 11 }, (_, i): Cell[] => {
    const z = -0.05 - i * 0.036;
    return [[0, -0.01, z, DW - 0.09, 0.22, 0.012, FOLDER_COLORS[i % 6]], [-0.12 + (i % 4) * 0.08, 0.112, z, 0.07, 0.028, 0.006, PAPER]];
  }).flat(),
];

export function FilingCabinet({ anim }: Anim) {
  const drawer = useRef<Group>(null);
  useFrame(() => {
    if (drawer.current) drawer.current.position.z = 0.262 + phase(anim.current, 0.4, 0.75) * 0.36;
  });
  return (
    <group>
      <Boxes cells={FILING} rough={0.6} metal={0.1} />
      <group ref={drawer} position={[0.24, 0.86, 0.262]}>
        <Boxes cells={DRAWER} rough={0.7} />
      </group>
    </group>
  );
}

/* ---------- Scaffale dei registri 1.6 x 0.4 x 2.1 ---------- */
const WOOD = "#8a6238", WOOD_D = "#6f4c29";
const LEDGERS = ["#5c1f22", "#1f3d33", "#23324f"];
/** Registri rilegati: dorso con nervature e titolo dorati. */
const ledgerRow = (x0: number, n: number, y: number): Cell[] =>
  Array.from({ length: n }, (_, i): Cell[] => {
    const x = x0 + i * 0.084, h = 0.33 + (i % 3) * 0.012;
    const c = LEDGERS[Math.floor(i / 3) % 3];
    return [[x, y + h / 2, 0.02, 0.074, h, 0.28, c], [x, y + h * 0.82, 0.162, 0.076, 0.012, 0.006, BRASS], [x, y + h * 0.62, 0.162, 0.05, 0.05, 0.004, BRASS], [x, y + h * 0.2, 0.162, 0.076, 0.012, 0.006, BRASS]];
  }).flat();
const SHELF_YS = [0.1, 0.52, 0.94, 1.36, 1.74];
const SHELF: Cell[] = [
  [0, 1.05, -0.19, 1.6, 2.1, 0.02, WOOD_D], [-0.78, 1.05, 0, 0.04, 2.1, 0.4, WOOD], [0.78, 1.05, 0, 0.04, 2.1, 0.4, WOOD], [0, 2.08, 0, 1.6, 0.04, 0.4, WOOD],
  [0, 0.045, 0.01, 1.52, 0.09, 0.36, WOOD_D],
  ...SHELF_YS.map((y): Cell => [0, y, 0, 1.52, 0.03, 0.38, WOOD]),
  ...ledgerRow(-0.7, 9, 0.115), ...binderRow(0.1, 0.74, 0.115, 0.15, 2),
  ...binderRow(-0.74, 0.74, 0.535, 0.15, 4),
  ...binderRow(-0.74, 0.2, 0.955, 0.15, 1), ...ledgerRow(0.3, 6, 0.955),
  ...ledgerRow(-0.7, 9, 1.375).filter((c) => Math.abs(c[0] - (-0.7 + 4 * 0.084)) > 0.02), // posto del registro che esce
  // libri mastri coricati e scatola sul ripiano degli occhi
  [0.36, 1.405, 0.02, 0.36, 0.05, 0.28, LEDGERS[1]], [0.35, 1.455, 0.03, 0.34, 0.045, 0.27, LEDGERS[0]], [0.36, 1.5, 0.02, 0.33, 0.04, 0.26, LEDGERS[2]],
  [0.36, 1.405, 0.162, 0.3, 0.03, 0.004, PAPER], [0.35, 1.455, 0.167, 0.28, 0.026, 0.004, PAPER],
  ...[-0.5, -0.08, 0.34].flatMap((x): Cell[] => [[x, 1.885, 0, 0.36, 0.25, 0.3, "#b08d5c"], [x, 1.995, 0, 0.38, 0.03, 0.32, "#967444"], [x, 1.87, 0.152, 0.15, 0.08, 0.004, PAPER], [x, 1.875, 0.155, 0.1, 0.01, 0.002, "#55534c"]]),
];
const BOOK: Cell[] = [
  [0, 0, 0, 0.074, 0.342, 0.28, LEDGERS[1]], [0.002, 0.005, -0.004, 0.056, 0.332, 0.276, PAPER],
  [0, 0.11, 0.142, 0.076, 0.012, 0.006, BRASS], [0, 0.04, 0.142, 0.05, 0.05, 0.004, BRASS], [0, -0.1, 0.142, 0.076, 0.012, 0.006, BRASS],
];

// nel magazzino dei resi lo stesso mobile tiene pacchi; uno si sfila quando si apre l'enigma
const PARCELS = parcels(1.6, 2.1, 0.4, ASSISTENZA_DEFS["assistenza-resi"].pal).map(([x, y, z, ...r]): Cell => [x, y + 1.05, z - 0.2, ...r]);
const [px, py, , pw, ph] = PARCELS.find((c) => c[2] < 0.1 && c[3] > 0.2 && c[3] < 0.5 && c[1] > 1.1)!;
const isPulled = (c: Cell) => Math.abs(c[0] - px) < pw / 2 && Math.abs(c[1] - py) < ph / 2 && c[2] > -0.18;
const PARCEL_SHELF = PARCELS.filter((c) => !isPulled(c));
const PARCEL = PARCELS.filter(isPulled);

export function LedgerShelf({ anim, returns }: Anim & { returns?: boolean }) {
  const book = useRef<Group>(null);
  useFrame(() => {
    const g = book.current;
    if (!g) return;
    const k = phase(anim.current, 0.38, 0.75);
    g.position.z = (returns ? 0 : 0.02) + k * 0.22;
    g.rotation.x = returns ? 0 : k * 0.22;
  });
  if (returns) return (
    <group>
      <Boxes cells={PARCEL_SHELF} />
      <group ref={book}>
        <Boxes cells={PARCEL} />
      </group>
    </group>
  );
  return (
    <group>
      <Boxes cells={SHELF} />
      <group ref={book} position={[-0.7 + 4 * 0.084, 1.546, 0.02]}>
        <Boxes cells={BOOK} />
      </group>
    </group>
  );
}

/* ---------- Scrivania con calcolatrice a rotolo 1.8 x 0.8 ---------- */
const TOP = 0.765;
const DESK: Cell[] = [
  [0, 0.745, 0, 1.8, 0.04, 0.8, "#a87a4a"], [0, 0.715, 0.385, 1.76, 0.05, 0.02, WOOD_D],
  [-0.62, 0.36, 0, 0.46, 0.7, 0.72, WOOD], [0.84, 0.36, 0, 0.05, 0.72, 0.72, WOOD], [0.2, 0.42, -0.34, 1.24, 0.5, 0.02, WOOD_D],
  ...[0.16, 0.38, 0.59].flatMap((y): Cell[] => [[-0.62, y, 0.366, 0.42, 0.185, 0.016, "#9b7043"], [-0.62, y + 0.02, 0.382, 0.12, 0.016, 0.018, BRASS]]),
  // sottomano verde, fogli a quadretti e penna
  [0.42, TOP + 0.003, 0.14, 0.62, 0.006, 0.42, "#2f5d50"],
  [0.36, TOP + 0.01, 0.14, 0.24, 0.006, 0.32, PAPER], [0.62, TOP + 0.01, 0.13, 0.22, 0.006, 0.3, "#fbf8ee"],
  ...Array.from({ length: 7 }, (_, i): Cell => [0.34, TOP + 0.0145, 0.02 + i * 0.036, 0.17, 0.002, 0.006, "#8b9aa6"]),
  ...Array.from({ length: 6 }, (_, i): Cell => [0.62, TOP + 0.0145, 0.03 + i * 0.038, 0.16, 0.002, 0.006, i === 5 ? "#b3392c" : "#9a9a92"]),
  [0.49, TOP + 0.017, 0.2, 0.012, 0.01, 0.15, "#1f2f5a"],
  // vaschetta delle fatture
  [-0.68, TOP + 0.006, -0.18, 0.34, 0.012, 0.26, DARK], [-0.68, TOP + 0.09, -0.18, 0.34, 0.01, 0.26, DARK],
  ...[[-0.845, -0.305], [-0.515, -0.305], [-0.845, -0.055], [-0.515, -0.055]].map(([x, z]): Cell => [x, TOP + 0.05, z, 0.012, 0.1, 0.012, DARK]),
  [-0.68, TOP + 0.027, -0.18, 0.28, 0.03, 0.21, PAPER], [-0.68, TOP + 0.108, -0.18, 0.28, 0.026, 0.21, "#e7d3a0"], [-0.67, TOP + 0.126, -0.175, 0.28, 0.01, 0.21, PAPER],
];
const KEY_COLORS = ["#f2eee0", "#f2eee0", "#f2eee0", "#5f6b66"];
const CALC: Cell[] = [
  [0, 0.028, 0, 0.27, 0.055, 0.3, "#d9d2be"], [0, 0.075, -0.1, 0.27, 0.06, 0.1, "#cbc3ad"], [0, 0.08, -0.049, 0.2, 0.034, 0.006, "#1c2a20"],
  ...Array.from({ length: 20 }, (_, i): Cell => {
    const c = i % 5, r = Math.floor(i / 5);
    return [-0.1 + c * 0.05, 0.062, -0.015 + r * 0.041, 0.038, 0.016, 0.029, c === 4 ? (r === 3 ? "#b3392c" : "#2f5d50") : KEY_COLORS[c]];
  }),
  [-0.09, 0.13, -0.13, 0.012, 0.07, 0.04, DARK], [0.09, 0.13, -0.13, 0.012, 0.07, 0.04, DARK], // supporti del rotolo
];

export function CalculatorDesk({ anim }: Anim) {
  const tape = useRef<Group>(null);
  const digits = useRef<Group>(null);
  const key = useRef<Mesh>(null);
  useFrame(() => {
    const a = anim.current;
    const k = phase(a, 0.45, 1.0);
    if (tape.current) tape.current.scale.y = 0.45 + 0.55 * k;
    if (digits.current) digits.current.visible = k > 0.1;
    if (key.current) key.current.position.y = 0.07 - phase(a, 0.36, 0.42) * (1 - phase(a, 0.46, 0.54)) * 0.012;
  });
  return (
    <group>
      <Boxes cells={DESK} />
      <group position={[-0.16, TOP, 0.12]} rotation={[0, 0.12, 0]}>
        <Boxes cells={CALC} rough={0.7} />
        <mesh ref={key} position={[0.1, 0.07, 0.108]}>
          <boxGeometry args={[0.038, 0.016, 0.029]} />
          <meshStandardMaterial color="#b3392c" roughness={0.7} />
        </mesh>
        <group ref={digits} position={[0, 0.08, -0.045]} visible={false}>
          {[0, 1, 2, 3].map((i) => <B key={i} p={[0.08 - i * 0.024, 0, 0]} s={[0.014, 0.022, 0.002]} c="#8ff0a8" e="#8ff0a8" ei={0.9} />)}
        </group>
        <mesh position={[0, 0.155, -0.13]} rotation={[0, 0, H]}>
          <cylinderGeometry args={[0.035, 0.035, 0.16, 14]} />
          <meshStandardMaterial color={PAPER} roughness={0.95} />
        </mesh>
        {/* la striscia stampata sale dal rotolo e si allunga quando si preme il totale */}
        <group ref={tape} position={[0, 0.105, -0.088]} rotation={[-0.25, 0, 0]}>
          <B p={[0, 0.12, 0]} s={[0.13, 0.24, 0.003]} c="#fdfbf2" />
          {[0.05, 0.08, 0.11, 0.14, 0.17, 0.2].map((y, i) => <B key={y} p={[0.02, y, 0.003]} s={[0.06 + (i % 3) * 0.014, 0.008, 0.001]} c={i === 0 ? "#b3392c" : "#5a5a55"} />)}
        </group>
      </group>
      {/* lampada da banchiere */}
      <mesh position={[0.7, TOP + 0.012, -0.2]}>
        <cylinderGeometry args={[0.09, 0.1, 0.024, 16]} />
        <meshStandardMaterial color={BRASS} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0.7, TOP + 0.17, -0.2]}>
        <cylinderGeometry args={[0.011, 0.011, 0.32, 8]} />
        <meshStandardMaterial color={BRASS} roughness={0.4} metalness={0.4} />
      </mesh>
      <group position={[0.7, TOP + 0.33, -0.15]} rotation={[0, 0, H]}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.32, 14, 1, false, -H, Math.PI]} />
          <meshStandardMaterial color="#1f6b4c" roughness={0.35} side={2} emissive="#0d3a28" emissiveIntensity={0.6} />
        </mesh>
      </group>
      <B p={[0.7, TOP + 0.322, -0.15]} s={[0.27, 0.02, 0.05]} c="#fff3c8" e="#ffe39a" ei={1.1} />
      {/* portapenne */}
      <mesh position={[0.24, TOP + 0.05, -0.24]}>
        <cylinderGeometry args={[0.04, 0.036, 0.1, 12]} />
        <meshStandardMaterial color="#27466b" roughness={0.6} />
      </mesh>
      {[[-0.012, 0.16, "#b3392c"], [0.014, 0.14, "#e0b84a"], [0, 0.17, DARK]].map(([x, h, c], i) => (
        <B key={i} p={[0.24 + (x as number), TOP + 0.1, -0.24 + i * 0.01]} s={[0.009, h as number, 0.009]} c={c as string} r={[0.08 * (i - 1), 0, -(x as number) * 9]} />
      ))}
    </group>
  );
}

/* ---------- Cassaforte 0.8 x 0.7 x 1.1 ---------- */
const BODY = "#66746d", PLATE = "#7c8b83";
const SAFE: Cell[] = [
  [0, 1.06, 0, 0.8, 0.08, 0.62, BODY], [0, 0.1, 0, 0.8, 0.1, 0.62, BODY], [-0.36, 0.58, 0, 0.08, 0.9, 0.62, BODY], [0.36, 0.58, 0, 0.08, 0.9, 0.62, BODY], [0, 0.58, -0.29, 0.72, 0.9, 0.04, "#1f2623"],
  ...[-1, 1].flatMap((x) => [-1, 1].map((z): Cell => [x * 0.32, 0.025, z * 0.24, 0.1, 0.05, 0.1, "#1b1f1d"])),
  // interno: ripiano, buste, registro, cassetta del contante
  [0, 0.62, -0.02, 0.64, 0.02, 0.5, PLATE], [-0.14, 0.66, 0.0, 0.26, 0.05, 0.3, "#e7d3a0"], [-0.13, 0.7, 0.01, 0.25, 0.03, 0.29, PAPER], [0.18, 0.73, 0, 0.08, 0.2, 0.28, LEDGERS[0]], [0.265, 0.73, 0, 0.07, 0.2, 0.28, LEDGERS[2]],
  [0, 0.24, 0.02, 0.44, 0.18, 0.3, "#8a2f2a"], [0, 0.34, 0.02, 0.45, 0.02, 0.31, "#74241f"], [0, 0.345, 0.02, 0.14, 0.03, 0.02, "#c4c9c6"],
];
const SAFE_DOOR: Cell[] = [
  [0.32, 0, 0, 0.64, 0.86, 0.06, PLATE], [0.32, 0, 0.032, 0.54, 0.76, 0.008, "#8b9a92"], [0.32, 0.27, 0.04, 0.2, 0.06, 0.006, BRASS],
  ...[0.27, -0.27].map((y): Cell => [-0.012, y, 0.01, 0.04, 0.14, 0.06, "#8b948f"]),
  ...[0.26, 0, -0.26].map((y): Cell => [0.645, y, -0.012, 0.03, 0.05, 0.025, "#c4c9c6"]), // catenacci
  [0.32, 0, -0.034, 0.5, 0.7, 0.01, "#2b3330"],
];

export function Safe({ anim }: Anim) {
  const door = useRef<Group>(null);
  const dial = useRef<Group>(null);
  const wheel = useRef<Group>(null);
  useFrame(() => {
    const a = anim.current;
    if (dial.current) dial.current.rotation.z = -phase(a, 0.2, 0.5) * 3.6;
    if (wheel.current) wheel.current.rotation.z = -phase(a, 0.5, 0.7) * 1.6;
    if (door.current) door.current.rotation.y = -phase(a, 0.68, 1.15) * 1.75;
  });
  return (
    <group>
      <Boxes cells={SAFE} rough={0.55} metal={0.2} />
      <group ref={door} position={[-0.32, 0.58, 0.3]}>
        <Boxes cells={SAFE_DOOR} rough={0.5} metal={0.2} />
        <group ref={dial} position={[0.32, 0.12, 0.045]}>
          <mesh rotation={[H, 0, 0]}>
            <cylinderGeometry args={[0.075, 0.08, 0.02, 24]} />
            <meshStandardMaterial color="#d2d6d3" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh rotation={[H, 0, 0]} position={[0, 0, 0.018]}>
            <cylinderGeometry args={[0.04, 0.045, 0.03, 16]} />
            <meshStandardMaterial color="#1f2422" roughness={0.5} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => (
            <B key={i} p={[Math.sin((i * Math.PI) / 6) * 0.063, Math.cos((i * Math.PI) / 6) * 0.063, 0.011]} s={[0.005, i % 3 ? 0.01 : 0.018, 0.002]} c={i ? "#1f2422" : "#b3392c"} r={[0, 0, (-i * Math.PI) / 6]} />
          ))}
        </group>
        <group ref={wheel} position={[0.32, -0.15, 0.06]}>
          {[0, 1, 2].map((i) => <B key={i} p={[0, 0, 0.012]} s={[0.022, 0.24, 0.02]} c="#c9ced0" r={[0, 0, (i * Math.PI) / 3]} />)}
          <mesh rotation={[H, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.04, 0.05, 14]} />
            <meshStandardMaterial color="#aab0ad" roughness={0.35} metalness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
