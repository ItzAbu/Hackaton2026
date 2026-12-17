import { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { DoubleSide } from "three";
import type { RoomSceneProps } from "../contracts";
import { CameraRig, OVERVIEW_LOOK, OVERVIEW_POS } from "./CameraRig";
import { PropView } from "./PropView";
import { useOptionalTexture } from "./textures";

const SIZE = 12;
const H = 3.5;

function FpsMeter({ onFps }: { onFps?: (n: number) => void }) {
  const cb = useRef(onFps);
  cb.current = onFps;
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    if (a.time >= 10) {
      cb.current?.(Math.round(a.frames / a.time));
      a.frames = 0;
      a.time = 0;
    }
  });
  return null;
}

function Shell({ onBackground }: { onBackground: () => void }) {
  const wallTex = useOptionalTexture("muro-sala-server.png", 4, 1);
  const floorTex = useOptionalTexture("pavimento-sala-server.png", 6, 6);
  const click = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onBackground();
  };
  const wallMat = <meshStandardMaterial key={wallTex?.uuid ?? "n"} color={wallTex ? "#ffffff" : "#6d86ab"} map={wallTex} side={DoubleSide} flatShading />;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={click}>
        <planeGeometry args={[SIZE, SIZE]} />
        <meshStandardMaterial key={floorTex?.uuid ?? "n"} color={floorTex ? "#ffffff" : "#33415a"} map={floorTex} />
      </mesh>
      {/* parete di fondo, laterali; la parete verso la camera (z=+6) è omessa */}
      <mesh position={[0, H / 2, -SIZE / 2]} onClick={click}>
        <planeGeometry args={[SIZE, H]} />
        {wallMat}
      </mesh>
      <mesh position={[-SIZE / 2, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} onClick={click}>
        <planeGeometry args={[SIZE, H]} />
        {wallMat}
      </mesh>
      <mesh position={[SIZE / 2, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]} onClick={click}>
        <planeGeometry args={[SIZE, H]} />
        {wallMat}
      </mesh>
      {/* zoccolo arancio sul fondo */}
      <mesh position={[0, 0.06, -SIZE / 2 + 0.03]}>
        <boxGeometry args={[SIZE, 0.12, 0.06]} />
        <meshStandardMaterial color="#e0873a" />
      </mesh>
    </group>
  );
}

export function RoomScene({
  room,
  focusedPropId,
  onPropClick,
  onBackgroundClick,
  doorOpen,
  onViewChange,
  onFps,
}: RoomSceneProps) {
  const props = room.scene.props;
  const focused = props.find((p) => p.id === focusedPropId) ?? null;
  const solved = new Set(room.puzzles.filter((p) => p.solved).map((p) => p.id));

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: false, powerPreference: "low-power" }}
        camera={{ position: OVERVIEW_POS.toArray(), fov: 50, near: 0.1, far: 60 }}
        onCreated={({ camera }) => camera.lookAt(OVERVIEW_LOOK)}
        onPointerMissed={() => onBackgroundClick()}
      >
        <color attach="background" args={["#141b2b"]} />
        <ambientLight intensity={0.75} color="#b9c8e6" />
        <directionalLight position={[4, 8, 5]} intensity={1.1} color="#fff1dd" />
        <pointLight position={[0, 3.2, -2]} intensity={8} distance={12} color="#ff9a3c" />
        <Shell onBackground={onBackgroundClick} />
        {props.map((p) => (
          <PropView
            key={p.id}
            prop={p}
            doorOpen={doorOpen}
            pending={!!p.puzzleId && !solved.has(p.puzzleId)}
            onClick={onPropClick}
          />
        ))}
        <CameraRig focused={focused} onViewChange={onViewChange} />
        <FpsMeter onFps={onFps} />
      </Canvas>
    </div>
  );
}
