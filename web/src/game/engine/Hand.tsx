import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, Color, Euler, Group, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import { ClipboardModel, newClipState, SheetFlight, slotTarget } from "./Clipboard";
import { newCueVal, readCue, reducedMotion } from "./anim";
import { pixelate, setMaxAnisotropy } from "./textures";

const SLEEVE = "#7fb2e0";
const CUFF = "#dfeaf5";
const TAP_MS = 150;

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
type Mats = { skin: MeshLambertMaterial; sleeve: MeshLambertMaterial; cuff: MeshLambertMaterial; tip: MeshLambertMaterial };

function Box({ s, p, m, r }: { s: V3; p: V3; m: MeshLambertMaterial; r?: V3 }) {
  return (
    <mesh position={p} rotation={r} material={m}>
      <boxGeometry args={s} />
    </mesh>
  );
}

const smooth = (x: number) => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

/* ---------- pose della mano destra ---------- */

/** p/r: posizione e rotazione del polso (spazio della camera delle mani); ib: indice (0 teso, 1 chiuso);
 *  oc: altre dita (0 aperte, 1 chiuse); th: pollice (0 rilassato, 1 verso l'indice). */
interface Pose {
  p: V3;
  r: V3;
  ib: number;
  oc: number;
  th: number;
}
interface Key {
  t: number;
  /** null = posa di riposo corrente */
  k: Pose | null;
}

const mk = (p: V3, r: V3, ib: number, oc: number, th: number): Pose => ({ p, r, ib, oc, th });
const OPEN = (p: V3, r: V3 = [0.05, 0.08, 0]) => mk(p, r, 0.05, 0.1, 0); // aperta
const PINCH = (p: V3, r: V3 = [0.05, 0.08, 0]) => mk(p, r, 0.6, 0.65, 1); // pinza tra pollice e indice
const GRIP = (p: V3, r: V3 = [0.05, 0.08, 0]) => mk(p, r, 0.9, 0.95, 0.8); // afferra
const POINT = (p: V3, r: V3 = [0.05, 0.05, 0]) => mk(p, r, 0, 1, 0.3); // indice puntato

/** punto di pinza nel sistema della mano destra (tra pollice e indice) */
const PINCH_LOCAL: V3 = [-0.02, -0.045, -0.125];

const WB_REACH: V3 = [0.08, -0.05, -0.52];
const CAB_REACH: V3 = [0.05, -0.12, -0.52];
const TERM_REACH: V3 = [0.05, -0.08, -0.5];
const RACK_REACH: V3 = [0.1, -0.08, -0.5];
const RACK_PULL: V3 = [-0.02, -0.1, -0.4];
const DESK_REACH: V3 = [0.05, -0.15, -0.48];
const DESK_PULL: V3 = [0.0, -0.2, -0.38];

/** Gesti della mano destra: tempi in secondi dall'inizio del clic (totale 0.7 - 0.9 s). */
const CUES: Record<string, Key[]> = {
  // prende il pennarello (sparisce dalla lavagna a 0.42 s) e lo tiene finché il pannello è aperto
  whiteboard: [
    { t: 0, k: null },
    { t: 0.35, k: OPEN(WB_REACH) },
    { t: 0.45, k: PINCH(WB_REACH) },
    { t: 0.7, k: PINCH([0.16, -0.18, -0.46], [0.3, 0.2, -0.1]) },
  ],
  // preme un tasto (a 0.42 s), poi lo schermo si accende
  terminal: [
    { t: 0, k: null },
    { t: 0.35, k: POINT(TERM_REACH) },
    { t: 0.42, k: POINT([0.05, -0.115, -0.5]) },
    { t: 0.5, k: POINT(TERM_REACH) },
    { t: 0.8, k: null },
  ],
  // afferra la maniglia (0.4 s) e apre lo sportello
  "server-rack": [
    { t: 0, k: null },
    { t: 0.3, k: OPEN(RACK_REACH) },
    { t: 0.4, k: GRIP(RACK_REACH) },
    { t: 0.75, k: GRIP(RACK_PULL, [0.1, -0.3, 0]) },
    { t: 0.8, k: OPEN(RACK_PULL, [0.1, -0.3, 0]) },
    { t: 0.9, k: null },
  ],
  // tira il cassetto
  desk: [
    { t: 0, k: null },
    { t: 0.3, k: OPEN(DESK_REACH) },
    { t: 0.4, k: GRIP(DESK_REACH) },
    { t: 0.65, k: GRIP(DESK_PULL) },
    { t: 0.7, k: OPEN(DESK_PULL) },
    { t: 0.9, k: null },
  ],
  // raggiunge il foglio nel cassetto; poi il trasporto è calcolato (vedi sotto)
  cabinet: [
    { t: 0, k: null },
    { t: 0.28, k: OPEN(CAB_REACH) },
    { t: 0.36, k: PINCH(CAB_REACH) },
  ],
};
CUES["log-monitor"] = CUES.terminal;

