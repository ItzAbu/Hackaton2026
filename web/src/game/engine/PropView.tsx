import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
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

/** Piccolo "!" giallo a blocchi che ondeggia sopra l'oggetto. */
function Indicator({ y }: { y: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.position.y = y + Math.sin(t * 2) * 0.08;
    g.rotation.y = t * 1.5;
  });
  return (
    <group ref={ref} position={[0, y, 0]}>
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[0.12, 0.3, 0.12]} />
        <meshStandardMaterial color="#ffd93a" emissive="#ffd93a" emissiveIntensity={1.1} flatShading />
      </mesh>
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[0.12, 0.12, 0.12]} />
        <meshStandardMaterial color="#ffd93a" emissive="#ffd93a" emissiveIntensity={1.1} flatShading />
      </mesh>
    </group>
  );
}

const INDICATOR_Y: Record<string, number> = { "log-monitor": 2.6, "server-rack": 2.45, whiteboard: 2.5, terminal: 1.85 };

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
  useEffect(() => () => document.body.classList.remove("hover-interactive"), []);
  const setCursor = (v: boolean) => {
    setHover(v);
    document.body.classList.toggle("hover-interactive", v);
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
      {prop.puzzleId && pending && <Indicator y={INDICATOR_Y[prop.type] ?? 2.2} />}
      {hover && prop.label && (
        <Html position={[0, 2.7, 0]} center style={{ pointerEvents: "none" }}>
          <div
            style={{
              background: "#1a1410",
              color: "#fff6d8",
              padding: "2px 8px",
              borderRadius: 0,
              fontFamily: "ui-monospace, Consolas, 'Courier New', monospace",
              fontSize: 13,
              whiteSpace: "nowrap",
              border: "2px solid #ffd93a",
            }}
          >
            {prop.label}
          </div>
        </Html>
      )}
    </group>
  );
}
