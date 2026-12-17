import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, Group, Mesh, MeshLambertMaterial, Quaternion, Vector3, type Texture } from "three";
import { nowSeconds, reducedMotion, sheetQueue } from "./anim";
import { crisp, pixelate } from "./textures";

const W = 0.11;
const H = 0.15;
const SHEET_W = 0.095;
const SHEET_H = 0.13;
const MAX_STACK = 5;
/** polso (sistema del braccio: z verso il gomito) e inclinazione del polso verso l'alto/camera (rad) */
const WRIST: [number, number, number] = [0, 0.015, 0.045];
const TILT = 0.8;
/** faccia posteriore della tavoletta davanti al palmo (z del polso) e quota del suo bordo inferiore */
const BZ = 0.021;
const Y0 = 0;
// distanze reali tra i piani (>= 2 mm): niente z-fighting tra tavoletta, foglio di base e fogli impilati
const PAPER_Z = 0.0085;
const SLOT_Z0 = 0.0115;
const SLOT_DZ = 0.0025;
const slotZ = (i: number) => SLOT_Z0 + i * SLOT_DZ;
const TYPEWRITER = "'Courier New', Courier, monospace";

/** Fogli posati sul clipboard (condiviso tra modello e volo). */
export interface ClipState {
  landed: Texture[];
  version: number;
  /** avanzamento del trasporto del foglio (scritto dalle mani): -1 nessuno, 0..1 in volo, 1 posato */
  carry: number;
  /** posizione del foglio in volo (spazio della scena delle mani) */
  sheetPos: Vector3;
  /** 0..1: quanto il foglio è vicino al portablocco (serve per l'orientamento) */
  sheetE: number;
}
export const newClipState = (): ClipState => ({ landed: [], version: 0, carry: -1, sheetPos: new Vector3(), sheetE: 0 });

/** Centro (mondo) del prossimo posto libero sulla pila di fogli. */
export function slotTarget(state: ClipState, g: Group, out: Vector3) {
  g.updateWorldMatrix(true, false);
  const idx = Math.min(state.landed.length, MAX_STACK - 1);
  return g.localToWorld(out.set(0, -0.002, slotZ(idx) + 0.001));
}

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
  const c = canvas(128, 160);
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f2efe2";
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = "#b9c4d6";
    for (let y = 32; y < 160; y += 16) g.fillRect(8, y, 112, 2);
  }
  return crisp(new CanvasTexture(c));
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
  const c = canvas(256, 320);
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f4f1e4";
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = "#b9c4d6";
    for (let y = 104; y < 312; y += 20) g.fillRect(16, y, 224, 2);
    g.fillStyle = "#d9a0a0";
    g.fillRect(36, 0, 2, 320);
    g.fillStyle = "#23221f";
    g.font = `bold 26px ${TYPEWRITER}`;
    g.textBaseline = "top";
    wrap(g, title.toUpperCase(), 216).forEach((l, i) => g.fillText(l, 24, 20 + i * 30));
    g.fillStyle = "#6b6a63";
    g.fillRect(24, 92, 120, 2);
  }
  // creata una volta sola e mai più aggiornata: niente needsUpdate nel ciclo di rendering
  return crisp(new CanvasTexture(c));
}