/** Chiusura del pannello (0..1): la lavagna rimette il pennarello a posto (a 0.5 s di chiusura), poi la mano torna a riposo. */
const BACK: Record<string, Key[]> = {
  whiteboard: [
    { t: 0.5, k: PINCH(WB_REACH) },
    { t: 0.65, k: OPEN(WB_REACH) },
    { t: 1, k: null },
  ],
};

const CAB = { grab: 0.36, place: 0.66, release: 0.72, home: 0.9, readIn: 0.32, readOut: 0.74, readBack: 0.96 };
const PLACE_R: V3 = [0.45, 0.1, 0];

const newPose = (): Pose => ({ p: [0, 0, 0], r: [0, 0, 0], ib: 0, oc: 0, th: 0 });

function copyPose(a: Pose, o: Pose) {
  o.p[0] = a.p[0]; o.p[1] = a.p[1]; o.p[2] = a.p[2];
  o.r[0] = a.r[0]; o.r[1] = a.r[1]; o.r[2] = a.r[2];
  o.ib = a.ib; o.oc = a.oc; o.th = a.th;
}

function blend(a: Pose, b: Pose, x: number, o: Pose) {
  for (let i = 0; i < 3; i++) {
    o.p[i] = a.p[i] + (b.p[i] - a.p[i]) * x;
    o.r[i] = a.r[i] + (b.r[i] - a.r[i]) * x;
  }
  o.ib = a.ib + (b.ib - a.ib) * x;
  o.oc = a.oc + (b.oc - a.oc) * x;
  o.th = a.th + (b.th - a.th) * x;
}

function sample(keys: Key[], t: number, rest: Pose, out: Pose) {
  const n = keys.length;
  if (t <= keys[0].t) return copyPose(keys[0].k ?? rest, out);
  if (t >= keys[n - 1].t) return copyPose(keys[n - 1].k ?? rest, out);
  let i = 0;
  while (i < n - 2 && t >= keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1];
  blend(a.k ?? rest, b.k ?? rest, smooth((t - a.t) / (b.t - a.t)), out);
}

/* ---------- modelli ---------- */

interface RightApi {
  set: (pose: Pose, marker: boolean, glow: number) => void;
}

