import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

export const C = {
  beige: "#cdbf9c",
  ivory: "#e6dfc8",
  white: "#f1eee6",
  grey: "#8e949a",
  greyLight: "#a9aeb2",
  greyDark: "#50555b",
  dark: "#26292d",
  alu: "#b9bdc1",
  wood: "#8a6a46",
  screen: "#7fe0a0",
  amber: "#ffb84a",
  green: "#5be08a",
  leaf: "#4f8a52",
  pot: "#b3643a",
};

type V3 = [number, number, number];
type Box = { p: V3; s: V3; c: string; e?: string; ei?: number; r?: V3 };

export function B({ p, s, c, e, ei = 1, r }: Box) {
  return (
    <mesh position={p} rotation={r}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.85} metalness={0} emissive={e ?? "#000000"} emissiveIntensity={e ? ei : 0} />
    </mesh>
  );
}

/** Scrivania beige con monitor CRT e tastiera. Fronte verso +z. */
export function Terminal() {
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[1.6, 0.06, 0.8]} c={C.beige} />
      <B p={[-0.72, 0.36, 0]} s={[0.06, 0.72, 0.76]} c={C.beige} />
      <B p={[0.55, 0.36, 0]} s={[0.4, 0.72, 0.76]} c={C.beige} />
      <B p={[0.55, 0.5, 0.39]} s={[0.34, 0.2, 0.02]} c={C.ivory} />
      <B p={[0.55, 0.5, 0.41]} s={[0.12, 0.03, 0.02]} c={C.greyDark} />
      <B p={[0.55, 0.2, 0.39]} s={[0.34, 0.2, 0.02]} c={C.ivory} />
      <B p={[0.55, 0.2, 0.41]} s={[0.12, 0.03, 0.02]} c={C.greyDark} />
      {/* CRT */}
      <B p={[-0.2, 0.82, -0.05]} s={[0.4, 0.08, 0.4]} c={C.ivory} />
      <B p={[-0.2, 1.17, 0]} s={[0.78, 0.62, 0.5]} c={C.ivory} />
      <B p={[-0.2, 1.12, -0.38]} s={[0.5, 0.42, 0.3]} c={C.ivory} />
      <B p={[-0.2, 1.19, 0.26]} s={[0.62, 0.46, 0.02]} c="#2b3a2f" e={C.screen} ei={0.8} />
      <B p={[-0.2, 1.19, 0.275]} s={[0.5, 0.34, 0.01]} c={C.screen} e={C.screen} ei={1} />
      <B p={[0.1, 0.9, 0.26]} s={[0.04, 0.04, 0.02]} c={C.green} e={C.green} />
      {/* tastiera */}
      <B p={[-0.2, 0.8, 0.28]} s={[0.6, 0.03, 0.18]} c={C.greyLight} />
    </group>
  );
}

/** Scrivania con lampada e fogli. */
export function Desk() {
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[2, 0.07, 0.9]} c={C.wood} />
      <B p={[-0.9, 0.36, 0]} s={[0.07, 0.72, 0.8]} c={C.greyDark} />
      <B p={[0.65, 0.36, 0]} s={[0.55, 0.72, 0.8]} c={C.greyLight} />
      {[0.2, 0.42, 0.62].map((y) => (
        <group key={y}>
          <B p={[0.65, y, 0.41]} s={[0.5, 0.17, 0.02]} c={C.grey} />
          <B p={[0.65, y, 0.43]} s={[0.14, 0.03, 0.02]} c={C.dark} />
        </group>
      ))}
      {/* fogli */}
      <B p={[-0.2, 0.8, 0.1]} s={[0.4, 0.015, 0.3]} c={C.white} r={[0, 0.2, 0]} />
      <B p={[0, 0.815, 0.05]} s={[0.4, 0.015, 0.3]} c="#f6f1d8" r={[0, -0.15, 0]} />
      {/* lampada */}
      <B p={[-0.7, 0.81, -0.2]} s={[0.22, 0.04, 0.22]} c={C.dark} />
      <B p={[-0.7, 1.05, -0.2]} s={[0.04, 0.5, 0.04]} c={C.dark} />
      <B p={[-0.6, 1.3, -0.15]} s={[0.3, 0.1, 0.22]} c="#3a6b4a" r={[0, 0, -0.2]} />
      <B p={[-0.6, 1.24, -0.15]} s={[0.22, 0.02, 0.16]} c="#fff0b0" e="#ffe08a" ei={1} />
    </group>
  );
}

