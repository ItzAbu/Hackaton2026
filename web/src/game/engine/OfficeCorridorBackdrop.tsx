import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, IcosahedronGeometry, MeshBasicMaterial,
  MeshLambertMaterial, PlaneGeometry, RepeatWrapping, type Group, type Texture,
} from "three";
import { reducedMotion } from "./anim";
import { pixelate } from "./textures";
import { binderRow, Boxes, type Cell } from "./ufficio/Boxes";
import { parcels } from "./ufficio/assistenzaCells";

/** Corridoio d'ufficio anni '90 per il menu pre-gioco: camera che avanza lentissima in loop. Riempie il genitore, non intercetta il mouse. */

const W = 2.8; // larghezza corridoio
const H = 2.7;
const MOD = 4; // lunghezza di un modulo
const N = 8; // moduli nell'anello (pari: le due varianti si alternano)
const RING = MOD * N;
const END_Z = -26; // parete di fondo con la finestra
const SPEED = 0.3; // m/s
const FOG = "#cdb98f";

function tex(draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, rx: number, ry: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  let a = 12345;
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  if (g) draw(g, rnd);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(rx, ry);
  return pixelate(t);
}

function speckle(g: CanvasRenderingContext2D, rnd: () => number, n: number, light: string, dark: string) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < 0.5 ? dark : light;
    g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 1);
  }
}

/** office = sviluppatore; archive = contabile (linoleum verde, scaffali di faldoni); support = assistenza clienti (moquette blu, scaffali di pacchi) */
type Look = "office" | "archive" | "support";
/** pavimento e pareti: fondo, macchie chiare, macchie scure */
const LOOKS: Record<Look, { floor: [string, string, string]; wall: [string, string, string]; doors: [string, string][] }> = {
  office: { floor: ["#6a3b3f", "#7b4a4e", "#57302f"], wall: ["#e6d9b4", "#efe4c4", "#d9cba3"], doors: [["#7a5a3a", "#5d6f5a"], ["#6b4f35", "#7a6a8a"]] },
  archive: { floor: ["#5f6f66", "#6f8077", "#515f57"], wall: ["#dfe0d2", "#e9eadf", "#d0d2c2"], doors: [["#8a6a46", "#8a6a46"], ["#8a6a46", "#8a6a46"]] },
  support: { floor: ["#48587c", "#56678d", "#3c4a6a"], wall: ["#d5e0da", "#e2eae4", "#c5d2cb"], doors: [["#2f7f7a", "#c9694a"], ["#c9694a", "#2f7f7a"]] },
};

function useAssets(look: Look) {
  const a = useMemo(() => {
    const { floor: fl, wall: wl } = LOOKS[look];
    const geo = {
      box: new BoxGeometry(1, 1, 1),
      plane: new PlaneGeometry(1, 1),
      pot: new CylinderGeometry(0.22, 0.16, 0.4, 6),
      leaf: new IcosahedronGeometry(0.3, 0),
    };
    // texture scorrevoli: pavimento (moquette), pareti (intonaco crema), controsoffitto
    const floor = tex((g, r) => {
      g.fillStyle = fl[0];
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 150, fl[1], fl[2]);
    }, W / 1.2, 60 / 1.2);
    const wallL = tex((g, r) => {
      g.fillStyle = wl[0];
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 40, wl[1], wl[2]);
    }, 60 / 2, 1);
    const wallR = wallL.clone();
    wallR.needsUpdate = true;
    const ceil = tex((g, r) => {
      g.fillStyle = "#e4dcc6";
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 60, "#ece5d2", "#cfc6ac");
      g.fillStyle = "#bdb399";
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
    }, W / 0.6, 60 / 0.6);
    const mats = new Map<string, MeshLambertMaterial>();
    const lam = (c: string) => {
      let m = mats.get(c);
      if (!m) {
        m = new MeshLambertMaterial({ color: c });
        mats.set(c, m);
      }
      return m;
    };
    return {
      geo,
      floor,
      wallL,
      wallR,
      ceil,
      lam,
      mats,
      floorM: new MeshLambertMaterial({ map: floor }),
      wallLM: new MeshLambertMaterial({ map: wallL }),
      wallRM: new MeshLambertMaterial({ map: wallR }),
      ceilM: new MeshBasicMaterial({ map: ceil, color: "#e8e0cc" }),
      lightM: new MeshBasicMaterial({ color: "#fff0c0" }),
      glowM: new MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false }),
      winM: new MeshBasicMaterial({ color: "#fffdf0", fog: false }),
      haloM: new MeshBasicMaterial({ color: "#fff6d0", fog: false, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    };
  }, [look]);
  useEffect(
    () => () => {
      Object.values(a.geo).forEach((g) => g.dispose());
      [a.floor, a.wallL, a.wallR, a.ceil].forEach((t: Texture) => t.dispose());
      a.mats.forEach((m) => m.dispose());
      [a.floorM, a.wallLM, a.wallRM, a.ceilM, a.lightM, a.glowM, a.winM, a.haloM].forEach((m) => m.dispose());
    },
    [a],
  );
  return a;
}
type Assets = ReturnType<typeof useAssets>;