/** Modello del portablocco (figlio del gruppo della mano sinistra): tavoletta, molla, fogli. */
export function ClipboardModel({
  state,
  groupRef,
  skin,
}: {
  state: ClipState;
  groupRef: RefObject<Group | null>;
  skin?: MeshLambertMaterial;
}) {
  const slots = useRef<(Mesh | null)[]>([]);
  const applied = useRef(-1);
  const res = useMemo(() => {
    const wood = woodTexture();
    const ruled = ruledTexture();
    return {
      wood,
      ruled,
      board: new MeshLambertMaterial({ map: wood }),
      paper: new MeshLambertMaterial({ map: ruled, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      metal: new MeshLambertMaterial({ color: "#aeb4ba" }),
      // ogni foglio ha un offset di profondità proprio, crescente con la posizione nella pila
      slotMats: Array.from(
        { length: MAX_STACK },
        (_, i) =>
          new MeshLambertMaterial({
            color: "#f4f1e4", polygonOffset: true, polygonOffsetFactor: -(i + 2), polygonOffsetUnits: -(i + 2),
          }),
      ),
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
    // sistema "polso": origine al polso, y lungo la mano (verso le dita), z = normale della tavoletta (verso chi guarda).
    // Il polso è piegato verso l'alto di TILT: la tavoletta poggia sopra l'avambraccio, inclinata verso la camera.
    <group position={WRIST} rotation={[-Math.PI / 2 + TILT, 0, 0]}>
      {skin && <ClipHand skin={skin} />}
      <group ref={groupRef} position={[0, H / 2 - Y0, BZ + 0.006]}>
        <mesh material={res.board}>
          <boxGeometry args={[W, H, 0.012]} />
        </mesh>
        <mesh position={[0, 0, PAPER_Z]} material={res.paper} renderOrder={1}>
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
            renderOrder={i + 2}
            visible={false}
          >
            <planeGeometry args={[SHEET_W - 0.006, SHEET_H - 0.012]} />
          </mesh>
        ))}
        {/* molla */}
        <mesh position={[0, H / 2 - 0.014, 0.014]} material={res.metal}>
          <boxGeometry args={[0.065, 0.022, 0.016]} />
        </mesh>
      </group>
    </group>
  );
}

/** Mano sinistra: polso e palmo dietro la tavoletta; le dita sono in catena col palmo, salgono oltre il bordo superiore
 *  (con gioco) e si piegano davanti. Ogni falange parte dalla fine della precedente. */
function ClipHand({ skin }: { skin: MeshLambertMaterial }) {
  const top = H - Y0;
  const palmEnd = top - 0.03;
  const joint = top + 0.012 - palmEnd;
  // x, falange 2, falange 3, spessore
  const fingers: [number, number, number, number][] = [
    [-0.027, 0.05, 0.03, 0.0175],
    [-0.009, 0.056, 0.032, 0.0175],
    [0.009, 0.052, 0.03, 0.017],
    [0.027, 0.045, 0.026, 0.015],
  ];
  return (
    <>
      <mesh position={[0, 0.0225, 0]} material={skin}>
        <boxGeometry args={[0.06, 0.045, 0.028]} />
      </mesh>
      <mesh position={[0, (0.045 + palmEnd) / 2, 0]} material={skin}>
        <boxGeometry args={[0.08, palmEnd - 0.045, 0.03]} />
      </mesh>
      {fingers.map(([x, l2, l3, w]) => (
        <group key={x} position={[x, palmEnd, 0]}>
          <mesh position={[0, joint / 2, 0]} material={skin}>
            <boxGeometry args={[w, joint, w]} />
          </mesh>
          <group position={[0, joint, 0]} rotation={[1.5, 0, 0]}>
            <mesh position={[0, l2 / 2 - w / 2, 0]} material={skin}>
              <boxGeometry args={[w, l2 + w, w]} />
            </mesh>
            <group position={[0, l2, 0]} rotation={[0.95, 0, 0]}>
              <mesh position={[0, l3 / 2, 0]} material={skin}>
                <boxGeometry args={[w * 0.9, l3, w * 0.9]} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </>
  );
}

function pushLanded(state: ClipState, tex: Texture) {
  state.landed.push(tex);
  if (state.landed.length > MAX_STACK) state.landed.shift()?.dispose();
  state.version++;
}

/** Il foglio preso dalla mano destra: segue il punto di pinza (scritto da Hands) fino al portablocco, poi si posa in cima alla pila. Va nella scena delle mani. */
export function SheetFlight({ state, clip }: { state: ClipState; clip: RefObject<Group | null> }) {
  const mesh = useRef<Mesh>(null);
  const cur = useRef<Texture | null>(null);
  const tmpRef = useRef({ a: new Vector3(), q0: new Quaternion(), q1: new Quaternion() });
  const [reduced] = useState(() => reducedMotion());

  useEffect(() => {
    sheetQueue.length = 0;
    const s = state;
    return () => {
      sheetQueue.length = 0;
      s.landed.forEach((t) => t.dispose());
      s.landed.length = 0;
      s.version++;
      cur.current?.dispose();
      cur.current = null;
    };
  }, [state]);

  useFrame(() => {
    const m = mesh.current;
    const g = clip.current;
    if (!m || !g) return;
    const now = nowSeconds();
    const ready = sheetQueue.length > 0 && sheetQueue[0].start <= now;
    // senza animazioni il foglio si posa subito
    if (reduced) {
      if (ready) {
        const job = sheetQueue.shift();
        if (job) pushLanded(state, makeSheetTexture(job.title));
      }
      m.visible = false;
      return;
    }
    const cp = state.carry;
    if (!cur.current && cp >= 0 && ready) {
      const job = sheetQueue.shift();
      if (job) {
        const tex = makeSheetTexture(job.title);
        if (cp >= 1) pushLanded(state, tex);
        else {
          cur.current = tex;
          const mm = m.material as MeshLambertMaterial;
          mm.map = tex;
          mm.needsUpdate = true;
        }
      }
    }
    const tex = cur.current;
    if (!tex) {
      m.visible = false;
      return;
    }
    if (cp >= 1 || cp < 0) {
      // arrivato (o gesto interrotto): il foglio resta sulla pila
      pushLanded(state, tex);
      cur.current = null;
      m.visible = false;
      return;
    }
    const tmp = tmpRef.current;
    const e = state.sheetE;
    m.position.copy(state.sheetPos);
    tmp.q0.setFromAxisAngle(tmp.a.set(1, 0, 0), -0.25);
    g.getWorldQuaternion(tmp.q1);
    m.quaternion.copy(tmp.q0).slerp(tmp.q1, e);
    m.scale.setScalar(0.55 + 0.45 * e);
    m.visible = true;
  });

  return (
    <mesh ref={mesh} visible={false} renderOrder={MAX_STACK + 3}>
      <planeGeometry args={[SHEET_W - 0.006, SHEET_H - 0.012]} />
      <meshLambertMaterial color="#f4f1e4" side={DoubleSide} />
    </mesh>
  );
}
