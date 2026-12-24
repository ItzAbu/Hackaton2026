import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, Euler, Group, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { NetworkMaterial } from "../../types/api";
import { ClipboardModel, newClipState, SheetFlight, slotTarget } from "./Clipboard";
import { heldSpot, markerHeld, newCueVal, readCue, reducedMotion } from "./anim";
import { pixelate, setMaxAnisotropy } from "./textures";
import { FIST_ROLL, ScissorsModel, TapeHand } from "./cantiere/ToolsInHand";
import type { PieceInHand } from "./impianti/Bench";

const SLEEVE = "#7fb2e0";
const CUFF = "#dfeaf5";
const TAP_MS = 100;
/** il pennarello si prende entro GRAB_D m dalla lavagna (guardandola entro 70 gradi) e si rimette a posto oltre RELEASE_D m */
const GRAB_D = 1.8;
const RELEASE_D = 2.3;
const GRAB_COS = Math.cos((70 * Math.PI) / 180);
const GRAB_S = 0.3;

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
type Mats = { skin: MeshLambertMaterial; sleeve: MeshLambertMaterial; cuff: MeshLambertMaterial; nib: MeshLambertMaterial };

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
const easeOut = (x: number) => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return 1 - (1 - c) * (1 - c) * (1 - c);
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
const PINCH_LOCAL: V3 = [-0.03, -0.04, -0.125];

const WB_REACH: V3 = [0.08, -0.05, -0.52];
/** pennarello tenuto in pinza, davanti al corpo */
const WB_HOLD = PINCH([0.16, -0.18, -0.46], [0.3, 0.2, -0.1]);
const CAB_REACH: V3 = [0.05, -0.12, -0.52];
const TERM_REACH: V3 = [0.05, -0.08, -0.5];
const DESK_REACH: V3 = [0.05, -0.15, -0.48];
const DESK_PULL: V3 = [0.0, -0.2, -0.38];

