import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group, Mesh } from "three";
import type { RoomProp } from "../../types/api";
import { Cabinet, Desk, Door, Generic, LogMonitor, Plant, ServerRack, Terminal, Whiteboard } from "./props";

function Body({ prop, doorOpen }: { prop: RoomProp; doorOpen: boolean }) {
  switch (prop.type) {
    case "terminal": return <Terminal />;
    case "door": return <Door open={doorOpen} />;
    case "whiteboard": return <Whiteboard />;
    case "server-rack": return <ServerRack active={!!prop.puzzleId} />;
    case "log-monitor": return <LogMonitor />;
    case "desk": return <Desk />;
    case "cabinet": return <Cabinet />;
    case "plant": return <Plant />;
    default: return <Generic />;
  }
}

function Indicator({ y }: { y: number }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    m.position.y = y + Math.sin(t * 2) * 0.1;
    m.rotation.y = t * 1.5;
  });
  return (
    <mesh ref={ref} position={[0, y, 0]} scale={[0.5, 0.7, 0.5]}>
      <octahedronGeometry args={[0.3, 0]} />
      <meshStandardMaterial color="#ff8a2a" emissive="#ff8a2a" emissiveIntensity={1.2} flatShading />
    </mesh>
  );
}

const INDICATOR_Y: Record<string, number> = { "log-monitor": 2.9, "server-rack": 2.8, whiteboard: 2.7, terminal: 2.0 };

export function PropView({
  prop,
  doorOpen,
  pending,
  onClick,
}: {
  prop: RoomProp;
  doorOpen: boolean;
  /** enigma collegato non ancora risolto */
  pending: boolean;
  onClick: (id: string) => void;
}) {
  const [hover, setHover] = useState(false);
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const s = g.scale.x + ((hover ? 1.04 : 1) - g.scale.x) * Math.min(1, dt * 12);
    g.scale.setScalar(s);
  });
  const setCursor = (v: boolean) => {
    setHover(v);
    document.body.style.cursor = v ? "pointer" : "";
  };
  return (
    <group position={prop.position} rotation={[0, prop.rotationY ?? 0, 0]}>
      <group
        ref={ref}
        onClick={(e) => {
          e.stopPropagation();
          onClick(prop.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCursor(true);
        }}
        onPointerOut={() => setCursor(false)}
      >
        <Body prop={prop} doorOpen={doorOpen} />
      </group>
      {prop.puzzleId && pending && <Indicator y={INDICATOR_Y[prop.type] ?? 2.4} />}
      {hover && prop.label && (
        <Html position={[0, 3.1, 0]} center style={{ pointerEvents: "none" }}>
          <div
            style={{
              background: "rgba(20,28,44,0.92)",
              color: "#fff",
              padding: "3px 8px",
              borderRadius: 6,
              fontSize: 13,
              whiteSpace: "nowrap",
              border: "1px solid #ff9a3c",
            }}
          >
            {prop.label}
          </div>
        </Html>
      )}
    </group>
  );
}
