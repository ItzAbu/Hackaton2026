import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, Color, Group, MeshLambertMaterial, PerspectiveCamera, Scene } from "three";
import { ClipboardModel, newClipState, SheetFlight } from "./Clipboard";
import { pixelate } from "./textures";

const SLEEVE = "#7fb2e0";
const CUFF = "#dfeaf5";
const TAP_MS = 150;

function reducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Texture pelle 32x32 con un po' di rumore, filtro Nearest. */
function skinTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f0cfae";
    g.fillRect(0, 0, 32, 32);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = rnd() < 0.5 ? "#e4bd98" : "#f7dcc0";
      g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2, 2);
    }
  }
  return pixelate(new CanvasTexture(c));
}

type V3 = [number, number, number];

function Box({ s, p, m, r }: { s: V3; p: V3; m: MeshLambertMaterial; r?: V3 }) {
  return (
    <mesh position={p} rotation={r} material={m}>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** Una mano con avambraccio: l'origine è il polso, la mano punta verso -z. */
function HandModel({
  right, skin, sleeve, cuff, tip,
}: { right: boolean; skin: MeshLambertMaterial; sleeve: MeshLambertMaterial; cuff: MeshLambertMaterial; tip: MeshLambertMaterial }) {
  const fx = [-0.03, -0.01, 0.01, 0.03];
  return (
    <>
      <Box s={[0.075, 0.065, 0.45]} p={[0, 0, 0.3]} m={sleeve} />
      <Box s={[0.085, 0.075, 0.05]} p={[0, 0, 0.06]} m={cuff} />
      <Box s={[0.08, 0.03, 0.09]} p={[0, 0, -0.055]} m={skin} />
      {right ? (
        <>
          {/* indice puntato, le altre dita chiuse */}
          <Box s={[0.016, 0.018, 0.085]} p={[fx[0], 0.002, -0.145]} m={skin} />
          <Box s={[0.016, 0.018, 0.012]} p={[fx[0], 0.002, -0.19]} m={tip} />
          {[1, 2, 3].map((i) => (
            <Box key={i} s={[0.016, 0.02, 0.035]} p={[fx[i], -0.012, -0.11]} m={skin} r={[0.9, 0, 0]} />
          ))}
          <Box s={[0.02, 0.016, 0.05]} p={[0.048, 0, -0.07]} m={skin} r={[0, 0.5, 0]} />
        </>
      ) : (
        <>
          {/* mano rilassata, dita semiaperte */}
          {fx.map((x, i) => (
            <Box key={i} s={[0.016, 0.018, 0.055]} p={[x, -0.01, -0.12]} m={skin} r={[0.35, (i - 1.5) * -0.06, 0]} />
          ))}
          <Box s={[0.02, 0.016, 0.05]} p={[-0.048, 0, -0.07]} m={skin} r={[0, -0.5, 0]} />
        </>
      )}
    </>
  );
}

/**
 * Due mani 3D attaccate alla camera, disegnate in un secondo passaggio sopra la scena
 * (profondità azzerata: non entrano nei muri). Sinistra rilassata, destra con l'indice puntato.
 */
export function Hands({ moving, aiming }: { moving: boolean; aiming: boolean }) {
  const gl = useThree((s) => s.gl);
  const mainScene = useThree((s) => s.scene);
  const mainCam = useThree((s) => s.camera);
  const handScene = useMemo(() => new Scene(), []);
  const [handCam] = useState(() => new PerspectiveCamera(60, 1, 0.02, 5));
  const camRef = useRef(handCam);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const clip = useRef<Group>(null);
  const [clipState] = useState(newClipState);
  const live = useRef({ moving, aiming, tap: 0, t: 0, walk: 0, raise: 0, glow: 0 });
  const [reduced] = useState(() => reducedMotion());

  useEffect(() => {
    live.current.moving = moving;
    live.current.aiming = aiming;
  }, [moving, aiming]);

  const mats = useMemo(() => {
    const map = skinTexture();
    return {
      map,
      skin: new MeshLambertMaterial({ map }),
      sleeve: new MeshLambertMaterial({ color: SLEEVE }),
      cuff: new MeshLambertMaterial({ color: CUFF }),
      tip: new MeshLambertMaterial({ map, emissive: new Color("#000000") }),
    };
  }, []);
  useEffect(
    () => () => {
      mats.map.dispose();
      mats.skin.dispose();
      mats.sleeve.dispose();
      mats.cuff.dispose();
      mats.tip.dispose();
    },
    [mats],
  );

  // clic: il "tocco" della destra dura 150 ms
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement === el && !reduced) live.current.tap = TAP_MS / 1000;
    };
    el.addEventListener("mousedown", onDown);
    return () => el.removeEventListener("mousedown", onDown);
  }, [gl, reduced]);

  useFrame((state, delta) => {
    const r = state.gl;
    const L = live.current;
    const dt = Math.min(delta, 0.1);
    const el = r.domElement;
    const hc = camRef.current;
    hc.aspect = el.clientWidth / Math.max(1, el.clientHeight);
    hc.updateProjectionMatrix();

    L.t += dt;
    L.tap = Math.max(0, L.tap - dt);
    const k = Math.min(1, dt * 10);
    L.walk += ((L.moving && !reduced ? 1 : 0) - L.walk) * k;
    L.raise += ((L.aiming ? 1 : 0) - L.raise) * k;
    L.glow += ((L.aiming ? 1 : 0) - L.glow) * k;

    const amp = reduced ? 0 : 1;
    const bob = Math.sin(L.t * 9) * L.walk;
    const breathe = Math.sin(L.t * 1.8) * 0.004 * amp * (1 - L.walk);
    // tocco: avanti e indietro con profilo triangolare
    const tapP = L.tap > 0 ? 1 - Math.abs(L.tap / (TAP_MS / 1000) - 0.5) * 2 : 0;

    if (left.current) {
      left.current.position.set(-0.2, -0.24 + breathe - bob * 0.012, -0.42);
      left.current.rotation.set(0.12, -0.3, 0.05 + bob * 0.02);
    }
    if (right.current) {
      right.current.position.set(0.2, -0.24 + breathe + bob * 0.012 + L.raise * 0.035, -0.42 - tapP * 0.12);
      right.current.rotation.set(0.12 + L.raise * 0.12, 0.3, -0.05 - bob * 0.02);
    }
    mats.tip.emissive.setRGB(0.45 * L.glow, 0.38 * L.glow, 0.05 * L.glow);

    // secondo passaggio: scena principale, poi mani sopra azzerando solo la profondità
    const auto = r.autoClear;
    r.autoClear = false;
    r.clear();
    r.render(mainScene, mainCam);
    r.clearDepth();
    r.render(handScene, hc);
    r.autoClear = auto;
  }, 1);

  return createPortal(
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[0.5, 1, 1]} intensity={1.2} />
      <group ref={left}>
        <HandModel right={false} skin={mats.skin} sleeve={mats.sleeve} cuff={mats.cuff} tip={mats.tip} />
        <ClipboardModel state={clipState} groupRef={clip} />
      </group>
      <SheetFlight state={clipState} clip={clip} />
      <group ref={right}>
        <HandModel right skin={mats.skin} sleeve={mats.sleeve} cuff={mats.cuff} tip={mats.tip} />
      </group>
    </>,
    handScene,
  );
}

/** Mirino: puntino al centro ed etichetta dell'oggetto puntato (le mani sono in 3D, vedi Hands). */
export function HandOverlay({ label }: { label: string | null }) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      <div style={{ position: "absolute", left: "50%", top: "50%", width: 6, height: 6, marginLeft: -3, marginTop: -3, background: "#fff6d8", boxShadow: "0 0 0 2px #1b1b1b, 0 0 0 3px rgba(255,255,255,0.35)" }} />
      {label && (
        <div
          style={{
            position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -150%)",
            background: "#1a1410", color: "#fff6d8", padding: "2px 8px", border: "2px solid #ffe27a",
            fontFamily: "ui-monospace, Consolas, 'Courier New', monospace", fontSize: 14, whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}
