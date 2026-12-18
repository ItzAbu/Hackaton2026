import { DoubleSide } from "three";
import type { Item, Palette } from "../layouts";
import { itemSize } from "../layouts";
import { B } from "../props";
import { LampFace } from "./RoomLights";
import { Bar, Glow, noRay, Pool } from "./parts";
import { useHazardTexture } from "./siteTextures";
import type { SiteKind } from "./layouts";

const ZINC = "#aab0b4";
const WARM = "#fff1c8";

function Scaffold() {
  const px = [-0.75, 0.75];
  const pz = [-0.35, 0.35];
  return (
    <group>
      {px.flatMap((x) => pz.map((z) => <B key={`${x}${z}`} p={[x, 1.26, z]} s={[0.05, 2.28, 0.05]} c={ZINC} />))}
      {px.flatMap((x) => pz.map((z) => <B key={`w${x}${z}`} p={[x, 0.05, z]} s={[0.1, 0.1, 0.1]} c="#2a2d30" />))}
      {/* correnti e diagonali sui due lati lunghi */}
      {pz.map((z) => (
        <group key={z}>
          {[0.55, 1.0].map((y) => (
            <B key={y} p={[0, y, z]} s={[1.5, 0.04, 0.04]} c={ZINC} />
          ))}
          <Bar from={[-0.75, 0.15, z]} to={[0.75, 1.45, z]} w={0.03} c={ZINC} />
          <Bar from={[0.75, 0.15, z]} to={[-0.75, 1.45, z]} w={0.03} c={ZINC} />
          <B p={[0, 2.0, z]} s={[1.5, 0.04, 0.04]} c={ZINC} />
          <B p={[0, 2.36, z]} s={[1.5, 0.04, 0.04]} c={ZINC} />
        </group>
      ))}
      {px.map((x) => (
        <B key={`e${x}`} p={[x, 1.0, 0]} s={[0.04, 0.04, 0.7]} c={ZINC} />
      ))}
      {/* piano di calpestio con tavole e fermapiede */}
      <B p={[0, 1.5, 0]} s={[1.6, 0.04, 0.78]} c="#b88a54" />
      {[-0.4, 0, 0.4].map((x) => (
        <B key={x} p={[x, 1.521, 0]} s={[0.01, 0.005, 0.78]} c="#7a5a34" />
      ))}
      <B p={[0, 1.57, 0.37]} s={[1.6, 0.12, 0.03]} c="#b88a54" />
      <B p={[0, 1.57, -0.37]} s={[1.6, 0.12, 0.03]} c="#b88a54" />
      {/* piolo di scala su un lato */}
      {[0.35, 0.7, 1.05, 1.4].map((y) => (
        <B key={y} p={[0.78, y, 0]} s={[0.03, 0.03, 0.34]} c={ZINC} />
      ))}
    </group>
  );
}

function Bucket({ c }: { c?: string }) {
  return (
    <group>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.18, 0.15, 0.36, 8]} />
        <meshStandardMaterial color={c ?? "#d8d4c8"} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.365, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.025, 8]} />
        <meshStandardMaterial color="#efe9da" roughness={1} />
      </mesh>
      <B p={[0, 0.45, 0]} s={[0.34, 0.015, 0.015]} c="#44484c" />
      <B p={[-0.17, 0.4, 0]} s={[0.015, 0.1, 0.015]} c="#44484c" />
      <B p={[0.17, 0.4, 0]} s={[0.015, 0.1, 0.015]} c="#44484c" />
      <B p={[0.1, 0.36, 0.1]} s={[0.1, 0.02, 0.07]} c="#f6f2e8" r={[0, 0.5, 0]} />
    </group>
  );
}

function Sacks() {
  return (
    <group>
      {[-0.15, 0.15].map((z) => (
        <group key={z}>
          <B p={[0, 0.07, z]} s={[0.62, 0.14, 0.3]} c="#c8b896" />
          <B p={[0.17, 0.07, z]} s={[0.12, 0.146, 0.305]} c="#2f5aa0" />
        </group>
      ))}
      <B p={[0.02, 0.21, 0]} s={[0.62, 0.14, 0.32]} c="#cdbd9a" r={[0, 0.12, 0]} />
      <B p={[-0.12, 0.211, 0.01]} s={[0.12, 0.146, 0.325]} c="#2f5aa0" r={[0, 0.12, 0]} />
    </group>
  );
}

