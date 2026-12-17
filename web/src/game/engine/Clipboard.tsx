import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture, DoubleSide, Group, Mesh, MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3, type Texture,
} from "three";
import { nowSeconds, reducedMotion, sheetQueue } from "./anim";
import { pixelate } from "./textures";

const W = 0.17;
const H = 0.23;
const SHEET_W = 0.145;
const SHEET_H = 0.2;
const MAX_STACK = 5;
const FLIGHT_S = 0.5;
const SLOT_Z0 = 0.0075;
const SLOT_DZ = 0.0022;
const slotZ = (i: number) => SLOT_Z0 + i * SLOT_DZ;
const TYPEWRITER = "'Courier New', Courier, monospace";

/** Fogli posati sul clipboard (condiviso tra modello e volo). */
export interface ClipState {
  landed: Texture[];
  version: number;
}
export const newClipState = (): ClipState => ({ landed: [], version: 0 });

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Legno 32x32 con venature, filtro Nearest. */
function woodTexture() {
  const c = canvas(32, 32);
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#8a5a2b";
    g.fillRect(0, 0, 32, 32);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 32; y++) {
      if (rnd() < 0.45) {
        g.fillStyle = rnd() < 0.5 ? "#7a4e24" : "#99663a";
        g.fillRect(0, y, 32, 1);
      }
    }
    for (let i = 0; i < 24; i++) {
      g.fillStyle = "#6f451f";
      g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 3, 1);
    }
  }
  return pixelate(new CanvasTexture(c));
}

/** Foglio con righe, senza testo (il foglio di base sulla tavoletta). */
function ruledTexture() {
  const c = canvas(32, 40);
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f2efe2";
    g.fillRect(0, 0, 32, 40);
    g.fillStyle = "#b9c4d6";
    for (let y = 8; y < 40; y += 4) g.fillRect(2, y, 28, 1);
  }
  return pixelate(new CanvasTexture(c));
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    const test = cur ? `${cur} ${word}` : word;
    if (cur && g.measureText(test).width > maxW) {
      lines.push(cur);
      cur = word;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

/** Foglio con righe e titolo a macchina da scrivere in alto. */
export function makeSheetTexture(title: string) {
  const c = canvas(128, 160);
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f4f1e4";
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = "#b9c4d6";
    for (let y = 52; y < 156; y += 10) g.fillRect(8, y, 112, 1);
    g.fillStyle = "#d9a0a0";
    g.fillRect(18, 0, 1, 160);
    g.fillStyle = "#23221f";
    g.font = `bold 13px ${TYPEWRITER}`;
    g.textBaseline = "top";
    wrap(g, title.toUpperCase(), 108).forEach((l, i) => g.fillText(l, 12, 10 + i * 15));
    g.fillStyle = "#6b6a63";
    g.fillRect(12, 46, 60, 1);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Modello del portablocco (figlio del gruppo della mano sinistra): tavoletta, molla, fogli. */
export function ClipboardModel({ state, groupRef }: { state: ClipState; groupRef: RefObject<Group | null> }) {
  const slots = useRef<(Mesh | null)[]>([]);
  const applied = useRef(-1);
  const res = useMemo(() => {
    const wood = woodTexture();
    const ruled = ruledTexture();
    return {
      wood,
      ruled,
      board: new MeshLambertMaterial({ map: wood }),
      paper: new MeshLambertMaterial({ map: ruled }),
      metal: new MeshLambertMaterial({ color: "#aeb4ba" }),
      slotMats: Array.from({ length: MAX_STACK }, () => new MeshLambertMaterial({ color: "#f4f1e4" })),
    };
  }, []);
  useEffect(
    () => () => {
      res.wood.dispose();
      res.ruled.dispose();
      res.board.dispose();
      res.paper.dispose();
      res.metal.dispose();
      res.slotMats.forEach((m) => m.dispose());
    },
    [res],
  );

  useFrame(() => {
    if (applied.current === state.version) return;
    applied.current = state.version;
    for (let i = 0; i < MAX_STACK; i++) {
      const m = slots.current[i];
      const tex = state.landed[i];
      if (!m) continue;
      m.visible = !!tex;
      if (tex) {
        const mm = m.material as MeshLambertMaterial;
        mm.map = tex;
        mm.needsUpdate = true;
      }
    }
  });

  return (
    // inclinato verso la camera: la parte alta si allontana, il lato destro si gira verso chi guarda
    <group ref={groupRef} position={[0.02, 0.1, -0.14]} rotation={[-0.3, 0.5, 0.02]}>
      <mesh material={res.board}>
        <boxGeometry args={[W, H, 0.012]} />
      </mesh>
      <mesh position={[0, 0, 0.0065]} material={res.paper}>
        <planeGeometry args={[SHEET_W, SHEET_H]} />
      </mesh>
      {Array.from({ length: MAX_STACK }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            slots.current[i] = m;
          }}
          position={[(i - 2) * 0.002, -0.002, slotZ(i)]}
          rotation={[0, 0, (i - 2) * 0.012]}
          material={res.slotMats[i]}
          visible={false}
        >
          <planeGeometry args={[SHEET_W - 0.006, SHEET_H - 0.012]} />
        </mesh>
      ))}
      {/* molla */}
      <mesh position={[0, H / 2 - 0.012, 0.012]} material={res.metal}>
        <boxGeometry args={[0.09, 0.03, 0.016]} />
      </mesh>
      <mesh position={[0, H / 2 + 0.012, 0.012]} material={res.metal}>
        <boxGeometry args={[0.03, 0.016, 0.01]} />
      </mesh>
    </group>
  );
}

