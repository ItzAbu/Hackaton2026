import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { RoomProp } from "../../types/api";
import { PROP_SIZE } from "./layouts";
import { PortalView } from "./Portal";

type DoorState = "locked" | "unlocked" | "open";
import { Cabinet, Desk, Door, FakeShadow, Generic, LogMonitor, Plant, ServerRack, Terminal, Whiteboard } from "./props";

function Body({ prop, doorState }: { prop: RoomProp; doorState: DoorState }) {
  switch (prop.type) {
    case "terminal": return <Terminal />;
    case "door": return (
      <>
        <Door state={doorState} />
        {doorState === "open" && <PortalView />}
      </>
    );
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
  doorState,
  pending,
}: {
  prop: RoomProp;
  doorState: DoorState;
  /** enigma collegato non ancora risolto */
  pending: boolean;
}) {
  // userData.propId: il Player lo legge con il raggio dal centro dello schermo
  return (
    <group position={prop.position} rotation={[0, prop.rotationY ?? 0, 0]}>
      <group userData={{ propId: prop.id }}>
        {prop.type !== "door" && PROP_SIZE[prop.type] && <FakeShadow w={PROP_SIZE[prop.type][0] - 0.1} d={PROP_SIZE[prop.type][1] - 0.1} />}
        <Body prop={prop} doorState={doorState} />
        {prop.puzzleId && pending && <Indicator y={INDICATOR_Y[prop.type] ?? 2.2} />}
      </group>
    </group>
  );
}
