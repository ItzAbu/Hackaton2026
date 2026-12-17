import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { RoomSceneProps } from "../contracts";
import { clearAnims, genericSheetTitle, queueSheet, reducedMotion, releaseAnims, startAnim } from "./anim";
import { Decor } from "./Decor";
import { Hands, HandOverlay } from "./Hand";
import { footprint, itemSize, NO_COLLIDE, PROP_SIZE, resolveLayout, type Box } from "./layouts";
import { Player } from "./Player";
import { PORTAL_ID } from "./Portal";
import { PropView } from "./PropView";
import { Shell } from "./Shell";


/** pixel reali dello schermo, al massimo 1.5 per tenere leggero il rendering */
const DPR = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 1.5);

/** durata dell'animazione prima di aprire il pannello (la porta gestisce già i suoi stati) */
const ANIM_MS: Record<string, number> = {
  terminal: 500, "log-monitor": 500, whiteboard: 450, "server-rack": 600, cabinet: 700, desk: 450, plant: 400,
};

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

export function RoomScene({ room, onPropClick, doorState, onPortalEnter, paused, onPosition, onFps, onLockChange }: RoomSceneProps) {
  const { id: layoutId, def } = resolveLayout(room.scene.layout);
  const props = room.scene.props;
  const solved = new Set(room.puzzles.filter((p) => p.solved).map((p) => p.id));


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
  const label =
    hoverId === PORTAL_ID
      ? "Portale: stanza successiva"
      : hovered
        ? (hovered.label ?? (hovered.type === "door" ? "porta" : hovered.type))
        : null;

  // portale: trigger unico per stanza, con dissolvenza a bianco di 400 ms prima di chiamare onPortalEnter
  const door = props.find((p) => p.type === "door");
  const portal = useMemo(
    () => (door && doorState === "open" ? { x: door.position[0], z: door.position[2], rotY: door.rotationY ?? 0 } : null),
    [door, doorState],
  );
  const entered = useRef<string | null>(null);
  const [fadeRoom, setFadeRoom] = useState<string | null>(null);
  const enterCb = useRef(onPortalEnter);
  useEffect(() => {
    enterCb.current = onPortalEnter;
  });
  const enterPortal = () => {
    if (entered.current === room.id) return;
    entered.current = room.id;
    setFadeRoom(room.id);
    window.setTimeout(() => enterCb.current?.(), 400);
  };

  // clic su una prop: prima l'animazione (300-700 ms), poi onPropClick; un clic alla volta
  const clickCb = useRef(onPropClick);
  const roomRef = useRef(room);
  useEffect(() => {
    clickCb.current = onPropClick;
    roomRef.current = room;
  });
  const busy = useRef<number | null>(null);
  const handleClick = (id: string) => {
    if (busy.current !== null) return;
    const r = roomRef.current;
    const prop = r.scene.props.find((p) => p.id === id);
    if (!prop) return;
    const dur = ANIM_MS[prop.type];
    const isCabinet = prop.type === "cabinet";
    const puzzle = prop.puzzleId ? r.puzzles.find((q) => q.id === prop.puzzleId) : undefined;
    if (isCabinet) queueSheet(puzzle ? puzzle.title : genericSheetTitle(), reducedMotion() ? 0 : 0.2);
    if (!dur || reducedMotion()) {
      clickCb.current(id);
      return;
    }
    startAnim(id, dur, puzzle && !puzzle.solved ? 30000 : 3000);
    busy.current = window.setTimeout(() => {
      busy.current = null;
      clickCb.current(id);
    }, dur);
  };
  // pannello chiuso: le animazioni si richiudono; cambio stanza o smontaggio: si azzera tutto
  useEffect(() => {
    if (!paused) releaseAnims();
  }, [paused]);
  useEffect(
    () => () => {
      if (busy.current !== null) window.clearTimeout(busy.current);
      busy.current = null;
      clearAnims();
    },
    [room.id],
  );

  const handleLock = (l: boolean) => {
    if (!l) {
      setHoverId(null);
      setMoving(false);
    }
    onLockChange?.(l);
  };

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        dpr={DPR}
        gl={{ antialias: true, powerPreference: "low-power" }}
        camera={{ position: [0, 1.6, def.depth / 2 - 1.2], fov: 75, near: 0.1, far: 60 }}
      >
        <color attach="background" args={[def.bg]} />
        <fog attach="fog" args={[def.bg, 10, 42]} />
        <ambientLight intensity={def.amb[1]} color={def.amb[0]} />
        <hemisphereLight args={[def.hemi[0], def.hemi[1], def.hemi[2]]} />
        <directionalLight position={[0, 8, 1]} intensity={def.dir[1] * 0.5} color={def.dir[0]} />
        <Shell def={def} />
        <group ref={occluders}>
          <Decor items={def.items} pal={def.pal} />
          {props.map((p) => (
            <PropView key={p.id} prop={p} doorState={doorState} pending={!!p.puzzleId && !solved.has(p.puzzleId)} />
          ))}
        </group>
        <Player
          width={def.width}
          depth={def.depth}
          boxes={boxes}
          paused={paused}
          occluders={occluders}
          resetKey={`${room.id}:${layoutId}`}
          onPropClick={handleClick}
          portal={portal}
          onPortal={enterPortal}
          onPosition={onPosition}
          onLockChange={handleLock}
          onHover={setHoverId}
          onMoving={setMoving}
        />
        <Hands moving={moving && !paused} aiming={label !== null && !paused} />
        <FpsMeter onFps={onFps} />
      </Canvas>
      <HandOverlay label={label} />
      {fadeRoom === room.id && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background: "#fff",
            pointerEvents: "none",
            opacity: 0,
            animation: "portal-fade 400ms ease-in forwards",
          }}
        >
          <style>{"@keyframes portal-fade{from{opacity:0}to{opacity:1}}"}</style>
        </div>
      )}
    </div>
  );
}
