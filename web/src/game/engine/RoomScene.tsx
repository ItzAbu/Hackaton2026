import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { DoubleSide } from "three";
import type { RoomSceneProps } from "../contracts";
import { CameraRig, OVERVIEW_LOOK, OVERVIEW_POS } from "./CameraRig";
import { PropView } from "./PropView";
import { useCarpetTexture, useCeilingTexture, useOptionalTexture } from "./textures";

const SIZE = 12;
const H = 3;
/** altezza target del buffer di rendering in pixel (effetto pixel) */
const TARGET_PX = 270;

const LIGHTS: [number, number][] = [
  [-3, -3.5], [3, -3.5],
  [-3, 0], [3, 0],
  [-3, 3.5], [3, 3.5],
];

function FpsMeter({ onFps }: { onFps?: (n: number) => void }) {
  const cb = useRef(onFps);
  useEffect(() => {
    cb.current = onFps;
  }, [onFps]);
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
  const wallTex = useOptionalTexture("muro-ufficio.png", 4, 1);
  const floorTex = useOptionalTexture("pavimento-ufficio.png", 6, 6);
  const carpet = useCarpetTexture(SIZE / 1.5);
  const ceiling = useCeilingTexture(SIZE / 2);
  const click = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onBackground();
  };
  const wallMat = (
    <meshStandardMaterial key={wallTex?.uuid ?? "n"} color={wallTex ? "#ffffff" : "#d9d0b4"} map={wallTex} side={DoubleSide} flatShading />
  );
  const skirt = <meshStandardMaterial color="#6b5d4f" flatShading />;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={click}>
        <planeGeometry args={[SIZE, SIZE]} />
        {floorTex ? (
          <meshStandardMaterial key={floorTex.uuid} color="#ffffff" map={floorTex} />
        ) : (
          <meshStandardMaterial key="carpet" color="#ffffff" map={carpet} />
        )}
      </mesh>
      {/* controsoffitto: non intercetta i clic */}
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[SIZE, SIZE]} />
        <meshBasicMaterial map={ceiling} color="#e8e6dc" />
      </mesh>
      {/* plafoniere al neon: solo materiali emissivi */}
      {LIGHTS.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, H - 0.03, z]}>
          <mesh raycast={() => null}>
            <boxGeometry args={[1.9, 0.06, 0.55]} />
            <meshBasicMaterial color="#8d949a" />
          </mesh>
          <mesh position={[0, -0.032, 0]} raycast={() => null}>
            <boxGeometry args={[1.7, 0.02, 0.4]} />
            <meshBasicMaterial color="#eaf4ff" />
          </mesh>
        </group>
      ))}
      {/* parete di fondo e laterali; la parete verso la camera (z=+6) è omessa */}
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
      {/* zoccolo grigio-marrone */}
      <mesh position={[0, 0.1, -SIZE / 2 + 0.03]} raycast={() => null}>
        <boxGeometry args={[SIZE, 0.2, 0.06]} />
        {skirt}
      </mesh>
      <mesh position={[-SIZE / 2 + 0.03, 0.1, 0]} raycast={() => null}>
        <boxGeometry args={[0.06, 0.2, SIZE]} />
        {skirt}
      </mesh>
      <mesh position={[SIZE / 2 - 0.03, 0.1, 0]} raycast={() => null}>
        <boxGeometry args={[0.06, 0.2, SIZE]} />
        {skirt}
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

  const boxRef = useRef<HTMLDivElement>(null);
  const [boxH, setBoxH] = useState(600);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBoxH(el.clientHeight || 600);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dpr = Math.min(1, Math.max(0.15, TARGET_PX / boxH));

  useEffect(() => () => document.body.classList.remove("hover-interactive"), []);

  return (
    <div ref={boxRef} style={{ width: "100%", height: "100%", position: "relative", imageRendering: "pixelated" }}>
      <Canvas
        dpr={dpr}
        style={{ imageRendering: "pixelated" }}
        gl={{ antialias: false, powerPreference: "low-power" }}
        camera={{ position: OVERVIEW_POS.toArray(), fov: 75, near: 0.1, far: 60 }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(OVERVIEW_LOOK);
          gl.domElement.style.imageRendering = "pixelated";
        }}
        onPointerMissed={() => onBackgroundClick()}
      >
        <color attach="background" args={["#2a2620"]} />
        <ambientLight intensity={0.7} color="#ffe2b8" />
        <hemisphereLight args={["#dbe8ff", "#8a6a46", 0.35]} />
        <directionalLight position={[0, 8, 1]} intensity={1.2} color="#dcecff" />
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