/** Mano destra con dita articolate (indice, tre dita, pollice) e il pennarello da tenere in pinza. Origine = polso, la mano punta verso -z. */
function RightHand({ mats, apiRef }: { mats: Mats; apiRef: Ref<RightApi> }) {
  const idx = useRef<[Group | null, Group | null]>([null, null]);
  const oth = useRef<[Group | null, Group | null][]>([[null, null], [null, null], [null, null]]);
  const thumb = useRef<Group>(null);
  const marker = useRef<Group>(null);
  const { skin, sleeve, cuff, tip } = mats;

  useImperativeHandle(
    apiRef,
    () => ({
      set(pose, showMarker, glow) {
        const [a, b] = idx.current;
        if (a && b) {
          a.rotation.x = -pose.ib * 1.25;
          b.rotation.x = -pose.ib * 1.3;
        }
        oth.current.forEach(([c, d], i) => {
          if (!c || !d) return;
          const k = pose.oc * (1 - i * 0.04);
          c.rotation.x = -k * 1.25;
          d.rotation.x = -k * 1.3;
        });
        if (thumb.current) {
          thumb.current.rotation.set(-0.1 - 0.3 * pose.th, 0.3 + 0.4 * pose.th, 0);
        }
        if (marker.current) marker.current.visible = showMarker;
        tip.emissive.setRGB(0.45 * glow, 0.38 * glow, 0.05 * glow);
      },
    }),
    [tip],
  );

  const fx = [-0.03, -0.01, 0.01, 0.03];
  return (
    <>
      <Box s={[0.075, 0.065, 0.45]} p={[0, 0, 0.3]} m={sleeve} />
      <Box s={[0.085, 0.075, 0.05]} p={[0, 0, 0.06]} m={cuff} />
      <Box s={[0.08, 0.03, 0.09]} p={[0, 0, -0.055]} m={skin} />
      {fx.map((x, i) => {
        const L1 = i === 0 ? 0.045 : 0.04;
        const L2 = i === 0 ? 0.035 : 0.03;
        return (
          <group
            key={i}
            position={[x, 0, -0.1]}
            ref={(g) => {
              if (i === 0) idx.current[0] = g;
              else oth.current[i - 1][0] = g;
            }}
          >
            <Box s={[0.016, 0.018, L1]} p={[0, 0, -L1 / 2]} m={skin} />
            <group
              position={[0, 0, -L1]}
              ref={(g) => {
                if (i === 0) idx.current[1] = g;
                else oth.current[i - 1][1] = g;
              }}
            >
              <Box s={[0.016, 0.016, L2]} p={[0, 0, -L2 / 2]} m={skin} />
              {i === 0 && <Box s={[0.016, 0.016, 0.012]} p={[0, 0, -L2 - 0.006]} m={tip} />}
            </group>
          </group>
        );
      })}
      <group ref={thumb} position={[0.04, -0.002, -0.06]}>
        <Box s={[0.02, 0.018, 0.08]} p={[0, 0, -0.04]} m={skin} />
      </group>
      {/* pennarello tenuto in pinza */}
      <group ref={marker} position={PINCH_LOCAL} visible={false}>
        <Box s={[0.014, 0.014, 0.13]} p={[0, 0, -0.01]} m={cuff} />
        <Box s={[0.016, 0.016, 0.03]} p={[0, 0, -0.085]} m={tip} r={[0, 0, 0]} />
        <Box s={[0.016, 0.016, 0.04]} p={[0, 0, 0.045]} m={sleeve} />
      </group>
    </>
  );
}

/** Mano sinistra: avambraccio sotto il portablocco, palmo sopra il bordo superiore e dita chiuse sulla molla (presa dall'alto). */
function LeftHand({ mats }: { mats: Mats }) {
  const { skin, sleeve, cuff } = mats;
  const fx = [-0.033, -0.011, 0.011, 0.033];
  return (
    <>
      <Box s={[0.075, 0.065, 0.45]} p={[0, 0, 0.3]} m={sleeve} />
      <Box s={[0.085, 0.075, 0.05]} p={[0, 0, 0.06]} m={cuff} />
      {/* polso che sale sopra il bordo della tavoletta, palmo sulla molla */}
      <Box s={[0.07, 0.03, 0.14]} p={[0, 0.078, 0.03]} m={skin} />
      <Box s={[0.085, 0.03, 0.09]} p={[0, 0.081, -0.12]} m={skin} />
      {/* dita che scendono oltre il bordo e si richiudono sotto */}
      {fx.map((x, i) => (
        <group key={i} position={[x, 0.081, -0.165]} rotation={[-1.2, 0, 0]}>
          <Box s={[0.016, 0.018, 0.04]} p={[0, 0, -0.02]} m={skin} />
          <group position={[0, 0, -0.04]} rotation={[-1.4, 0, 0]}>
            <Box s={[0.016, 0.016, 0.033]} p={[0, 0, -0.0165]} m={skin} />
          </group>
        </group>
      ))}
      {/* pollice appoggiato sulla faccia della tavoletta */}
      <Box s={[0.02, 0.018, 0.06]} p={[0.05, 0.066, -0.09]} m={skin} r={[0.35, -0.25, 0]} />
    </>
  );
}