function pushLanded(state: ClipState, tex: Texture) {
  state.landed.push(tex);
  if (state.landed.length > MAX_STACK) state.landed.shift()?.dispose();
  state.version++;
}

interface Flight {
  t0: number;
  tex: CanvasTexture;
}

/** Il foglio che esce dal cassetto, vola fino al clipboard e si posa in cima alla pila. Va nella scena delle mani. */
export function SheetFlight({ state, clip }: { state: ClipState; clip: RefObject<Group | null> }) {
  const mesh = useRef<Mesh>(null);
  const cur = useRef<Flight | null>(null);
  const tmpRef = useRef({ a: new Vector3(), b: new Vector3(), q0: new Quaternion(), q1: new Quaternion() });
  const [reduced] = useState(() => reducedMotion());

  useEffect(() => {
    sheetQueue.length = 0;
    const s = state;
    return () => {
      sheetQueue.length = 0;
      s.landed.forEach((t) => t.dispose());
      s.landed.length = 0;
      s.version++;
      cur.current?.tex.dispose();
    };
  }, [state]);


  useFrame(() => {
    const now = nowSeconds();
    if (!cur.current && sheetQueue.length && sheetQueue[0].start <= now) {
      const job = sheetQueue.shift();
      if (job) {
        cur.current = { t0: now, tex: makeSheetTexture(job.title) };
        const mm = mesh.current?.material as MeshLambertMaterial | undefined;
        if (mm) {
          mm.map = cur.current.tex;
          mm.needsUpdate = true;
        }
      }
    }
    const tmp = tmpRef.current;
    const f = cur.current;
    const m = mesh.current;
    const g = clip.current;
    if (!f || !m || !g) return;
    const p = reduced ? 1 : Math.min(1, (now - f.t0) / FLIGHT_S);
    if (p >= 1) {
      pushLanded(state, f.tex);
      cur.current = null;
      m.visible = false;
      return;
    }
    const e = p * p * (3 - 2 * p);
    const idx = Math.min(state.landed.length, MAX_STACK - 1);
    g.localToWorld(tmp.b.set(0, -0.002, slotZ(idx) + 0.001));
    tmp.a.set(0, 0.0, -0.5).lerp(tmp.b, e);
    tmp.a.y += Math.sin(Math.PI * e) * 0.07; // curva
    m.position.copy(tmp.a);
    tmp.q0.setFromAxisAngle(tmp.b.set(1, 0, 0), -0.25);
    g.getWorldQuaternion(tmp.q1);
    m.quaternion.copy(tmp.q0).slerp(tmp.q1, e);
    m.scale.setScalar(0.35 + 0.65 * e);
    m.visible = true;
  });

  return (
    <mesh ref={mesh} visible={false}>
      <planeGeometry args={[SHEET_W - 0.006, SHEET_H - 0.012]} />
      <meshLambertMaterial color="#f4f1e4" side={DoubleSide} />
    </mesh>
  );
}