/** Lavagna bianca con cornice in alluminio, su cavalletto. */
export function Whiteboard() {
  return (
    <group>
      <B p={[0, 1.65, 0]} s={[2.6, 1.5, 0.06]} c={C.alu} />
      <B p={[0, 1.65, 0.035]} s={[2.44, 1.34, 0.02]} c="#f4f4ee" />
      <B p={[0, 0.92, 0.1]} s={[2.2, 0.05, 0.14]} c={C.alu} />
      <B p={[-1.1, 0.48, -0.05]} s={[0.07, 0.96, 0.07]} c={C.greyDark} />
      <B p={[1.1, 0.48, -0.05]} s={[0.07, 0.96, 0.07]} c={C.greyDark} />
      <B p={[-1.1, 0.04, 0.05]} s={[0.12, 0.08, 0.6]} c={C.greyDark} />
      <B p={[1.1, 0.04, 0.05]} s={[0.12, 0.08, 0.6]} c={C.greyDark} />
      {/* appunti: solo tratti colorati */}
      <B p={[-0.5, 2.0, 0.05]} s={[1.0, 0.03, 0.005]} c="#2d5fa8" />
      <B p={[-0.3, 1.8, 0.05]} s={[1.4, 0.03, 0.005]} c="#2d5fa8" />
      <B p={[0.5, 1.45, 0.05]} s={[0.8, 0.03, 0.005]} c="#b83a3a" />
      <B p={[0.9, 0.97, 0.18]} s={[0.12, 0.03, 0.03]} c="#b83a3a" />
    </group>
  );
}

/** Schedario/armadio metallico grigio con cassetti e lucine. */
export function ServerRack({ active }: { active: boolean }) {
  const rows = [0.35, 0.75, 1.15, 1.55];
  return (
    <group>
      <B p={[0, 1, 0]} s={[1, 2, 0.8]} c={C.grey} />
      {rows.map((y, i) => (
        <group key={y}>
          <B p={[0, y + 0.1, 0.41]} s={[0.88, 0.34, 0.03]} c={C.greyLight} />
          <B p={[0, y + 0.18, 0.44]} s={[0.3, 0.04, 0.03]} c={C.dark} />
          <B
            p={[0.34, y + 0.02, 0.44]}
            s={[0.06, 0.06, 0.02]}
            c={active ? (i % 2 ? C.green : C.amber) : "#3a3f45"}
            e={active ? (i % 2 ? C.green : C.amber) : undefined}
            ei={1.2}
          />
        </group>
      ))}
      <B p={[0, 2.02, 0]} s={[1.04, 0.05, 0.84]} c={C.greyDark} />
    </group>
  );
}

/** CRT grande su carrello. */
export function LogMonitor() {
  return (
    <group>
      <B p={[0, 0.9, 0]} s={[1.3, 0.06, 0.9]} c={C.greyDark} />
      <B p={[0, 0.4, 0]} s={[1.3, 0.04, 0.9]} c={C.greyDark} />
      {[-0.6, 0.6].flatMap((x) => [-0.4, 0.4].map((z) => <B key={`${x}${z}`} p={[x, 0.45, z]} s={[0.05, 0.9, 0.05]} c={C.alu} />))}
      {[-0.6, 0.6].flatMap((x) => [-0.4, 0.4].map((z) => <B key={`w${x}${z}`} p={[x, 0.05, z]} s={[0.1, 0.1, 0.1]} c={C.dark} />))}
      <B p={[0, 1.55, 0]} s={[1.9, 1.3, 0.8]} c={C.ivory} />
      <B p={[0, 1.5, -0.6]} s={[1.3, 0.9, 0.5]} c={C.ivory} />
      <B p={[0, 1.57, 0.41]} s={[1.65, 1.05, 0.02]} c="#26372d" e={C.screen} ei={0.5} />
      <B p={[0, 1.57, 0.43]} s={[1.5, 0.9, 0.01]} c="#2e6b4a" e={C.screen} ei={0.55} />
      {[0.3, 0.1, -0.1, -0.3].map((y, i) => (
        <B key={y} p={[-0.3 + i * 0.04, 1.57 + y, 0.44]} s={[0.9 - i * 0.12, 0.05, 0.01]} c="#d8ffe4" e="#d8ffe4" ei={0.9} />
      ))}
      <B p={[0.8, 1.04, 0.41]} s={[0.05, 0.05, 0.02]} c={C.green} e={C.green} />
    </group>
  );
}