/* ---------- Hands ---------- */

const REST_L = { p: [-0.2, -0.15, -0.46] as V3, r: [0.55, -0.3, 0.05] as V3 };
const READ_L = { p: [0.0, -0.13, -0.34] as V3, r: [0.92, 0.0, 0] as V3 };

/**
 * Due mani 3D attaccate alla camera, disegnate in un secondo passaggio sopra la scena
 * (profondità azzerata: non entrano nei muri). La sinistra regge il portablocco appoggiato sull'avambraccio,
 * la destra punta e compie i gesti di interazione (vedi CUES).
 */
export function Hands({ moving, aiming }: { moving: boolean; aiming: boolean }) {
  const gl = useThree((s) => s.gl);
  const mainScene = useThree((s) => s.scene);
  const mainCam = useThree((s) => s.camera);
  const handScene = useMemo(() => new Scene(), []);
  const [handCam] = useState(() => new PerspectiveCamera(60, 1, 0.04, 3));
  const camRef = useRef(handCam);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const clip = useRef<Group>(null);
  const api = useRef<RightApi>(null);
  const [clipState] = useState(newClipState);
  const csRef = useRef(clipState);
  const live = useRef({ moving, aiming, tap: 0, t: 0, walk: 0, raise: 0, glow: 0, cue: newCueVal() });
  const [reduced] = useState(() => reducedMotion());
  // l'anisotropia serve prima di creare le texture dei fogli (che nascono nei figli)
  useState(() => {
    setMaxAnisotropy(gl.capabilities.getMaxAnisotropy());
    return 0;
  });
  const tmpRef = useRef({
      rest: newPose(), out: newPose(), placed: newPose(), hold: newPose(), open: newPose(),
      v: new Vector3(), s: new Vector3(), e: new Vector3(), eu: new Euler(),
  });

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
    const tmp = tmpRef.current;
    const cs = csRef.current;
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

    // gesto in corso (mai con prefers-reduced-motion: l'apertura è immediata)
    readCue(L.cue);
    const cue = !reduced && L.cue.kind ? L.cue : null;
    const kind = cue?.kind ?? "";
    const t = cue?.t ?? 0;
    const hasKeys = !!cue && !!CUES[kind];

    // posa di riposo della destra (con respiro, andatura, mirino)
    const rest = tmp.rest;
    rest.p[0] = 0.2;
    rest.p[1] = -0.24 + breathe + bob * 0.012 + L.raise * 0.035;
    rest.p[2] = -0.42 - (hasKeys ? 0 : tapP * 0.12);
    rest.r[0] = 0.12 + L.raise * 0.12;
    rest.r[1] = 0.3;
    rest.r[2] = -0.05 - bob * 0.02;
    rest.ib = 0;
    rest.oc = 1;
    rest.th = 0.3;

    // mano sinistra: riposo sull'avambraccio, oppure al centro in basso mentre legge (cassetto)
    let readP = 0;
    if (cue && kind === "cabinet") readP = smooth(t / CAB.readIn) * (1 - smooth((t - CAB.readOut) / (CAB.readBack - CAB.readOut)));
    const lf = left.current;
    if (lf) {
      lf.position.set(
        REST_L.p[0] + (READ_L.p[0] - REST_L.p[0]) * readP,
        REST_L.p[1] + (READ_L.p[1] - REST_L.p[1]) * readP + (breathe - bob * 0.012) * (1 - readP),
        REST_L.p[2] + (READ_L.p[2] - REST_L.p[2]) * readP,
      );
      lf.rotation.set(
        REST_L.r[0] + (READ_L.r[0] - REST_L.r[0]) * readP,
        REST_L.r[1] + (READ_L.r[1] - REST_L.r[1]) * readP,
        REST_L.r[2] * (1 - readP) + bob * 0.02 * (1 - readP),
      );
      lf.updateMatrixWorld(true);
    }

    // mano destra
    const out = tmp.out;
    let marker = false;
    let carry = -1;
    if (hasKeys && cue) {
      if (kind === "cabinet" && t >= CAB.grab) {
        const grab = CUES.cabinet[CUES.cabinet.length - 1].k ?? rest;
        if (t < CAB.place) {
          // trasporto: la pinza segue la curva dal cassetto al posto sulla pila del portablocco
          const x = (t - CAB.grab) / (CAB.place - CAB.grab);
          const e = smooth(x);
          const g = clip.current;
          if (g) slotTarget(cs, g, tmp.e);
          tmp.eu.set(grab.r[0], grab.r[1], grab.r[2]);
          tmp.s.set(PINCH_LOCAL[0], PINCH_LOCAL[1], PINCH_LOCAL[2]).applyEuler(tmp.eu).add(tmp.v.set(grab.p[0], grab.p[1], grab.p[2]));
          tmp.s.lerp(tmp.e, e);
          tmp.s.y += Math.sin(Math.PI * e) * 0.05;
          for (let i = 0; i < 3; i++) out.r[i] = grab.r[i] + (PLACE_R[i] - grab.r[i]) * e;
          tmp.eu.set(out.r[0], out.r[1], out.r[2]);
          tmp.v.set(PINCH_LOCAL[0], PINCH_LOCAL[1], PINCH_LOCAL[2]).applyEuler(tmp.eu);
          out.p[0] = tmp.s.x - tmp.v.x;
          out.p[1] = tmp.s.y - tmp.v.y;
          out.p[2] = tmp.s.z - tmp.v.z;
          out.ib = grab.ib;
          out.oc = grab.oc;
          out.th = grab.th;
          copyPose(out, tmp.placed);
          carry = x;
          cs.sheetE = e;
          cs.sheetPos.set(tmp.s.x, tmp.s.y - 0.08 * (1 - e), tmp.s.z);
        } else {
          // foglio posato: la pinza si apre, poi la mano torna a riposo
          carry = 1;
          const f = smooth((t - CAB.place) / 0.06);
          const o = tmp.open;
          copyPose(tmp.placed, o);
          o.ib += (0.05 - o.ib) * f;
          o.oc += (0.1 - o.oc) * f;
          o.th += (0 - o.th) * f;
          blend(o, rest, smooth((t - CAB.release) / (CAB.home - CAB.release)), out);
        }
      } else if (cue.live < 1 && BACK[kind]) {
        const hold = CUES[kind][CUES[kind].length - 1].k ?? rest;
        copyPose(hold, tmp.hold);
        sample([{ t: 0, k: tmp.hold }, ...BACK[kind]], 1 - cue.live, rest, out);
      } else {
        sample(CUES[kind], t, rest, out);
      }
      // il pennarello sta nella mano finché il pannello è aperto (sulla lavagna sparisce nello stesso istante)
      marker = kind === "whiteboard" && t > 0.42 && cue.live > 0.5;
    } else {
      copyPose(rest, out);
    }
    cs.carry = carry;
    if (right.current) {
      right.current.position.set(out.p[0], out.p[1], out.p[2]);
      right.current.rotation.set(out.r[0], out.r[1], out.r[2]);
    }
    api.current?.set(out, marker, L.glow);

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
        <LeftHand mats={mats} />
        <ClipboardModel state={clipState} groupRef={clip} />
      </group>
      <SheetFlight state={clipState} clip={clip} />
      <group ref={right}>
        <RightHand mats={mats} apiRef={api} />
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
