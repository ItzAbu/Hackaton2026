import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

export const C = {
  wood: "#7a5a3c",
  metal: "#4a5d78",
  dark: "#26303f",
  light: "#c9d6e6",
  screen: "#ff9a3c",
  green: "#5be08a",
  leaf: "#4f9a62",
  door: "#6f86a8",
};

type Box = { p: [number, number, number]; s: [number, number, number]; c: string; e?: string; ei?: number };

function B({ p, s, c, e, ei = 1 }: Box) {
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} flatShading emissive={e ?? "#000000"} emissiveIntensity={e ? ei : 0} />
    </mesh>
  );
}

export function Terminal() {
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[1.6, 0.1, 0.8]} c={C.wood} />
      <B p={[-0.7, 0.37, 0]} s={[0.1, 0.75, 0.7]} c={C.metal} />
      <B p={[0.7, 0.37, 0]} s={[0.1, 0.75, 0.7]} c={C.metal} />
      <B p={[0, 0.9, -0.1]} s={[0.12, 0.2, 0.1]} c={C.dark} />
      <B p={[0, 1.3, -0.1]} s={[0.9, 0.6, 0.08]} c={C.dark} />
      <B p={[0, 1.3, -0.05]} s={[0.78, 0.48, 0.02]} c={C.screen} e={C.screen} ei={0.9} />
      <B p={[0, 0.82, 0.22]} s={[0.6, 0.03, 0.22]} c={C.light} />
    </group>
  );
}

export function Desk() {
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[2, 0.1, 0.9]} c={C.wood} />
      {[-0.9, 0.9].map((x) => (
        <B key={x} p={[x, 0.37, 0]} s={[0.1, 0.75, 0.8]} c={C.metal} />
      ))}
      <B p={[0.5, 0.88, 0]} s={[0.4, 0.15, 0.3]} c={C.light} />
    </group>
  );
}

export function Whiteboard() {
  return (
    <group>
      <B p={[0, 1.6, 0]} s={[2.6, 1.5, 0.08]} c={C.metal} />
      <B p={[0, 1.6, 0.05]} s={[2.45, 1.35, 0.02]} c="#f1f5fa" />
      <B p={[0, 0.8, 0]} s={[0.08, 1.6, 0.08]} c={C.dark} />
      <B p={[0, 0.88, 0.08]} s={[2, 0.05, 0.1]} c={C.dark} />
    </group>
  );
}

export function ServerRack({ active }: { active: boolean }) {
  const leds = [0.4, 0.8, 1.2, 1.6];
  return (
    <group>
      <B p={[0, 1.1, 0]} s={[1, 2.2, 0.9]} c={C.dark} />
      {leds.map((y, i) => (
        <group key={y}>
          <B p={[0, y + 0.1, 0.46]} s={[0.85, 0.28, 0.03]} c={C.metal} />
          <B
            p={[0.3, y + 0.1, 0.49]}
            s={[0.06, 0.06, 0.02]}
            c={active ? (i % 2 ? C.green : C.screen) : "#333a44"}
            e={active ? (i % 2 ? C.green : C.screen) : undefined}
            ei={1.2}
          />
        </group>
      ))}
    </group>
  );
}

export function LogMonitor() {
  return (
    <group>
      <B p={[0, 0.05, 0]} s={[0.9, 0.1, 0.6]} c={C.dark} />
      <B p={[0, 0.6, 0]} s={[0.15, 1.1, 0.15]} c={C.metal} />
      <B p={[0, 1.7, 0]} s={[2.2, 1.3, 0.12]} c={C.dark} />
      <B p={[0, 1.7, 0.07]} s={[2.0, 1.1, 0.02]} c="#1d4f7a" e="#3b8fd6" ei={0.7} />
      {[0.35, 0.1, -0.15, -0.4].map((y, i) => (
        <B key={y} p={[-0.4 + i * 0.05, 1.7 + y, 0.09]} s={[1.0 - i * 0.12, 0.05, 0.01]} c={C.screen} e={C.screen} />
      ))}
    </group>
  );
}

export function Cabinet() {
  return (
    <group>
      <B p={[0, 1, 0]} s={[1.2, 2, 0.6]} c={C.metal} />
      <B p={[-0.3, 1, 0.31]} s={[0.55, 1.8, 0.02]} c="#5a6f8c" />
      <B p={[0.3, 1, 0.31]} s={[0.55, 1.8, 0.02]} c="#5a6f8c" />
      <B p={[-0.05, 1, 0.34]} s={[0.04, 0.2, 0.03]} c={C.light} />
      <B p={[0.05, 1, 0.34]} s={[0.04, 0.2, 0.03]} c={C.light} />
    </group>
  );
}

export function Plant() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.3, 0.22, 0.5, 6]} />
        <meshStandardMaterial color="#c9733a" flatShading />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <icosahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={C.leaf} flatShading />
      </mesh>
      <mesh position={[0.2, 1.2, 0.05]}>
        <icosahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial color="#62b077" flatShading />
      </mesh>
    </group>
  );
}

export function Door({ open }: { open: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const target = open ? 1.7 : 0;
    g.position.x += (target - g.position.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 3));
  });
  return (
    <group>
      <B p={[-1.05, 1.3, 0]} s={[0.2, 2.6, 0.3]} c={C.dark} />
      <B p={[1.05, 1.3, 0]} s={[0.2, 2.6, 0.3]} c={C.dark} />
      <B p={[0, 2.65, 0]} s={[2.3, 0.2, 0.3]} c={C.dark} />
      <group ref={ref}>
        <B p={[0, 1.25, 0]} s={[1.9, 2.5, 0.12]} c={C.door} />
        <B p={[0.6, 1.2, 0.08]} s={[0.1, 0.25, 0.05]} c={C.screen} e={open ? C.green : C.screen} ei={0.6} />
      </group>
    </group>
  );
}

export function Generic(): ReactNode {
  return <B p={[0, 0.5, 0]} s={[1, 1, 1]} c={C.metal} />;
}
