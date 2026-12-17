import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { RoomSceneProps } from "../contracts";
import { Decor } from "./Decor";
import { HandOverlay } from "./Hand";
import { footprint, itemSize, NO_COLLIDE, PROP_SIZE, resolveLayout, type Box } from "./layouts";
import { Player } from "./Player";
import { PropView } from "./PropView";
import { Shell } from "./Shell";

/** altezza target del buffer di rendering in pixel (effetto pixel) */
const TARGET_PX = 270;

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

export function RoomScene({ room, onPropClick, doorOpen, paused, onPosition, onFps, onLockChange }: RoomSceneProps) {
  const { id: layoutId, def } = resolveLayout(room.scene.layout);
  const props = room.scene.props;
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

  const occluders = useRef<Group>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);

  // ingombri: mobili decorativi e prop interattive (la porta sta nel muro)
  const boxes = useMemo(() => {
    const out: Box[] = [];
    for (const it of def.items) {
      if (NO_COLLIDE.has(it.k)) continue;
      const [w, d] = itemSize(it);
      out.push(footprint(it.x, it.z, w, d, it.ry));
    }
    for (const p of props) {
      if (p.type === "door") continue;
      const [w, d] = PROP_SIZE[p.type] ?? [1, 1];
      out.push(footprint(p.position[0], p.position[2], w, d, p.rotationY ?? 0));
    }
    return out;
  }, [def, props]);

  const hovered = hoverId ? props.find((p) => p.id === hoverId) : undefined;
  const label = hovered ? (hovered.label ?? (hovered.type === "door" ? "porta" : hovered.type)) : null;

  const handleLock = (l: boolean) => {
    if (!l) {
      setHoverId(null);
      setMoving(false);
    }
    onLockChange?.(l);
  };

  return (
    <div ref={boxRef} style={{ width: "100%", height: "100%", position: "relative", imageRendering: "pixelated" }}>
      <Canvas
        dpr={dpr}
        style={{ imageRendering: "pixelated" }}
        gl={{ antialias: false, powerPreference: "low-power" }}
        camera={{ position: [0, 1.6, def.depth / 2 - 1.2], fov: 75, near: 0.1, far: 60 }}
        onCreated={({ gl }) => {
          gl.domElement.style.imageRendering = "pixelated";
        }}
      >
        <color attach="background" args={[def.bg]} />
        <ambientLight intensity={def.amb[1]} color={def.amb[0]} />
        <hemisphereLight args={[def.hemi[0], def.hemi[1], def.hemi[2]]} />
        <directionalLight position={[0, 8, 1]} intensity={def.dir[1]} color={def.dir[0]} />
        <Shell def={def} />
        <group ref={occluders}>
          <Decor items={def.items} pal={def.pal} />
          {props.map((p) => (
            <PropView key={p.id} prop={p} doorOpen={doorOpen} pending={!!p.puzzleId && !solved.has(p.puzzleId)} />
          ))}
        </group>
        <Player
          width={def.width}
          depth={def.depth}
          boxes={boxes}
          paused={paused}
          occluders={occluders}
          resetKey={`${room.id}:${layoutId}`}
          onPropClick={onPropClick}
          onPosition={onPosition}
          onLockChange={handleLock}
          onHover={setHoverId}
          onMoving={setMoving}
        />
        <FpsMeter onFps={onFps} />
      </Canvas>
      <HandOverlay label={label} moving={moving && !paused} />
    </div>
  );
}
