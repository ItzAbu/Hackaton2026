import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { NetworkLink, RoomProp } from "../../types/api";
import type { NetworkTarget, RoomSceneProps } from "../contracts";
import { clearAnims, devTime, genericSheetTitle, markerHeld, queueSheet, raiseBreaker, reducedMotion, releaseAnims, startAnim } from "./anim";
import { Decor } from "./Decor";
import { Hands, HandOverlay } from "./Hand";
import { footprint, itemSize, NO_COLLIDE, PROP_SIZE, resolveLayout, type Box } from "./layouts";
import { RoomLights } from "./cantiere/RoomLights";
import { builtData } from "../puzzles/network/mounts";
import { XrPiece } from "./impianti/Bench";
import type { WallWork } from "./impianti/InstallWall";
import { RoomWork } from "./impianti/RoomWork";
import { inRoom, type SceneTarget } from "./impianti/wall";
import { isTouch } from "../input/device";
import { Player } from "./Player";
import { PropView } from "./PropView";
import { nextQuality, SCALES, WINDOW_S, type Quality } from "./quality";
import { Shell } from "./Shell";
import { FlatOnly, XrBinder } from "./xr/XrBinder";
import { xrState } from "./xr/xrState";


/** pixel reali dello schermo, al massimo 1.5 per tenere leggero il rendering */
const DPR = isTouch() ? 0.75 : 1; // qualità ridotta: un pixel dello schermo per pixel disegnato (telefoni e tablet meno)

/** durata dell'animazione prima di aprire il pannello (la porta gestisce già i suoi stati) */
const ANIM_MS: Record<string, number> = {
  terminal: 400, "log-monitor": 400, whiteboard: 300, "server-rack": 450, cabinet: 450, desk: 350, plant: 250,
  "electrical-panel": 450, "junction-box": 400, workbench: 400, "blueprint-table": 450, "cable-reel": 450,
  "filing-cabinet": 600, "ledger-shelf": 600, "calculator-desk": 550, safe: 900,
  "shipping-desk": 550, pallet: 500, checkout: 500, "display-stand": 500, "install-wall": 300,
};

const NO_LINKS: NetworkLink[] = [];

