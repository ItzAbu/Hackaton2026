import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { RoomProp } from "../../types/api";
import { newAnimVal, readAnim, type AnimVal } from "./anim";
import { PROP_SIZE } from "./layouts";
import { PortalView } from "./Portal";

type DoorState = "locked" | "unlocked" | "open";
import { BlueprintTable, CableReel, ElectricalPanel, JunctionBox, Ladder, WorkLight, Workbench } from "./cantiere/props";
import { CalculatorDesk, FilingCabinet, LedgerShelf, Safe } from "./ufficio/props";
import { InstallWall, type WallWork } from "./impianti/InstallWall";
import { Checkout, DisplayStand, PalletStack, ShippingDesk } from "./ufficio/commercioProps";
import { Cabinet, Desk, Door, FakeShadow, Generic, LogMonitor, Plant, ServerRack, Terminal, Whiteboard } from "./props";

function Body({ prop, doorState, anim, work, returns }: { prop: RoomProp; doorState: DoorState; anim: RefObject<AnimVal>; work?: WallWork; returns?: boolean }) {
  switch (prop.type) {
    case "terminal": return <Terminal anim={anim} />;
    case "door": return (
      <>
        <Door state={doorState} />
        {doorState === "open" && <PortalView />}
      </>
    );
    case "whiteboard": return <Whiteboard anim={anim} id={prop.id} />;
    case "server-rack": return <ServerRack active={!!prop.puzzleId} anim={anim} />;
    case "log-monitor": return <LogMonitor anim={anim} />;
    case "desk": return <Desk anim={anim} />;
    case "cabinet": return <Cabinet anim={anim} />;
    case "plant": return <Plant anim={anim} />;
    case "electrical-panel": return <ElectricalPanel anim={anim} />;
    case "junction-box": return <JunctionBox anim={anim} />;
    case "cable-reel": return <CableReel anim={anim} />;
    case "workbench": return <Workbench anim={anim} />;
    case "blueprint-table": return <BlueprintTable anim={anim} />;
    case "ladder": return <Ladder />;
    case "work-light": return <WorkLight />;
    case "filing-cabinet": return <FilingCabinet anim={anim} />;
    case "ledger-shelf": return <LedgerShelf anim={anim} returns={returns} />;
    case "calculator-desk": return <CalculatorDesk anim={anim} />;
    case "safe": return <Safe anim={anim} />;
    case "shipping-desk": return <ShippingDesk anim={anim} />;
    case "pallet": return <PalletStack anim={anim} />;
    case "checkout": return <Checkout anim={anim} />;
    case "display-stand": return <DisplayStand anim={anim} />;
    case "install-wall": return <InstallWall work={work} />;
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

const INDICATOR_Y: Record<string, number> = { "log-monitor": 2.6, "server-rack": 2.45, whiteboard: 2.5, terminal: 1.85,
  "electrical-panel": 2.55, "junction-box": 2.0, "cable-reel": 1.25, workbench: 2.2, "blueprint-table": 1.4, ladder: 1.95, "work-light": 2.1,
  "filing-cabinet": 1.95, "ledger-shelf": 2.45, "calculator-desk": 1.6, safe: 1.5,
  "shipping-desk": 2.0, pallet: 1.8, checkout: 2.0, "display-stand": 2.05, "install-wall": 2.62,
};

export function PropView({
  prop,
  doorState,
  pending,
  work,
  returns,
}: {
  prop: RoomProp;
  doorState: DoorState;
  /** enigma collegato non ancora risolto */
  pending: boolean;
  /** solo per la parete di montaggio */
  work?: WallWork;
  /** magazzino dei resi: gli scaffali tengono pacchi, non faldoni */
  returns?: boolean;
}) {
  const anim = useRef<AnimVal>(newAnimVal());
  useFrame(() => readAnim(prop.id, anim.current));
  // userData.propId: il Player lo legge con il raggio dal centro dello schermo
  return (
    <group position={prop.position} rotation={[0, prop.rotationY ?? 0, 0]}>
      <group userData={{ propId: prop.id }}>
        {prop.type !== "door" && PROP_SIZE[prop.type] && <FakeShadow w={PROP_SIZE[prop.type][0] - 0.1} d={PROP_SIZE[prop.type][1] - 0.1} />}
        <Body prop={prop} doorState={doorState} anim={anim} work={work} returns={returns} />
        {prop.puzzleId && pending && <Indicator y={INDICATOR_Y[prop.type] ?? 2.2} />}
      </group>
    </group>
  );
}