/** Fogli di cartongesso appoggiati al muro (dietro, verso -z). */
function Boards() {
  return (
    <group position={[0, 0, 0.08]} rotation={[0.08 * -1, 0, 0]}>
      {[0, 1, 2, 3].map((k) => (
        <B key={k} p={[(k % 2) * 0.02, 1.2, k * 0.0135]} s={[1.2, 2.4, 0.0125]} c={k === 3 ? "#cfc9b8" : "#c9c3b2"} />
      ))}
      <B p={[0, 0.03, 0.03]} s={[1.0, 0.06, 0.03]} c="#a98a5e" />
    </group>
  );
}

function Toolbox() {
  return (
    <group>
      <B p={[0, 0.08, 0]} s={[0.5, 0.16, 0.24]} c="#c0392b" />
      <B p={[0, 0.19, 0]} s={[0.5, 0.06, 0.24]} c="#a52f24" />
      <B p={[0, 0.25, 0]} s={[0.26, 0.04, 0.03]} c="#26292d" />
      {[-0.15, 0.15].map((x) => (
        <B key={x} p={[x, 0.15, 0.125]} s={[0.04, 0.06, 0.01]} c="#cfcfcf" />
      ))}
    </group>
  );
}

function Sawhorse() {
  return (
    <group>
      {[-0.35, 0.35].map((x) => (
        <group key={x}>
          <Bar from={[x, 0.78, 0]} to={[x, 0, 0.18]} w={0.05} t={0.04} c="#b08a5a" metal={0} />
          <Bar from={[x, 0.78, 0]} to={[x, 0, -0.18]} w={0.05} t={0.04} c="#b08a5a" metal={0} />
        </group>
      ))}
      <B p={[0, 0.78, 0]} s={[0.95, 0.06, 0.07]} c="#b08a5a" />
      <B p={[0.05, 0.82, 0]} s={[1.0, 0.025, 0.22]} c="#c2a070" />
    </group>
  );
}

/** Paletti con nastro bianco-rosso (lunghezza = w, lungo l'asse x dell'oggetto). */
function Tape({ w }: { w: number }) {
  const tex = useHazardTexture(Math.max(1, w / 0.28));
  return (
    <group>
      {[-w / 2, w / 2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
            <meshStandardMaterial color="#d8382a" roughness={0.8} />
          </mesh>
          <B p={[0, 0.02, 0]} s={[0.22, 0.04, 0.22]} c="#33373b" />
        </group>
      ))}
      {[0.95, 0.76].map((y, i) => (
        <mesh key={y} position={[0, y - i * 0.01, 0]} raycast={noRay}>
          <planeGeometry args={[w, 0.07]} />
          <meshBasicMaterial map={tex} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** Cartello di pericolo elettrico: solo pittogramma (triangolo giallo con fulmine), nessun testo. */
export function SignGlyph({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.02, 3]} />
        <meshStandardMaterial color="#1c1c1c" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0.006]}>
        <cylinderGeometry args={[0.215, 0.215, 0.022, 3]} />
        <meshStandardMaterial color="#f2c40f" roughness={0.6} />
      </mesh>
      <B p={[0.025, 0.03, 0.025]} s={[0.04, 0.15, 0.01]} c="#1c1c1c" r={[0, 0, 0.45]} />
      <B p={[0, -0.05, 0.025]} s={[0.12, 0.035, 0.01]} c="#1c1c1c" r={[0, 0, 0.1]} />
      <B p={[-0.025, -0.12, 0.025]} s={[0.04, 0.14, 0.01]} c="#1c1c1c" r={[0, 0, 0.45]} />
    </group>
  );
}

function Sign({ y }: { y: number }) {
  return (
    <group position={[0, y, 0.02]}>
      <SignGlyph />
    </group>
  );
}