type V3 = [number, number, number];
function Bx({ a, p, s, c }: { a: Assets; p: V3; s: V3; c: string }) {
  return <mesh geometry={a.geo.box} material={a.lam(c)} position={p} scale={s} />;
}

/** Porta con stipite, maniglia e targhetta vuota. side: -1 parete sinistra, +1 destra. z locale (centro porta). */
function OfficeDoor({ a, side, z, color }: { a: Assets; side: -1 | 1; z: number; color: string }) {
  const x = side * (W / 2);
  const f = -side * 0.03; // verso l'interno del corridoio
  return (
    <group position={[x, 0, z]}>
      <Bx a={a} p={[f, 1.08, 0]} s={[0.06, 2.16, 1.08]} c="#5a4630" />
      <Bx a={a} p={[f * 2, 1.04, 0]} s={[0.05, 2.06, 0.92]} c={color} />
      <Bx a={a} p={[f * 3.4, 1.0, 0.36]} s={[0.07, 0.04, 0.12]} c="#c9c4b4" />
      {/* targhetta senza testo accanto alla porta */}
      <Bx a={a} p={[f * 1.2, 1.55, 0.78]} s={[0.02, 0.1, 0.22]} c="#d8d2c0" />
    </group>
  );
}

function FilingCabinet({ a, side, z }: { a: Assets; side: -1 | 1; z: number }) {
  const x = side * (W / 2 - 0.3);
  const fx = -side * 0.31;
  return (
    <group position={[x, 0, z]}>
      <Bx a={a} p={[0, 0.7, 0]} s={[0.6, 1.4, 0.5]} c="#8e949a" />
      {[0.25, 0.6, 0.95, 1.25].map((y) => (
        <group key={y}>
          <Bx a={a} p={[fx, y, 0]} s={[0.01, 0.015, 0.46]} c="#3b4045" />
          <Bx a={a} p={[fx * 1.05, y + 0.12, 0]} s={[0.02, 0.03, 0.2]} c="#2b2f33" />
        </group>
      ))}
    </group>
  );
}

function Plant({ a, side, z }: { a: Assets; side: -1 | 1; z: number }) {
  return (
    <group position={[side * (W / 2 - 0.35), 0, z]}>
      <mesh geometry={a.geo.pot} material={a.lam("#b3643a")} position={[0, 0.2, 0]} />
      <mesh geometry={a.geo.leaf} material={a.lam("#4f8a52")} position={[0, 0.7, 0]} scale={[1.2, 1.5, 1.2]} />
      <mesh geometry={a.geo.leaf} material={a.lam("#62a066")} position={[0.1, 1.15, 0.05]} />
    </group>
  );
}

const BINDER_SHELF: Cell[] = [
  ...[-0.64, 0.64].map((x): Cell => [x, 0.98, 0, 0.04, 1.96, 0.32, "#6a6f6c"]),
  ...[0.08, 0.54, 1.0, 1.46, 1.94].map((y): Cell => [0, y, 0, 1.24, 0.03, 0.32, "#7d827f"]),
  ...[0.08, 0.54, 1.0, 1.46].flatMap((y, r) => binderRow(-0.62, 0.62, y + 0.015, 0.14, r + 1)),
];
const PARCEL_SHELF = parcels(1.32, 1.96, 0.32, { metal: "#46586a", top: "#c9a878", accent: "#e07b28" });

/** Un modulo di 4 m: due plafoniere, due porte (una per lato), un mobile e una pianta. Origine = estremità vicina, il modulo va verso -z. */
function Module({ a, variant, look }: { a: Assets; variant: 0 | 1; look: Look }) {
  const doorCols = LOOKS[look].doors[variant];
  return (
    <group>
      {[-1, -3].map((z) => (
        <group key={z} position={[0, H, z]}>
          <Bx a={a} p={[0, -0.03, 0]} s={[0.5, 0.06, 1.3]} c="#cfc6ae" />
          <mesh geometry={a.geo.box} material={a.lightM} position={[0, -0.07, 0]} scale={[0.36, 0.02, 1.16]} />
          <mesh geometry={a.geo.plane} material={a.glowM} position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.3, 2.2, 1]} />
        </group>
      ))}
      <OfficeDoor a={a} side={-1} z={-1} color={doorCols[0]} />
      <OfficeDoor a={a} side={1} z={-3} color={doorCols[1]} />
      {variant === 0 ? (
        <>
          <FilingCabinet a={a} side={-1} z={-3} />
          {look === "archive" && <group position={[W / 2 - 0.17, 0, -1.2]} rotation={[0, -Math.PI / 2, 0]}><Boxes cells={BINDER_SHELF} /></group>}
          {look === "support" && <group position={[W / 2 - 0.03, 0.98, -1.2]} rotation={[0, -Math.PI / 2, 0]}><Boxes cells={PARCEL_SHELF} /></group>}
          {look === "office" && <Plant a={a} side={1} z={-1} />}
        </>
      ) : (
        <>
          <FilingCabinet a={a} side={1} z={-1} />
          <Plant a={a} side={-1} z={-3} />
        </>
      )}
    </group>
  );
}