function FpsMeter({ onFps }: { onFps?: (n: number) => void }) {
  const cb = useRef(onFps);
  useEffect(() => {
    cb.current = onFps;
  }, [onFps]);
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    // pagina rimasta ferma (altra scheda, finestra ridotta): non è lentezza del dispositivo
    if (dt > 1) {
      a.frames = 0;
      a.time = 0;
      return;
    }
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

// fuori dal componente: la stanza dopo riparte dal gradino già trovato
let quality: Quality = { level: 0, low: -1 };

/** Abbassa la risoluzione interna se i fotogrammi restano pochi. Mai col visore, che ha una risoluzione sua. */
function AutoQuality({ onLevel }: { onLevel: (level: number) => void }) {
  const acc = useRef({ frames: 0, time: 0 });
  useFrame(({ gl }, dt) => {
    const a = acc.current;
    if (dt > 1 || xrState.active || gl.xr.isPresenting) {
      a.frames = 0;
      a.time = 0;
      quality = { ...quality, low: -1 };
      return;
    }
    a.frames++;
    a.time += dt;
    if (a.time < WINDOW_S) return;
    const { level } = quality;
    quality = nextQuality(quality, a.frames / a.time);
    a.frames = 0;
    a.time = 0;
    if (quality.level !== level) onLevel(quality.level);
  });
  return null;
}

export function RoomScene({ room, onPropClick, doorState, onPortalEnter, paused, onPosition, onFps, onLockChange, onPause, overlay3d, network }: RoomSceneProps) {
  // solo in sviluppo: previewLayout(id) forza un altro layout nella scena corrente
  const [preview, setPreview] = useState<string | null>(null);
  const { id: layoutId, def } = resolveLayout(preview ?? room.scene.layout);
  const props = room.scene.props;
  const solved = new Set(room.puzzles.filter((p) => p.solved).map((p) => p.id));
  const lit = room.puzzles.every((p) => p.solved);


  const [level, setLevel] = useState(quality.level);
  const occluders = useRef<Group>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [aim, setAim] = useState<SceneTarget | null>(null);
  /** impianto finito con la luce spenta dall'interruttore: solo effetto, non esce da qui */
  const [darkId, setDarkId] = useState<string | null>(null);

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

  // stessi dati finché non cambia un pezzo montato: da qui dipendono tutte le geometrie dell'impianto
  const { puzzles } = room, mounted = network?.mounted;
  const built = useMemo(() => new Map(puzzles.flatMap((q) => (q.type === "network" ? [[q.id, builtData(q.data, mounted?.[q.id])] as const] : []))), [puzzles, mounted]);
  /** Impianto di una parete di montaggio: undefined per ogni altra prop e per la parete senza enigma. */
  const workOf = (p: RoomProp): WallWork | undefined => {
    const q = p.type === "install-wall" ? room.puzzles.find((x) => x.id === p.puzzleId) : undefined;
    if (q?.type !== "network") return undefined;
    const mine = <T extends { puzzleId: string }>(x: T | null | undefined) => (x?.puzzleId === q.id ? x : null);
    return { puzzleId: q.id, data: built.get(q.id) ?? q.data, solved: q.solved, links: network?.links[q.id] ?? NO_LINKS, held: mine(network?.held), piece: mine(network?.piece)?.type, aim: mine(aim), live: !!network && !q.solved, dark: darkId === q.id };
  };
  const handleTarget = (t: SceneTarget) => {
    if ("toggle" in t) return setDarkId((id) => (id === t.puzzleId ? null : t.puzzleId));
    if ("breaker" in t && !raiseBreaker(t.puzzleId)) return;
    network?.onTarget(t);
  };
  const held = network?.held, piece = network?.piece;
  const pieceData = piece && built.get(piece.puzzleId), taken = pieceData?.stock?.find((s) => s.type === piece?.type);
  const pieceInHand = useMemo(() => (taken && pieceData ? { system: pieceData.system, piece: taken } : undefined), [taken, pieceData]);
  const heldPuzzle = held && room.puzzles.find((q) => q.id === held.puzzleId);
  const inHand = heldPuzzle?.type === "network" ? heldPuzzle.data.materials.find((m) => m.id === held?.material) : undefined;

  // niente etichette testuali: il mirino cambia e il dito si illumina quando si punta qualcosa di interattivo
  const pointing = hoverId !== null;
  const atWall = props.some((p) => p.id === hoverId && p.type === "install-wall");
  const boards = useMemo(
    () => props.filter((p) => p.type === "whiteboard").map((p) => ({ id: p.id, x: p.position[0], z: p.position[2] })),
    [props],
  );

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
  const networkRef = useRef(network);
  useEffect(() => {
    clickCb.current = onPropClick;
    roomRef.current = room;
    networkRef.current = network;
  });
  const busy = useRef<number | null>(null);
  const handleClick = (id: string) => {
    if (busy.current !== null) return;
    const r = roomRef.current;
    const prop = r.scene.props.find((p) => p.id === id);
    if (!prop) return;
    // lavagna: il gesto di scrittura c'è solo se il pennarello è già in mano (preso avvicinandosi)
    const dur = prop.type === "whiteboard" && markerHeld.id !== id ? undefined : ANIM_MS[prop.type];
    const isCabinet = prop.type === "cabinet";
    const puzzle = prop.puzzleId ? r.puzzles.find((q) => q.id === prop.puzzleId) : undefined;
    if (isCabinet) queueSheet(puzzle ? puzzle.title : genericSheetTitle(), 0);
    if (!dur || reducedMotion()) {
      clickCb.current(id);
      return;
    }
    startAnim(id, dur, puzzle && !puzzle.solved ? 30000 : 3000, prop.type);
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

  // solo in sviluppo: permette alle prove automatiche di avviare l'animazione di una prop senza il clic (il pointer lock non c'è)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __escapeEngineTest?: Record<string, unknown> };
    const t = (w.__escapeEngineTest ??= {});
    Object.assign(t, {
      playAnim: (propId: string) => {
        const p = roomRef.current.scene.props.find((q) => q.id === propId);
        if (p) startAnim(propId, ANIM_MS[p.type] ?? 400, 30000, p.type);
      },
      release: () => releaseAnims(),
      networkTarget: (target: NetworkTarget) => networkRef.current?.onTarget(target),
      previewLayout: (id: string | null) => setPreview(id),
      slow: (n: number) => {
        devTime.slow = n;
      },
      propIds: () => roomRef.current.scene.props.map((q) => q.id + ":" + q.type + "@" + q.position.join(",") + "/" + (q.rotationY ?? 0)),
    });
    return () => {
      delete t.playAnim;
      delete t.release;
      delete t.networkTarget;
      delete t.previewLayout;
      delete t.slow;
      devTime.slow = 1;
      delete t.propIds;
    };
  }, []);

  const handleLock = (l: boolean) => {
    if (!l) {
      setHoverId(null);
      setMoving(false);
    }
    onLockChange?.(l);
  };

  const fogK = isTouch() ? 0.7 : 1; // su telefono la nebbia si vede prima: meno geometria visibile

  // Nel visore la pagina non si ridisegna e ResizeObserver tace: senza questa misura il Canvas, montato a sessione aperta, non parte
  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
  }, []);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <Canvas
        dpr={Math.max(0.5, DPR * SCALES[level])}
        gl={{ antialias: false, powerPreference: "low-power" }}
        camera={{ position: [0, 1.6, def.depth / 2 - 1.2], fov: 75, near: 0.1, far: 60 }}
      >
        {def.site ? (
          // cantiere: luci spente finché la stanza non è completata
          <RoomLights key={room.id} def={def} lit={lit} />
        ) : (
          <>
            <color attach="background" args={[def.bg]} />
            <fog attach="fog" args={[def.bg, (def.fog?.[0] ?? 10) * fogK, (def.fog?.[1] ?? 42) * fogK]} />
            <ambientLight intensity={def.amb[1]} color={def.amb[0]} />
            <hemisphereLight args={[def.hemi[0], def.hemi[1], def.hemi[2]]} />
            <directionalLight position={[0, 8, 1]} intensity={def.dir[1] * 0.5} color={def.dir[0]} />
          </>
        )}
        <Shell def={def} />
        <group ref={occluders}>
          <Decor items={def.items} pal={def.pal} height={def.height} />
          {props.map((p) => (
            <PropView key={p.id} prop={p} doorState={doorState} pending={!!p.puzzleId && !solved.has(p.puzzleId)} work={workOf(p)} returns={layoutId === "assistenza-resi"} />
          ))}
          {props.map((p) => {
            const work = workOf(p);
            return work && inRoom(work.data) && <RoomWork key={p.id} {...work} prop={p} room={def} />;
          })}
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
          onTarget={handleTarget}
          onAim={(t) => {
            setAim(t);
            network?.onAim?.(t && "toggle" in t ? null : t);
          }}
          onMoving={setMoving}
          onPause={onPause}
        />
        <XrBinder />
        {pieceInHand && <XrPiece {...pieceInHand} />}
        <FlatOnly>
          <Hands moving={moving && !paused} aiming={pointing && !paused} boards={boards} paused={paused} role={room.role} held={inHand} piece={pieceInHand} plug={heldPuzzle?.type === "network" && heldPuzzle.data.system === "lan"} low={atWall} />
        </FlatOnly>
        <FpsMeter onFps={onFps} />
        <AutoQuality onLevel={setLevel} />
        {overlay3d}
      </Canvas>
      <HandOverlay aiming={pointing && !paused} />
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