/** Telo di plastica sul pavimento: velato e con qualche piega. */
function Tarp({ w, d }: { w: number; d: number }) {
  return (
    <group>
      <mesh position={[0, 0.012, 0]} raycast={noRay}>
        <boxGeometry args={[w, 0.008, d]} />
        <meshStandardMaterial color="#dfe8ec" roughness={0.5} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {[0.2, -0.25, 0.05].map((f, i) => (
        <mesh key={i} position={[w * f, 0.02, d * (0.3 - i * 0.28)]} rotation={[0, 0.5 + i, 0]} raycast={noRay}>
          <boxGeometry args={[w * 0.3, 0.012, 0.04]} />
          <meshStandardMaterial color="#eef3f5" roughness={0.5} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Cardboard({ w, d }: { w: number; d: number }) {
  return (
    <group>
      <B p={[0, 0.012, 0]} s={[w, 0.014, d]} c="#a98a5e" />
      <B p={[0, 0.0195, 0]} s={[w, 0.002, 0.05]} c="#d6c9a8" />
      <B p={[w * 0.18, 0.0195, 0]} s={[0.05, 0.002, d]} c="#d6c9a8" />
    </group>
  );
}

/** Mobile coperto da un telo: sagoma morbida chiara con falda larga alla base. */
function Covered({ w, d, h }: { w: number; d: number; h: number }) {
  return (
    <group>
      <B p={[0, h * 0.25, 0]} s={[w, h * 0.5, d]} c="#c4cfd4" />
      <B p={[0, h * 0.62, 0]} s={[w - 0.12, h * 0.76, d - 0.12]} c="#cfd9dd" />
      <B p={[0, h + 0.01, 0]} s={[w - 0.3, 0.04, d - 0.3]} c="#d8e1e4" />
      <B p={[w * 0.1, h * 0.8, d / 2 - 0.05]} s={[0.04, h * 0.4, 0.05]} c="#bcc8cd" r={[0, 0, 0.2]} />
      <B p={[-w * 0.25, h * 0.7, d / 2 - 0.05]} s={[0.04, h * 0.45, 0.05]} c="#bcc8cd" r={[0, 0, -0.15]} />
      <B p={[-w / 2 + 0.03, h * 0.45, 0]} s={[0.04, h * 0.5, d * 0.4]} c="#bcc8cd" r={[0.1, 0, 0]} />
    </group>
  );
}

/** Faro da cantiere su treppiede: solo emissivo (nessuna luce vera) più alone e pozza di luce. */
export function Floodlight({ c }: { c: string }) {
  return (
    <group>
      {[0, 2.1, 4.2].map((a) => (
        <Bar key={a} from={[0, 1.35, 0]} to={[Math.sin(a) * 0.28, 0.02, Math.cos(a) * 0.28]} w={0.03} c="#33373b" />
      ))}
      <B p={[0, 1.4, 0]} s={[0.06, 0.2, 0.06]} c="#33373b" />
      <group position={[0, 1.58, 0]} rotation={[0.25, 0, 0]}>
        <B p={[0, 0, 0]} s={[0.46, 0.36, 0.14]} c="#e0b020" />
        <LampFace p={[0, 0, 0.075]} s={[0.4, 0.3, 0.02]} c="#fff8e0" e={c} ei={1.6} />
        <B p={[0, 0.2, -0.03]} s={[0.3, 0.03, 0.06]} c="#26292d" />
      </group>
      <Glow p={[0, 1.6, 0.25]} size={2.8} color={c} opacity={0.5} />
      <Pool p={[0, 0.03, 0.9]} r={1.2} color={c} opacity={0.14} />
    </group>
  );
}

function Lamp({ y, height, c }: { y: number; height: number; c: string }) {
  return (
    <group position={[0, y, 0]}>
      <B p={[0, (height - y) / 2, 0]} s={[0.012, height - y, 0.012]} c="#111111" />
      <B p={[0, 0.03, 0]} s={[0.07, 0.06, 0.07]} c="#2a2d30" />
      <LampFace p={[0, -0.03, 0]} s={[0.1, 0.1, 0.1]} c="#fff6d8" e={c} ei={1.8} />
      <Glow p={[0, -0.03, 0]} size={1.9} color={c} opacity={0.42} />
    </group>
  );
}

/** Canalina metallica (lungh. w, larg. d). Se sta vicino al soffitto la reggono delle barre filettate. */
function Duct({ w, d, y, height }: { w: number; d: number; y: number; height: number }) {
  const hung = y > height - 1;
  const n = Math.max(2, Math.ceil(w / 2.5) + 1);
  return (
    <group position={[0, y, 0]}>
      <B p={[0, 0, 0]} s={[w, 0.1, d]} c="#8e959a" />
      <B p={[0, 0.056, 0]} s={[w, 0.012, d - 0.06]} c="#a9afb3" />
      {Array.from({ length: Math.floor(w / 0.5) }, (_, i) => (
        <B key={i} p={[-w / 2 + 0.3 + i * 0.5, 0.0, d / 2 + 0.002]} s={[0.012, 0.07, 0.004]} c="#5c6268" />
      ))}
      {hung &&
        Array.from({ length: n }, (_, i) => (
          <B key={i} p={[-w / 2 + 0.1 + (i * (w - 0.2)) / (n - 1), (height - y) / 2, 0]} s={[0.012, height - y, 0.012]} c="#7a7f84" />
        ))}
    </group>
  );
}

function VDuct({ height }: { height: number }) {
  return (
    <group>
      <B p={[0, height / 2, 0]} s={[0.1, height, 0.06]} c="#a9afb3" />
      {[0.4, 1.1, 1.8, 2.5].map((y) => (
        <B key={y} p={[0, y, 0]} s={[0.11, 0.03, 0.07]} c="#7a7f84" />
      ))}
    </group>
  );
}

const WIRES = ["#1c1c1c", "#2a5fb0", "#8a5a2a", "#6aa83a"];

function HangCables({ y, height }: { y: number; height: number }) {
  const len = height - y;
  return (
    <group position={[0, y, 0]}>
      <B p={[0, len, 0]} s={[0.14, 0.03, 0.14]} c="#7a7f84" />
      {WIRES.map((c, i) => (
        <B key={c} p={[(i - 1.5) * 0.02, len / 2, ((i % 2) - 0.5) * 0.03]} s={[0.014, len, 0.014]} c={c} r={[0, 0, (i - 1.5) * 0.015]} />
      ))}
      <B p={[0, 0.1, 0]} s={[0.07, 0.04, 0.05]} c="#e8e4d4" />
      {WIRES.map((c, i) => (
        <B key={`t${c}`} p={[(i - 1.5) * 0.03, -0.03 - i * 0.02, 0]} s={[0.014, 0.1 + i * 0.04, 0.014]} c={c} />
      ))}
    </group>
  );
}

function JBox({ y, height }: { y: number; height: number }) {
  const ceiling = y > height - 0.5;
  return ceiling ? (
    <group position={[0, y, 0]}>
      <B p={[0, 0, 0]} s={[0.24, 0.1, 0.24]} c="#8f959a" />
      <B p={[0, -0.056, 0]} s={[0.22, 0.012, 0.22]} c="#b0b5b8" />
      <B p={[0.14, 0.04, 0]} s={[0.1, 0.03, 0.03]} c="#54595e" />
    </group>
  ) : (
    <group position={[0, y, 0.04]}>
      <B p={[0, 0, 0]} s={[0.2, 0.2, 0.08]} c="#9aa0a4" />
      <B p={[0, 0, 0.044]} s={[0.17, 0.17, 0.01]} c="#b0b5b8" />
      <B p={[0, 0.15, 0]} s={[0.03, 0.12, 0.03]} c="#54595e" />
    </group>
  );
}

function PanelLight({ w, d, y }: { w: number; d: number; y: number }) {
  return (
    <group position={[0, y, 0]}>
      <B p={[0, 0, 0]} s={[w + 0.06, 0.04, d + 0.06]} c="#55595c" />
      <LampFace p={[0, -0.03, 0]} s={[w, 0.012, d]} c="#fff4d0" e={WARM} ei={1.4} />
      <Glow p={[0, -0.3, 0]} size={2.4} color={WARM} opacity={0.28} />
    </group>
  );
}

/** Decorazioni non interattive del cantiere (nessun testo: solo forme e pittogrammi). `height` = altezza del soffitto. */
export function SiteBody({ it, kind, height }: { it: Item; kind: SiteKind; pal: Palette; height: number }) {
  const [w, d, h] = itemSize(it);
  switch (kind) {
    case "scaffold": return <Scaffold />;
    case "bucket": return <Bucket c={it.c} />;
    case "sacks": return <Sacks />;
    case "boards": return <Boards />;
    case "toolbox": return <Toolbox />;
    case "sawhorse": return <Sawhorse />;
    case "tape": return <Tape w={w} />;
    case "sign": return <Sign y={it.y ?? 1.7} />;
    case "tarp": return <Tarp w={w} d={d} />;
    case "cardboard": return <Cardboard w={w} d={d} />;
    case "covered": return <Covered w={w} d={d} h={h} />;
    case "floodlight": return <Floodlight c={it.c ?? WARM} />;
    case "lamp": return <Lamp y={it.y ?? 2.3} height={height} c={it.c ?? WARM} />;
    case "duct": return <Duct w={w} d={d} y={it.y ?? 2.6} height={height} />;
    case "vduct": return <VDuct height={height} />;
    case "hangcables": return <HangCables y={it.y ?? 1.8} height={height} />;
    case "jbox": return <JBox y={it.y ?? 1.4} height={height} />;
    case "panellight": return <PanelLight w={w} d={d} y={it.y ?? height - 0.03} />;
  }
}