/** Le texture scorrono nel verso opposto all'avanzamento (un offset di 1 = una piastrella intera). */
function scrollTextures(a: Assets, ds: number) {
  a.floor.offset.y += ds / 1.2;
  a.wallL.offset.x += ds / 2;
  a.wallR.offset.x -= ds / 2;
  a.ceil.offset.y -= ds / 0.6;
}

function Scene({ still, look }: { still: boolean; look: Look }) {
  const a = useAssets(look);
  const mods = useRef<(Group | null)[]>([]);
  const dist = useRef(0);

  useFrame(({ camera, clock }, delta) => {
    const t = clock.elapsedTime;
    if (!still) {
      dist.current = (dist.current + Math.min(delta, 0.1) * SPEED) % RING;
      // dondolio leggero, come un passo lento
      camera.position.set(Math.sin(t * 0.45) * 0.03, 1.62 + Math.sin(t * 1.1) * 0.012, 0);
      camera.rotation.set(Math.sin(t * 0.37) * 0.004, Math.sin(t * 0.21) * 0.012, Math.sin(t * 0.3) * 0.003);
      scrollTextures(a, Math.min(delta, 0.1) * SPEED);
    }
    // i moduli scorrono verso la camera e rientrano in fondo all'anello
    mods.current.forEach((g, i) => {
      if (!g) return;
      let z = -i * MOD + dist.current;
      if (z > MOD) z -= RING;
      g.position.z = z;
      g.visible = z - MOD > END_Z - 0.5;
    });
  });

  const L = 60;
  return (
    <>
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 4, 22]} />
      <ambientLight color="#ffe3b0" intensity={1.15} />
      <hemisphereLight args={["#fff1cf", "#6a4a3a", 0.5]} />
      {/* pavimento, soffitto, pareti: un piano lungo ciascuno, con texture che scorre */}
      <mesh geometry={a.geo.plane} material={a.floorM} position={[0, 0, END_Z + L / 2 - 4]} rotation={[-Math.PI / 2, 0, 0]} scale={[W, L, 1]} />
      <mesh geometry={a.geo.plane} material={a.ceilM} position={[0, H, END_Z + L / 2 - 4]} rotation={[Math.PI / 2, 0, 0]} scale={[W, L, 1]} />
      <mesh geometry={a.geo.plane} material={a.wallLM} position={[-W / 2, H / 2, END_Z + L / 2 - 4]} rotation={[0, Math.PI / 2, 0]} scale={[L, H, 1]} />
      <mesh geometry={a.geo.plane} material={a.wallRM} position={[W / 2, H / 2, END_Z + L / 2 - 4]} rotation={[0, -Math.PI / 2, 0]} scale={[L, H, 1]} />
      {/* zoccoli e fascia scura sulle pareti */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Bx a={a} p={[s * (W / 2 - 0.015), 0.06, END_Z + L / 2 - 4]} s={[0.03, 0.12, L]} c="#5a3a26" />
          <Bx a={a} p={[s * (W / 2 - 0.01), 0.9, END_Z + L / 2 - 4]} s={[0.02, 0.05, L]} c="#8a6a46" />
        </group>
      ))}
      {Array.from({ length: N }, (_, i) => (
        <group key={i} ref={(g) => { mods.current[i] = g; }}>
          <Module a={a} variant={(i % 2) as 0 | 1} look={look} />
        </group>
      ))}
      {/* parete di fondo con finestra luminosa */}
      <group position={[0, 0, END_Z]}>
        <Bx a={a} p={[0, H / 2, 0]} s={[W, H, 0.1]} c="#e6d9b4" />
        <mesh geometry={a.geo.plane} material={a.winM} position={[0, 1.5, 0.06]} scale={[2.0, 1.7, 1]} />
        <mesh geometry={a.geo.plane} material={a.haloM} position={[0, 1.5, 0.07]} scale={[2.6, 2.3, 1]} />
        <Bx a={a} p={[0, 1.5, 0.08]} s={[0.04, 1.7, 0.02]} c="#bfb49a" />
        <Bx a={a} p={[0, 1.5, 0.08]} s={[2.0, 0.04, 0.02]} c="#bfb49a" />
      </group>
    </>
  );
}

export function OfficeCorridorBackdrop({ look = "office" }: { look?: Look }) {
  const still = useMemo(() => reducedMotion(), []);
  return (
    <div style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      <Canvas
        style={{ pointerEvents: "none" }}
        dpr={0.75}
        frameloop={still ? "demand" : "always"}
        gl={{ antialias: false, powerPreference: "low-power" }}
        camera={{ position: [0, 1.62, 0], fov: 58, near: 0.1, far: 40, rotation: [0, 0, 0] }}
      >
        <Scene still={still} look={look} />
      </Canvas>
    </div>
  );
}