/** Schedario grigio a 4 cassetti. */
export function Cabinet() {
  return (
    <group>
      <B p={[0, 0.7, 0]} s={[0.9, 1.4, 0.6]} c={C.grey} />
      {[0.2, 0.55, 0.9, 1.25].map((y) => (
        <group key={y}>
          <B p={[0, y - 0.03, 0.31]} s={[0.8, 0.3, 0.02]} c={C.greyLight} />
          <B p={[0, y + 0.05, 0.33]} s={[0.25, 0.04, 0.03]} c={C.dark} />
          <B p={[0, y - 0.1, 0.33]} s={[0.2, 0.07, 0.01]} c={C.white} />
        </group>
      ))}
    </group>
  );
}

export function Plant() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.3, 0.22, 0.5, 6]} />
        <meshStandardMaterial color={C.pot} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.03, 6]} />
        <meshStandardMaterial color="#4a3526" roughness={1} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <icosahedronGeometry args={[0.45, 1]} />
        <meshStandardMaterial color={C.leaf} roughness={0.9} />
      </mesh>
      <mesh position={[0.2, 1.3, 0.05]}>
        <icosahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color="#62a066" roughness={0.9} />
      </mesh>
    </group>
  );
}

const DOOR_ANGLE = (100 * Math.PI) / 180;
const DOOR_TIME = 0.8;
const RED = "#ff4a3a";

/** Porta bianca 0.9x2.1 con stipite, maniglia e targhetta. Resta chiusa in "locked" (led rosso) e "unlocked" (led verde);
 *  in "open" ruota sui cardini (a sinistra) verso l'esterno della stanza e scopre il portale. */
export function Door({ state }: { state: "locked" | "unlocked" | "open" }) {
  const ref = useRef<Group>(null);
  const t = useRef(0);
  const open = state === "open";
  const ok = state !== "locked";
  const led = ok ? C.green : RED;
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (open) {
      const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      t.current = reduce ? 1 : Math.min(1, t.current + Math.min(dt, 0.1) / DOOR_TIME);
    } else t.current = 0;
    const k = 1 - (1 - t.current) ** 3;
    g.rotation.y = DOOR_ANGLE * k;
  });
  return (
    <group>
      {/* stipite */}
      <B p={[-0.5, 1.07, 0]} s={[0.1, 2.14, 0.2]} c="#e8e2d2" />
      <B p={[0.5, 1.07, 0]} s={[0.1, 2.14, 0.2]} c="#e8e2d2" />
      <B p={[0, 2.17, 0]} s={[1.1, 0.1, 0.2]} c="#e8e2d2" />
      <B p={[0.62, 2.0, 0.08]} s={[0.06, 0.06, 0.02]} c={led} e={led} ei={0.9} />
      {/* anta: cardine sul lato sinistro (x = -0.45) */}
      <group ref={ref} position={[-0.45, 0, 0]}>
        <group position={[0.45, 0, 0]}>
          <B p={[0, 1.05, 0]} s={[0.9, 2.1, 0.06]} c={C.white} />
          <B p={[0, 1.5, 0.035]} s={[0.66, 0.7, 0.01]} c="#e4e0d4" />
          <B p={[0, 0.6, 0.035]} s={[0.66, 0.7, 0.01]} c="#e4e0d4" />
          <B p={[0, 1.85, 0.04]} s={[0.2, 0.1, 0.01]} c={led} e={led} ei={0.8} />
          <B p={[0.34, 1.0, 0.06]} s={[0.05, 0.05, 0.06]} c={C.alu} />
          <B p={[0.3, 1.0, 0.1]} s={[0.14, 0.03, 0.03]} c={C.alu} />
          {state === "unlocked" && <pointLight position={[0.3, 1.0, 0.25]} color="#5be08a" intensity={0.5} distance={1.2} />}
        </group>
      </group>
    </group>
  );
}

export function Generic(): ReactNode {
  return <B p={[0, 0.5, 0]} s={[1, 1, 1]} c={C.grey} />;
}

/** Ombra finta: piano scuro semitrasparente sul pavimento (niente ombre dinamiche). */
export function FakeShadow({ w, d }: { w: number; d: number }) {
  return (
    <mesh position={[0, 0.047, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[w + 0.14, d + 0.14]} />
      <meshBasicMaterial color="#000000" transparent opacity={0.2} depthWrite={false} />
    </mesh>
  );
}
