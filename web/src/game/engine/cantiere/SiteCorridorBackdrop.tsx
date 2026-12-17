import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, MeshBasicMaterial, MeshLambertMaterial,
  PlaneGeometry, type Group, type Texture,
} from "three";
import { reducedMotion } from "../anim";
import { pixelate } from "../textures";
import { useDrywallTexture, useHazardTexture, useScreedTexture } from "./siteTextures";

/** Corridoio di cantiere per lo sfondo del gioco dell'elettricista (pre-gioco e passaggi tra stanze): camera che avanza lentissima in loop. Riempie il genitore, non intercetta il mouse. */

const W = 2.8; // larghezza corridoio
const H = 2.7;
const L = 60;
const MOD = 4; // lunghezza di un modulo
const N = 8; // moduli nell'anello (pari: le due varianti si alternano)
const RING = MOD * N;
const END_Z = -26; // parete di fondo con il telo di plastica luminoso
const SPEED = 0.3; // m/s
const FOG = "#a59d8c";

type Side = -1 | 1; // -1 parete sinistra, +1 destra

/** Texture 32x32 a pixel (filtro Nearest) disegnata a codice: cartelli. */
function signTexture(draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  if (g) draw(g);
  return pixelate(new CanvasTexture(c));
}

function useAssets() {
  const a = useMemo(() => {
    const geo = {
      box: new BoxGeometry(1, 1, 1),
      plane: new PlaneGeometry(1, 1),
      cyl: new CylinderGeometry(1, 1, 1, 10),
      cable: new CylinderGeometry(0.018, 0.018, 1, 5),
    };
    // cartello "tensione": triangolo giallo con bordo nero e punto esclamativo
    const warn = signTexture((g) => {
      g.fillStyle = "#f2c200";
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = "#1d1a14";
      g.fillRect(0, 0, 32, 2);
      g.fillRect(0, 30, 32, 2);
      g.fillRect(0, 0, 2, 32);
      g.fillRect(30, 0, 2, 32);
      g.fillRect(14, 7, 4, 14);
      g.fillRect(14, 24, 4, 4);
    });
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
      warn,
      lam,
      mats,
      ceilM: new MeshLambertMaterial({ color: "#2c2925" }), // soffitto aperto, scuro
      lightM: new MeshBasicMaterial({ color: "#ffd21f" }), // faro acceso
      glowM: new MeshBasicMaterial({ color: "#ffc83a", transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false }),
      warnM: new MeshBasicMaterial({ map: warn }),
      winM: new MeshBasicMaterial({ color: "#fff4d6", fog: false }), // telo di plastica illuminato in fondo
      haloM: new MeshBasicMaterial({ color: "#ffe9b0", fog: false, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    };
  }, []);
  useEffect(
    () => () => {
      Object.values(a.geo).forEach((g) => g.dispose());
      a.warn.dispose();
      a.mats.forEach((m) => m.dispose());
      [a.ceilM, a.lightM, a.glowM, a.warnM, a.winM, a.haloM].forEach((m) => m.dispose());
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

/** Quadro elettrico al posto della porta: armadio grigio con sportello, maniglia e cartello. */
function Quadro({ a, s, z }: { a: Assets; s: Side; z: number }) {
  const f = -s; // verso l'interno del corridoio
  return (
    <group position={[s * (W / 2 - 0.02), 0, z]}>
      <Bx a={a} p={[f * 0.05, 1.15, 0]} s={[0.1, 1.5, 0.9]} c="#8b9197" />
      <Bx a={a} p={[f * 0.11, 1.15, 0]} s={[0.02, 1.3, 0.76]} c="#c5cacf" />
      <Bx a={a} p={[f * 0.13, 0.95, 0.28]} s={[0.03, 0.12, 0.05]} c="#f2c200" />
      <mesh geometry={a.geo.plane} material={a.warnM} position={[f * 0.13, 1.6, 0]} rotation={[0, -s * (Math.PI / 2), 0]} scale={[0.3, 0.3, 1]} />
    </group>
  );
}

/** Scala a libro appoggiata alla parete: due montanti, pioli. */
function Ladder({ a, s, z }: { a: Assets; s: Side; z: number }) {
  return (
    <group position={[s * (W / 2 - 0.35), 0, z]} rotation={[0, 0, -s * 0.12]}>
      {[-0.2, 0.2].map((k) => (
        <Bx key={k} a={a} p={[0, 1.1, k]} s={[0.04, 2.2, 0.04]} c="#c3c9cf" />
      ))}
      {[0.3, 0.7, 1.1, 1.5, 1.9].map((y) => (
        <Bx key={y} a={a} p={[0, y, 0]} s={[0.03, 0.03, 0.4]} c="#c3c9cf" />
      ))}
    </group>
  );
}

/** Bobina di cavo arancione, con asse orizzontale verso la camera. */
function Reel({ a, s, z }: { a: Assets; s: Side; z: number }) {
  return (
    <group position={[s * (W / 2 - 0.4), 0, z]}>
      <mesh geometry={a.geo.cyl} material={a.lam("#e0701a")} position={[0, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.33, 0.3, 0.33]} />
      <mesh geometry={a.geo.cyl} material={a.lam("#3b3f44")} position={[0, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.12, 0.34, 0.12]} />
    </group>
  );
}

/** Tre gradini di cantiere che salgono verso la parete. */
function Stairs({ a, s, z }: { a: Assets; s: Side; z: number }) {
  return (
    <group position={[0, 0, z]}>
      {[0, 1, 2].map((k) => {
        const h = 0.25 * (k + 1);
        return <Bx key={k} a={a} p={[s * (W / 2 - 0.1 - 0.25 * (2 - k)), h / 2, 0]} s={[0.25, h, 0.8]} c="#9aa0a6" />;
      })}
    </group>
  );
}

/** Faro da cantiere giallo appeso al travetto del soffitto aperto. */
function Floodlight({ a, z }: { a: Assets; z: number }) {
  return (
    <group position={[0, H - 0.2, z]}>
      <Bx a={a} p={[0, 0, 0]} s={[0.34, 0.2, 0.22]} c="#2b2e33" />
      <mesh geometry={a.geo.plane} material={a.lightM} position={[0, -0.11, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.3, 0.16, 1]} />
      <mesh geometry={a.geo.plane} material={a.glowM} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.4, 1.4, 1]} />
    </group>
  );
}

/** Un modulo di 4 m: travetto e cavi sul soffitto, due fari, due quadri elettrici, montanti a vista, un oggetto per lato. Origine = estremità vicina, il modulo va verso -z. */
function Module({ a, variant, tapeM }: { a: Assets; variant: 0 | 1; tapeM: MeshBasicMaterial }) {
  return (
    <group>
      {/* travetto in vista e cavo arancione che attraversa il soffitto */}
      <Bx a={a} p={[0, H - 0.1, -2]} s={[W, 0.1, 0.12]} c="#6f6a62" />
      <mesh geometry={a.geo.cable} material={a.lam("#ff7a1a")} position={[0, H - 0.2, -1.8]} rotation={[0, 0, Math.PI / 2]} scale={[1, W, 1]} />
      {[-1, -3].map((z) => (
        <Floodlight key={z} a={a} z={z} />
      ))}
      {/* montanti metallici a vista sulle due pareti */}
      {([-1, 1] as Side[]).flatMap((s) =>
        [-0.4, -1.1, -1.8, -2.5, -3.2, -3.9].map((z) => (
          <Bx key={`${s}${z}`} a={a} p={[s * (W / 2 - 0.03), H / 2, z]} s={[0.05, H, 0.05]} c="#a3a9b0" />
        )),
      )}
      <Quadro a={a} s={-1} z={-1} />
      <Quadro a={a} s={1} z={-3} />
      <mesh geometry={a.geo.plane} material={a.warnM} position={[-W / 2 + 0.01, 2.0, -2]} rotation={[0, Math.PI / 2, 0]} scale={[0.32, 0.32, 1]} />
      {variant === 0 ? (
        <>
          <Ladder a={a} s={-1} z={-3} />
          <Reel a={a} s={1} z={-1} />
        </>
      ) : (
        <>
          <Reel a={a} s={-1} z={-3} />
          <Stairs a={a} s={1} z={-1} />
          {/* nastro bianco-rosso a terra, attraversa il corridoio */}
          <mesh geometry={a.geo.plane} material={tapeM} position={[0, 0.012, -2]} rotation={[-Math.PI / 2, 0, 0]} scale={[W, 0.14, 1]} />
        </>
      )}
    </group>
  );
}

/** Le texture scorrono nel verso opposto all'avanzamento (un offset di 1 = una tessera intera). */
function scrollTextures(t: { floor: Texture; wallL: Texture; wallR: Texture }, ds: number) {
  t.floor.offset.y += ds / 2;
  t.wallL.offset.x += ds / 1.2;
  t.wallR.offset.x -= ds / 1.2;
}

function Scene({ still }: { still: boolean }) {
  const a = useAssets();
  const mods = useRef<(Group | null)[]>([]);
  const dist = useRef(0);
  // texture di cantiere: massetto a terra, cartongesso alle pareti (una istanza per parete, perché scorrono separate)
  const floorT = useScreedTexture("#8f8c86", "#75716a", W / 2, L / 2);
  const wallLT = useDrywallTexture("#d8d2c3", "#b3ad9d", L / 1.2, 1);
  const wallRT = useDrywallTexture("#d8d2c3", "#b3ad9d", L / 1.2, 1);
  const hazard = useHazardTexture(W / 0.6);
  const floorM = useMemo(() => new MeshLambertMaterial({ map: floorT }), [floorT]);
  const wallLM = useMemo(() => new MeshLambertMaterial({ map: wallLT }), [wallLT]);
  const wallRM = useMemo(() => new MeshLambertMaterial({ map: wallRT }), [wallRT]);
  const tapeM = useMemo(() => new MeshBasicMaterial({ map: hazard }), [hazard]);
  useEffect(
    () => () => {
      floorM.dispose();
      wallLM.dispose();
      wallRM.dispose();
      tapeM.dispose();
    },
    [floorM, wallLM, wallRM, tapeM],
  );

  useFrame(({ camera, clock }, delta) => {
    const t = clock.elapsedTime;
    if (!still) {
      const step = Math.min(delta, 0.1) * SPEED;
      dist.current = (dist.current + step) % RING;
      // dondolio leggero, come un passo lento
      camera.position.set(Math.sin(t * 0.45) * 0.03, 1.62 + Math.sin(t * 1.1) * 0.012, 0);
      camera.rotation.set(Math.sin(t * 0.37) * 0.004, Math.sin(t * 0.21) * 0.012, Math.sin(t * 0.3) * 0.003);
      scrollTextures({ floor: floorT, wallL: wallLT, wallR: wallRT }, step);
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

  return (
    <>
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 4, 22]} />
      <ambientLight color="#ffe6c4" intensity={1.05} />
      <hemisphereLight args={["#f4eee0", "#4a4640", 0.45]} />
      {/* pavimento, soffitto aperto, pareti: un piano lungo ciascuno, con texture che scorre */}
      <mesh geometry={a.geo.plane} material={floorM} position={[0, 0, END_Z + L / 2 - 4]} rotation={[-Math.PI / 2, 0, 0]} scale={[W, L, 1]} />
      <mesh geometry={a.geo.plane} material={a.ceilM} position={[0, H, END_Z + L / 2 - 4]} rotation={[Math.PI / 2, 0, 0]} scale={[W, L, 1]} />
      <mesh geometry={a.geo.plane} material={wallLM} position={[-W / 2, H / 2, END_Z + L / 2 - 4]} rotation={[0, Math.PI / 2, 0]} scale={[L, H, 1]} />
      <mesh geometry={a.geo.plane} material={wallRM} position={[W / 2, H / 2, END_Z + L / 2 - 4]} rotation={[0, -Math.PI / 2, 0]} scale={[L, H, 1]} />
      {Array.from({ length: N }, (_, i) => (
        <group key={i} ref={(g) => { mods.current[i] = g; }}>
          <Module a={a} variant={(i % 2) as 0 | 1} tapeM={tapeM} />
        </group>
      ))}
      {/* parete di fondo: cartongesso grezzo con telo di plastica illuminato */}
      <group position={[0, 0, END_Z]}>
        <Bx a={a} p={[0, H / 2, 0]} s={[W, H, 0.1]} c="#8f8a80" />
        <mesh geometry={a.geo.plane} material={a.winM} position={[0, 1.2, 0.06]} scale={[1.6, 2.0, 1]} />
        <mesh geometry={a.geo.plane} material={a.haloM} position={[0, 1.2, 0.07]} scale={[2.2, 2.6, 1]} />
        <Bx a={a} p={[0, 1.2, 0.08]} s={[0.06, 2.1, 0.02]} c="#c8a46a" />
        <Bx a={a} p={[0, 1.2, 0.08]} s={[1.6, 0.06, 0.02]} c="#c8a46a" />
      </group>
    </>
  );
}

export function SiteCorridorBackdrop() {
  const still = useMemo(() => reducedMotion(), []);
  return (
    <div style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      <Canvas
        style={{ pointerEvents: "none" }}
        dpr={Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 1.5)}
        frameloop={still ? "demand" : "always"}
        gl={{ antialias: true, powerPreference: "low-power" }}
        camera={{ position: [0, 1.62, 0], fov: 58, near: 0.1, far: 40, rotation: [0, 0, 0] }}
      >
        <Scene still={still} />
      </Canvas>
    </div>
  );
}