/** Gesti della mano destra: tempi in secondi dall'inizio del clic (totale 0.7 - 0.9 s). */
const CUES: Record<string, Key[]> = {
  // con il pennarello già in mano (preso da vicino, vedi GRAB_KEYS): piccolo gesto di scrittura sulla lavagna
  whiteboard: [
    { t: 0, k: WB_HOLD },
    { t: 0.2, k: PINCH([0.1, -0.12, -0.5], [0.3, 0.1, -0.1]) },
    { t: 0.4, k: PINCH([0.2, -0.14, -0.5], [0.3, 0.1, -0.1]) },
    { t: 0.6, k: PINCH([0.12, -0.15, -0.5], [0.3, 0.1, -0.1]) },
  ],
  // preme un tasto (a 0.42 s), poi lo schermo si accende
  terminal: [
    { t: 0, k: null },
    { t: 0.35, k: POINT(TERM_REACH) },
    { t: 0.42, k: POINT([0.05, -0.115, -0.5]) },
    { t: 0.5, k: POINT(TERM_REACH) },
    { t: 0.8, k: null },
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
CUES["server-rack"] = CUES.terminal; // tocco breve sullo schermo della fronte
// prop dell'elettricista: per ora lo stesso tocco breve (le mani con forbici e nastro verranno dopo)
for (const k of ["electrical-panel", "junction-box", "workbench", "blueprint-table", "cable-reel", "install-wall"]) CUES[k] = CUES.terminal;
// contabile: tira il cassetto o il registro, preme il totale, gira la manopola della cassaforte
CUES["filing-cabinet"] = CUES["ledger-shelf"] = CUES.desk;
CUES["calculator-desk"] = CUES.terminal;
// magazzino e negozio: preme un tasto (l'etichetta esce, il cassetto scatta) oppure afferra una scatola
CUES["shipping-desk"] = CUES.checkout = CUES.terminal;
CUES.pallet = CUES["display-stand"] = CUES.desk;
CUES.safe = [
  { t: 0, k: null },
  { t: 0.2, k: GRIP(TERM_REACH) },
  { t: 0.5, k: GRIP(TERM_REACH, [0.05, 0.05, -0.9]) },
  { t: 0.68, k: GRIP(TERM_REACH, [0.05, 0.05, 0.5]) },
  { t: 0.78, k: OPEN(TERM_REACH) },
  { t: 1, k: null },
];

/** Presa del pennarello in base all'avanzamento (0..1): la mano va alla lavagna, lo prende, lo porta in posizione. */
const GRAB_KEYS: Key[] = [
  { t: 0, k: null },
  { t: 0.45, k: OPEN(WB_REACH) },
  { t: 0.6, k: PINCH(WB_REACH) },
  { t: 1, k: WB_HOLD },
];

/** Chiusura del pannello (0..1): la mano torna a tenere il pennarello (lo rimette a posto solo allontanandosi). */
const BACK: Record<string, Key[]> = {
  whiteboard: [{ t: 0.6, k: WB_HOLD }],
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
  blend(a.k ?? rest, b.k ?? rest, easeOut((t - a.t) / (b.t - a.t)), out);
}

/* ---------- modelli ---------- */

interface RightApi {
  set: (pose: Pose, marker: boolean) => void;
}

/** Mano destra a blocchi: manica, polsino, palmo, quattro dita da 3 blocchi (uno per falange), pollice da 2, più il pennarello in pinza.
 *  Origine = polso, la mano punta verso -z. Vista da dietro: pollice a sinistra (-x), poi indice, medio, anulare, mignolo. */
function RightHand({ mats, apiRef }: { mats: Mats; apiRef: Ref<RightApi> }) {
  const fing = useRef<(Group | null)[][]>([[], [], [], []]);
  const thumb = useRef<Group>(null);
  const thumb2 = useRef<Group>(null);
  const marker = useRef<Group>(null);
  const { skin, sleeve, cuff, nib } = mats;

  useImperativeHandle(
    apiRef,
    () => ({
      set(pose, showMarker) {
        fing.current.forEach((js, i) => {
          const k = i === 0 ? pose.ib : pose.oc * (1 - i * 0.04);
          if (js[0]) js[0].rotation.x = -k * 1.2;
          if (js[1]) js[1].rotation.x = -k * 1.3;
          if (js[2]) js[2].rotation.x = -k * 1.0;
        });
        if (thumb.current) thumb.current.rotation.set(-0.1 - 0.3 * pose.th, 0.35 - 0.75 * pose.th, 0);
        if (thumb2.current) thumb2.current.rotation.x = -0.1 - 0.5 * pose.th;
        if (marker.current) marker.current.visible = showMarker;
      },
    }),
    [],
  );

  // x, lunghezza delle tre falangi, larghezza (indice più lungo)
  const fingers: [number, number, number, number, number][] = [
    [-0.027, 0.034, 0.028, 0.022, 0.0165],
    [-0.009, 0.036, 0.03, 0.024, 0.0165],
    [0.009, 0.033, 0.027, 0.021, 0.0165],
    [0.027, 0.028, 0.022, 0.018, 0.0165],
  ];
  const PALM_Z = -0.075;
  return (
    <>
      {/* avambraccio: manica e polsino, 1 blocco ciascuno */}
      <Box s={[0.066, 0.056, 0.42]} p={[0, 0, 0.285]} m={sleeve} />
      <Box s={[0.072, 0.062, 0.03]} p={[0, 0, 0.06]} m={cuff} />
      {/* palmo: 1 blocco */}
      <Box s={[0.072, 0.028, 0.12]} p={[0, 0, -0.015]} m={skin} />
      {fingers.map(([x, a, b, c, w], i) => (
        <group
          key={i}
          position={[x, 0, PALM_Z]}
          ref={(g) => {
            fing.current[i][0] = g;
          }}
        >
          <Box s={[w, w, a]} p={[0, 0, -a / 2]} m={skin} />
          <group
            position={[0, 0, -a]}
            ref={(g) => {
              fing.current[i][1] = g;
            }}
          >
            <Box s={[w, w, b]} p={[0, 0, -b / 2]} m={skin} />
            <group
              position={[0, 0, -b]}
              ref={(g) => {
                fing.current[i][2] = g;
              }}
            >
              <Box s={[w * 0.92, w * 0.92, c]} p={[0, 0, -c / 2]} m={skin} />
            </group>
          </group>
        </group>
      ))}
      <group ref={thumb} position={[-0.04, -0.002, -0.03]}>
        <Box s={[0.02, 0.02, 0.034]} p={[-0.006, 0, -0.017]} m={skin} />
        <group ref={thumb2} position={[-0.006, 0, -0.034]}>
          <Box s={[0.018, 0.018, 0.03]} p={[0, 0, -0.015]} m={skin} />
        </group>
      </group>
      {/* pennarello tenuto in pinza */}
      <group ref={marker} position={PINCH_LOCAL} visible={false}>
        <Box s={[0.014, 0.014, 0.13]} p={[0, 0, -0.01]} m={cuff} />
        <Box s={[0.016, 0.016, 0.03]} p={[0, 0, -0.085]} m={nib} r={[0, 0, 0]} />
        <Box s={[0.016, 0.016, 0.04]} p={[0, 0, 0.045]} m={sleeve} />
      </group>
    </>
  );
}

/* ---------- Hands ---------- */

// portablocco dritto, in basso a sinistra, un po' inclinato all'indietro e ruotato verso il centro (come nella foto di riferimento)
const REST_L = { p: [-0.22, -0.13, -0.5] as V3, r: [-0.2, 0.35, -0.08] as V3 };
// lettura: un po' più al centro e più vicino, stessa presa
const READ_L = { p: [-0.1, -0.08, -0.42] as V3, r: [-0.25, 0.12, 0] as V3 };

/**
 * Due mani 3D attaccate alla camera, disegnate in un secondo passaggio sopra la scena
 * (profondità azzerata: non entrano nei muri). La sinistra regge il portablocco appoggiato sull'avambraccio,
 * la destra punta e compie i gesti di interazione (vedi CUES).
 */
export interface BoardSpot {
  id: string;
  x: number;
  z: number;
}

export function Hands({ moving, aiming, boards, paused, role, held, piece, plug, low }: { moving: boolean; aiming: boolean; boards: BoardSpot[]; paused: boolean; role?: string; held?: NetworkMaterial; piece?: PieceInHand; plug: boolean; low: boolean }) {
  // elettricista: forbici a destra e nastro isolante a sinistra, al posto di portablocco e pennarello
  const tools = role === "elettricista";
  const snap = useRef(0);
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
  const boardsRef = useRef({ boards, paused });
  const grab = useRef({ id: null as string | null, last: null as string | null, g: 0 });
  const live = useRef({ moving, aiming, tap: 0, t: 0, walk: 0, raise: 0, low: 0, cue: newCueVal() });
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
    boardsRef.current.boards = boards;
    boardsRef.current.paused = paused;
  }, [boards, paused]);
  useEffect(
    () => () => {
      markerHeld.id = null;
    },
    [],
  );

  const holding = !!held || !!piece;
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
      nib: new MeshLambertMaterial({ color: "#c0392b" }),
    };
  }, []);
  useEffect(
    () => () => {
      mats.map.dispose();
      mats.skin.dispose();
      mats.sleeve.dispose();
      mats.cuff.dispose();
      mats.nib.dispose();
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
    const k = Math.min(1, dt * 16);
    L.walk += ((L.moving && !reduced ? 1 : 0) - L.walk) * k;
    L.raise += ((L.aiming ? 1 : 0) - L.raise) * k;
    // davanti alla parete di montaggio le mani scendono per non coprirla; la matassa resta in vista nell'angolo
    L.low += ((low ? 1 : 0) - L.low) * (reduced ? 1 : Math.min(1, dt * 10));

    const amp = reduced ? 0 : 1;
    const bob = Math.sin(L.t * 12) * L.walk;
    const breathe = Math.sin(L.t * 1.8) * 0.004 * amp * (1 - L.walk);
    // tocco: avanti e indietro con profilo triangolare
    const tapP = L.tap > 0 ? 1 - Math.abs(L.tap / (TAP_MS / 1000) - 0.5) * 2 : 0;

    // pennarello: si prende entro GRAB_D dalla lavagna (guardandola), si rimette a posto oltre RELEASE_D
    const G = grab.current;
    const cam = mainCam.position;
    const yaw = mainCam.rotation.y;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const list = boardsRef.current.boards;
    if (G.id) {
      const b = list.find((q) => q.id === G.id);
      if (!b || Math.hypot(b.x - cam.x, b.z - cam.z) > RELEASE_D) G.id = null;
    } else if (!boardsRef.current.paused) {
      let best = GRAB_D;
      for (const b of list) {
        const dx = b.x - cam.x;
        const dz = b.z - cam.z;
        const d = Math.hypot(dx, dz);
        if (d < best && (d < 0.3 || (dx * fwdX + dz * fwdZ) / d > GRAB_COS)) {
          best = d;
          G.id = b.id;
        }
      }
    }
    if (G.id) G.last = G.id;
    const gt = G.id ? 1 : 0;
    const gs = dt / GRAB_S;
    G.g = reduced ? gt : G.g < gt ? Math.min(gt, G.g + gs) : Math.max(gt, G.g - gs);
    markerHeld.id = G.g > 0.55 ? G.last : null;

    // gesto in corso (mai con prefers-reduced-motion: l'apertura è immediata)
    readCue(L.cue);
    const cue = !reduced && L.cue.kind ? L.cue : null;
    const kind = cue?.kind ?? "";
    const t = cue?.t ?? 0;
    const hasKeys = !!cue && !!CUES[kind];

    // posa di riposo della destra (con respiro, andatura, mirino)
    const rest = tmp.rest;
    rest.p[0] = 0.16;
    rest.p[1] = -0.2 + breathe + bob * 0.012 + L.raise * 0.035;
    rest.p[2] = -0.42 - (hasKeys ? 0 : tapP * 0.12);
    rest.r[0] = 0.12 + L.raise * 0.12;
    rest.r[1] = 0.3;
    rest.r[2] = -0.05 - bob * 0.02;
    rest.ib = 0;
    rest.oc = 1;
    rest.th = 0.3;
    // elettricista: presa delle forbici (indice appoggiato, medio e anulare nell'anello, pollice nell'altro); allo scatto le dita si stringono
    if (tools) {
      rest.p[0] = 0.17;
      rest.p[1] = -0.2 + breathe + bob * 0.012;
      rest.p[2] = -0.5;
      rest.r[0] = 0.1;
      rest.r[1] = 0.25;
      rest.r[2] = -0.05 - bob * 0.02;
      rest.ib = 0.95;
      rest.oc = 0.95 + tapP * 0.05;
      rest.th = 1;
    }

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
      lf.position.x -= L.low * (holding ? 0.14 : 0);
      lf.position.y -= L.low * (holding ? 0.07 : 0.22);
      heldSpot.x = lf.position.x + 0.02;
      heldSpot.y = lf.position.y + 0.04;
      lf.updateMatrixWorld(true);
    }

    // mano destra
    const out = tmp.out;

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
    } else if (G.g > 0.001) {
      sample(GRAB_KEYS, easeOut(G.g), rest, out);
    } else {
      copyPose(rest, out);
    }
    const marker = G.g > 0.55 && !tools;
    snap.current = tapP;
    cs.carry = carry;
    if (right.current) {
      right.current.position.set(out.p[0], out.p[1] - L.low * 0.22, out.p[2]);
      right.current.rotation.set(out.r[0], out.r[1], out.r[2]);
    }
    api.current?.set(out, marker);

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
        {tools || holding ? (
          <TapeHand skin={mats.skin} sleeve={mats.sleeve} cuff={mats.cuff} held={held} piece={piece} plug={plug} />
        ) : (
          <ClipboardModel state={clipState} groupRef={clip} skin={mats.skin} sleeve={mats.sleeve} cuff={mats.cuff} />
        )}
      </group>
      {!tools && !holding && <SheetFlight state={clipState} clip={clip} />}
      <group ref={right}>
        {tools ? (
          <group rotation={[0, 0, FIST_ROLL]}>
            <RightHand mats={mats} apiRef={api} />
          </group>
        ) : (
          <RightHand mats={mats} apiRef={api} />
        )}
        {tools && <ScissorsModel snap={snap} />}
      </group>
    </>,
    handScene,
  );
}

/** Mirino: puntino al centro, che su un oggetto interattivo diventa un piccolo anello giallo (le mani sono in 3D, vedi Hands). */
export function HandOverlay({ aiming }: { aiming: boolean }) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      {aiming ? (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 14, height: 14, marginLeft: -7, marginTop: -7, boxSizing: "border-box", border: "3px solid #ffd93a", borderRadius: "50%", boxShadow: "0 0 0 1px #1b1b1b, inset 0 0 0 1px #1b1b1b" }} />
      ) : (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 6, height: 6, marginLeft: -3, marginTop: -3, background: "#fff6d8", boxShadow: "0 0 0 2px #1b1b1b, 0 0 0 3px rgba(255,255,255,0.35)" }} />
      )}
    </div>
  );
}
