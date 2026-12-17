import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { markerHeld, phase, type AnimVal } from "./anim";
import { crisp } from "./textures";

type Anim = { anim: RefObject<AnimVal> };

export const C = {
  beige: "#cdbf9c",
  ivory: "#e6dfc8",
  white: "#f1eee6",
  grey: "#8e949a",
  greyLight: "#a9aeb2",
  greyDark: "#50555b",
  dark: "#26292d",
  alu: "#b9bdc1",
  wood: "#8a6a46",
  screen: "#7fe0a0",
  amber: "#ffb84a",
  green: "#5be08a",
  leaf: "#4f8a52",
  pot: "#b3643a",
};

type V3 = [number, number, number];
type Box = { p: V3; s: V3; c: string; e?: string; ei?: number; r?: V3 };

export function B({ p, s, c, e, ei = 1, r }: Box) {
  return (
    <mesh position={p} rotation={r}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.85} metalness={0} emissive={e ?? "#000000"} emissiveIntensity={e ? ei : 0} />
    </mesh>
  );
}

/** Schermo che si accende: lampo, bagliore e scanline che scorre. La camera non si muove. */
function ScreenFx({ anim, p, w, h, delay = 0 }: Anim & { p: V3; w: number; h: number; delay?: number }) {
  const flash = useRef<Mesh>(null);
  const line = useRef<Mesh>(null);
  useFrame(() => {
    const a = anim.current;
    const f = flash.current;
    const l = line.current;
    if (!f || !l) return;
    // lo schermo si accende dopo che la mano ha premuto il tasto (delay)
    const q = a.t - delay;
    f.visible = l.visible = a.live > 0 && q > 0;
    if (!f.visible) return;
    (f.material as MeshBasicMaterial).opacity = (Math.max(0, 1 - q * 4.4) * 0.7 + 0.1) * a.live;
    (l.material as MeshBasicMaterial).opacity = 0.4 * a.live;
    l.position.y = h / 2 - ((q * 1.6) % 1) * h;
  });
  return (
    <group position={p}>
      <mesh ref={flash} visible={false}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#e6fff0" transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={line} position={[0, 0, 0.002]} visible={false}>
        <planeGeometry args={[w, h * 0.07]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Corpo del cassetto che esce dalla fronte (origine = centro del pannello frontale). */
function DrawerBody({ w, h }: { w: number; h: number }) {
  return (
    <>
      <B p={[0, 0, -0.26]} s={[w - 0.04, h - 0.04, 0.5]} c={C.greyDark} />
      <B p={[0, h / 2 - 0.03, -0.26]} s={[w - 0.12, 0.02, 0.42]} c={C.white} />
    </>
  );
}

/** Scrivania beige con monitor CRT e tastiera. Fronte verso +z. */
export function Terminal({ anim }: Anim) {
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[1.6, 0.06, 0.8]} c={C.beige} />
      <B p={[-0.72, 0.36, 0]} s={[0.06, 0.72, 0.76]} c={C.beige} />
      <B p={[0.55, 0.36, 0]} s={[0.4, 0.72, 0.76]} c={C.beige} />
      <B p={[0.55, 0.5, 0.39]} s={[0.34, 0.2, 0.02]} c={C.ivory} />
      <B p={[0.55, 0.5, 0.41]} s={[0.12, 0.03, 0.02]} c={C.greyDark} />
      <B p={[0.55, 0.2, 0.39]} s={[0.34, 0.2, 0.02]} c={C.ivory} />
      <B p={[0.55, 0.2, 0.41]} s={[0.12, 0.03, 0.02]} c={C.greyDark} />
      {/* CRT */}
      <B p={[-0.2, 0.82, -0.05]} s={[0.4, 0.08, 0.4]} c={C.ivory} />
      <B p={[-0.2, 1.17, 0]} s={[0.78, 0.62, 0.5]} c={C.ivory} />
      <B p={[-0.2, 1.12, -0.38]} s={[0.5, 0.42, 0.3]} c={C.ivory} />
      <B p={[-0.2, 1.19, 0.26]} s={[0.62, 0.46, 0.02]} c="#2b3a2f" e={C.screen} ei={0.8} />
      <B p={[-0.2, 1.19, 0.275]} s={[0.5, 0.34, 0.01]} c={C.screen} e={C.screen} ei={1} />
      <ScreenFx anim={anim} p={[-0.2, 1.19, 0.285]} w={0.5} h={0.34} delay={0.42} />
      <B p={[0.1, 0.9, 0.26]} s={[0.04, 0.04, 0.02]} c={C.green} e={C.green} />
      {/* tastiera */}
      <B p={[-0.2, 0.8, 0.28]} s={[0.6, 0.03, 0.18]} c={C.greyLight} />
    </group>
  );
}

/** Scrivania con lampada e fogli. */
export function Desk({ anim }: Anim) {
  const drawer = useRef<Group>(null);
  useFrame(() => {
    if (drawer.current) drawer.current.position.z = 0.41 + phase(anim.current, 0.4, 0.7) * 0.32;
  });
  return (
    <group>
      <B p={[0, 0.75, 0]} s={[2, 0.07, 0.9]} c={C.wood} />
      <B p={[-0.9, 0.36, 0]} s={[0.07, 0.72, 0.8]} c={C.greyDark} />
      <B p={[0.65, 0.36, 0]} s={[0.55, 0.72, 0.8]} c={C.greyLight} />
      {[0.2, 0.42, 0.62].map((y) =>
        y === 0.42 ? (
          <group key={y} ref={drawer} position={[0.65, y, 0.41]}>
            <B p={[0, 0, 0]} s={[0.5, 0.17, 0.02]} c={C.grey} />
            <B p={[0, 0, 0.02]} s={[0.14, 0.03, 0.02]} c={C.dark} />
            <DrawerBody w={0.5} h={0.17} />
          </group>
        ) : (
          <group key={y}>
            <B p={[0.65, y, 0.41]} s={[0.5, 0.17, 0.02]} c={C.grey} />
            <B p={[0.65, y, 0.43]} s={[0.14, 0.03, 0.02]} c={C.dark} />
          </group>
        ),
      )}
      {/* fogli */}
      <B p={[-0.2, 0.8, 0.1]} s={[0.4, 0.015, 0.3]} c={C.white} r={[0, 0.2, 0]} />
      <B p={[0, 0.822, 0.05]} s={[0.4, 0.015, 0.3]} c="#f6f1d8" r={[0, -0.15, 0]} />
      {/* lampada */}
      <B p={[-0.7, 0.81, -0.2]} s={[0.22, 0.04, 0.22]} c={C.dark} />
      <B p={[-0.7, 1.05, -0.2]} s={[0.04, 0.5, 0.04]} c={C.dark} />
      <B p={[-0.6, 1.3, -0.15]} s={[0.3, 0.1, 0.22]} c="#3a6b4a" r={[0, 0, -0.2]} />
      <B p={[-0.6, 1.24, -0.15]} s={[0.22, 0.02, 0.16]} c="#fff0b0" e="#ffe08a" ei={1} />
    </group>
  );
}

/** Lavagna bianca con cornice in alluminio, su cavalletto. */
export function Whiteboard({ anim, id }: Anim & { id: string }) {
  const sway = useRef<Group>(null);
  const marker = useRef<Group>(null);
  useFrame(() => {
    const a = anim.current;
    const tt = Math.max(0, a.t - 0.2); // il pennarello (in mano) tocca la lavagna
    if (sway.current) sway.current.rotation.z = a.live > 0 && tt > 0 ? Math.sin(tt * 16) * 0.012 * Math.exp(-tt * 3.5) : 0;
    // il pennarello lo prende la mano destra quando ci si avvicina e lo rimette a posto allontanandosi
    if (marker.current) marker.current.visible = markerHeld.id !== id;
  });
  return (
    <group ref={sway}>
      <B p={[0, 1.65, 0]} s={[2.6, 1.5, 0.06]} c={C.alu} />
      <B p={[0, 1.65, 0.035]} s={[2.44, 1.34, 0.02]} c="#f4f4ee" />
      <B p={[0, 0.92, 0.1]} s={[2.2, 0.05, 0.14]} c={C.alu} />
      <B p={[-1.1, 0.48, -0.05]} s={[0.07, 0.96, 0.07]} c={C.greyDark} />
      <B p={[1.1, 0.48, -0.05]} s={[0.07, 0.96, 0.07]} c={C.greyDark} />
      <B p={[-1.1, 0.04, 0.05]} s={[0.12, 0.08, 0.6]} c={C.greyDark} />
      <B p={[1.1, 0.04, 0.05]} s={[0.12, 0.08, 0.6]} c={C.greyDark} />
      {/* appunti: solo tratti colorati */}
      <B p={[-0.5, 2.0, 0.05]} s={[1.0, 0.03, 0.005]} c="#2d5fa8" />
      <B p={[-0.3, 1.8, 0.05]} s={[1.4, 0.03, 0.005]} c="#2d5fa8" />
      <B p={[0.5, 1.45, 0.05]} s={[0.8, 0.03, 0.005]} c="#b83a3a" />
      <group ref={marker} position={[0.9, 0, 0.18]}>
        <B p={[0, 0.97, 0]} s={[0.12, 0.03, 0.03]} c="#b83a3a" />
      </group>
    </group>
  );
}

/** Testo verde del terminale del rack: texture creata una sola volta (testo, quindi filtro lineare come le altre). */
function consoleTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 148;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#04140a";
    g.fillRect(0, 0, 256, 148);
    g.fillStyle = "#4dff88";
    g.font = "bold 15px 'Courier New', Courier, monospace";
    g.textBaseline = "top";
    ["SRV-01  console", "> avvio servizi... OK", "> rete .......... OK", "> disco ......... OK", "> accesso: in attesa", "> _"].forEach((l, i) => g.fillText(l, 10, 10 + i * 22));
    g.fillStyle = "rgba(0,0,0,0.25)";
    for (let y = 0; y < 148; y += 4) g.fillRect(0, y, 256, 1);
  }
  return crisp(new CanvasTexture(c));
}

const smoothstep = (x: number) => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

/** Pannelli frontali del rack (y del centro, altezza): sotto e sopra il cassetto della console. */
const RACK_PANELS: [number, number][] = [[0.2, 0.28], [0.5, 0.28], [0.8, 0.28], [1.4, 0.28], [1.7, 0.28]];
/** listelli lisci sopra e sotto la fronte del cassetto */
const RACK_PLATES: [number, number][] = [[0.97, 0.06], [1.23, 0.06]];
const DRAWER_Y = 1.1;
const DRAWER_TRAVEL = 0.4;

/** Armadio server con console estraibile a metà altezza: il cassetto scorre in avanti, lo schermo piatto si alza e si accende
 *  e le lucine lampeggiano. A riposo sta tutto dentro l'ingombro di 1 x 0.8 m. */
export function ServerRack({ active, anim }: { active: boolean } & Anim) {
  const drawer = useRef<Group>(null);
  const hinge = useRef<Group>(null);
  const leds = useRef<(Mesh | null)[]>([]);
  const face = useRef<MeshBasicMaterial>(null);
  const tex = useMemo(() => consoleTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const a = anim.current;
    const o = phase(a, 0.28, 0.58);
    if (drawer.current) drawer.current.position.z = 0.41 + o * DRAWER_TRAVEL;
    // lo schermo si ripiega prima del cassetto, nella chiusura
    const sc = smoothstep((a.t - 0.4) / 0.3) * smoothstep((a.live - 0.5) * 2);
    if (hinge.current) hinge.current.rotation.x = 1.55 - sc * 1.7;
    if (face.current) {
      const on = smoothstep((a.t - 0.6) / 0.15) * (sc > 0.9 ? 1 : 0);
      face.current.color.setScalar(on * (0.85 + 0.15 * Math.sin(a.t * 30)));
    }
    const blink = a.live > 0 && a.t > 0.2;
    leds.current.forEach((m, i) => {
      if (m) m.visible = blink && Math.sin(a.t * 26 + i * 2.3) > -0.2;
    });
  });
  return (
    <group>
      <B p={[0, 1, 0]} s={[1, 2, 0.8]} c={C.grey} />
      {RACK_PANELS.map(([y, h], i) => (
        <group key={y}>
          <B p={[0, y, 0.41]} s={[0.88, h, 0.03]} c={C.greyLight} />
          <B p={[0, y + 0.07, 0.435]} s={[0.3, 0.04, 0.02]} c={C.dark} />
          {[0.34, 0.26].map((x, k) => (
            <B
              key={x}
              p={[x, y - 0.06, 0.435]}
              s={[0.05, 0.05, 0.02]}
              c={active ? (i % 2 ? C.green : C.amber) : "#3a3f45"}
              e={active ? (i % 2 ? C.green : C.amber) : undefined}
              ei={k ? 0.6 : 1.2}
            />
          ))}
          {[0.34, 0.26].map((x, k) => (
            <mesh
              key={x}
              ref={(m) => {
                leds.current[i * 2 + k] = m;
              }}
              position={[x, y - 0.06, 0.449]}
              visible={false}
            >
              <boxGeometry args={[0.05, 0.05, 0.01]} />
              <meshBasicMaterial color={(i + k) % 3 ? C.green : C.amber} />
            </mesh>
          ))}
        </group>
      ))}
      {RACK_PLATES.map(([y, h]) => (
        <B key={y} p={[0, y, 0.41]} s={[0.88, h, 0.03]} c={C.greyLight} />
      ))}
      {/* vano del cassetto (visibile quando è aperto) */}
      <B p={[0, DRAWER_Y, 0.402]} s={[0.88, 0.2, 0.004]} c="#15181b" />
      {/* cassetto-console: origine = centro della fronte */}
      <group ref={drawer} position={[0, DRAWER_Y, 0.41]}>
        <B p={[0, 0, 0]} s={[0.88, 0.2, 0.03]} c={C.greyLight} />
        <B p={[0, -0.04, 0.03]} s={[0.3, 0.035, 0.03]} c={C.dark} />
        <B p={[0, 0.05, -0.3]} s={[0.84, 0.03, 0.56]} c={C.greyDark} />
        {/* tastiera */}
        <B p={[0, 0.077, -0.14]} s={[0.56, 0.024, 0.16]} c={C.dark} />
        <B p={[0, 0.0925, -0.14]} s={[0.5, 0.007, 0.12]} c={C.alu} />
        {/* schermo piatto: cerniera sul lato posteriore, ripiegato è sdraiato sopra la tastiera con la faccia in giù */}
        <B p={[0, 0.08, -0.27]} s={[0.4, 0.07, 0.03]} c={C.greyDark} />
        <group ref={hinge} position={[0, 0.115, -0.27]} rotation={[1.55, 0, 0]}>
          <B p={[0, 0.14, 0]} s={[0.46, 0.28, 0.02]} c={C.dark} />
          <mesh position={[0, 0.14, 0.0108]}>
            <planeGeometry args={[0.4, 0.23]} />
            <meshBasicMaterial ref={face} map={tex} color="#000000" />
          </mesh>
        </group>
      </group>
      <B p={[0, 2.02, 0]} s={[1.04, 0.05, 0.84]} c={C.greyDark} />
    </group>
  );
}

/** CRT grande su carrello. */
export function LogMonitor({ anim }: Anim) {
  return (
    <group>
      <B p={[0, 0.9, 0]} s={[1.3, 0.06, 0.9]} c={C.greyDark} />
      <B p={[0, 0.4, 0]} s={[1.3, 0.04, 0.9]} c={C.greyDark} />
      {[-0.6, 0.6].flatMap((x) => [-0.4, 0.4].map((z) => <B key={`${x}${z}`} p={[x, 0.45, z]} s={[0.05, 0.9, 0.05]} c={C.alu} />))}
      {[-0.6, 0.6].flatMap((x) => [-0.4, 0.4].map((z) => <B key={`w${x}${z}`} p={[x, 0.05, z]} s={[0.1, 0.1, 0.1]} c={C.dark} />))}
      <B p={[0, 1.55, 0]} s={[1.9, 1.3, 0.8]} c={C.ivory} />
      <B p={[0, 1.5, -0.6]} s={[1.3, 0.9, 0.5]} c={C.ivory} />
      <B p={[0, 1.57, 0.41]} s={[1.65, 1.05, 0.02]} c="#26372d" e={C.screen} ei={0.5} />
      <B p={[0, 1.57, 0.43]} s={[1.5, 0.9, 0.01]} c="#2e6b4a" e={C.screen} ei={0.55} />
      {[0.3, 0.1, -0.1, -0.3].map((y, i) => (
        <B key={y} p={[-0.3 + i * 0.04, 1.57 + y, 0.44]} s={[0.9 - i * 0.12, 0.05, 0.01]} c="#d8ffe4" e="#d8ffe4" ei={0.9} />
      ))}
      <B p={[0.8, 1.04, 0.41]} s={[0.05, 0.05, 0.02]} c={C.green} e={C.green} />
      <ScreenFx anim={anim} p={[0, 1.57, 0.45]} w={1.5} h={0.9} delay={0.42} />
    </group>
  );
}

/** Schedario grigio a 4 cassetti. */
export function Cabinet({ anim }: Anim) {
  const drawer = useRef<Group>(null);
  useFrame(() => {
    if (drawer.current) drawer.current.position.z = 0.31 + phase(anim.current, 0, 0.3) * 0.36;
  });
  return (
    <group>
      <B p={[0, 0.7, 0]} s={[0.9, 1.4, 0.6]} c={C.grey} />
      {[0.2, 0.55, 0.9, 1.25].map((y) =>
        y === 0.9 ? (
          <group key={y} ref={drawer} position={[0, y - 0.03, 0.31]}>
            <B p={[0, 0, 0]} s={[0.8, 0.3, 0.02]} c={C.greyLight} />
            <B p={[0, 0.08, 0.02]} s={[0.25, 0.04, 0.03]} c={C.dark} />
            <B p={[0, -0.07, 0.02]} s={[0.2, 0.07, 0.01]} c={C.white} />
            <DrawerBody w={0.8} h={0.3} />
          </group>
        ) : (
          <group key={y}>
            <B p={[0, y - 0.03, 0.31]} s={[0.8, 0.3, 0.02]} c={C.greyLight} />
            <B p={[0, y + 0.05, 0.33]} s={[0.25, 0.04, 0.03]} c={C.dark} />
            <B p={[0, y - 0.1, 0.33]} s={[0.2, 0.07, 0.01]} c={C.white} />
          </group>
        ),
      )}
    </group>
  );
}

export function Plant({ anim }: Partial<Anim>) {
  const leaves = useRef<Group>(null);
  useFrame(() => {
    const a = anim?.current;
    const g = leaves.current;
    if (!g || !a) return;
    const k = a.live > 0 ? Math.exp(-a.t * 1.6) * a.live : 0;
    g.rotation.z = Math.sin(a.t * 13) * 0.1 * k;
    g.rotation.x = Math.sin(a.t * 11 + 1) * 0.06 * k;
  });
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.3, 0.22, 0.5, 6]} />
        <meshStandardMaterial color={C.pot} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.03, 6]} />
        <meshStandardMaterial color="#4a3526" roughness={1} />
      </mesh>
      <group ref={leaves} position={[0, 0.5, 0]}>
        <mesh position={[0, 0.4, 0]}>
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial color={C.leaf} roughness={0.9} />
        </mesh>
        <mesh position={[0.2, 0.8, 0.05]}>
          <icosahedronGeometry args={[0.28, 1]} />
          <meshStandardMaterial color="#62a066" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

const DOOR_ANGLE = (100 * Math.PI) / 180;
const DOOR_TIME = 0.8;
const RED = "#ff4a3a";

/** Porta bianca 0.9x2.1 con stipite, maniglia e targhetta. Resta chiusa in "locked" (led rosso) e "unlocked" (led verde);
 *  in "open" ruota sui cardini (a sinistra) verso l'esterno della stanza e scopre il portale. */
export function Door({ state }: { state: "locked" | "unlocked" | "open" }) {
  const ref = useRef<Group>(null);
  const t = useRef(0);
  const open = state === "open";
  const ok = state !== "locked";
  const led = ok ? C.green : RED;
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (open) {
      const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      t.current = reduce ? 1 : Math.min(1, t.current + Math.min(dt, 0.1) / DOOR_TIME);
    } else t.current = 0;
    const k = 1 - (1 - t.current) ** 3;
    g.rotation.y = DOOR_ANGLE * k;
  });
  return (
    <group>
      {/* stipite */}
      <B p={[-0.5, 1.07, 0]} s={[0.1, 2.14, 0.2]} c="#e8e2d2" />
      <B p={[0.5, 1.07, 0]} s={[0.1, 2.14, 0.2]} c="#e8e2d2" />
      <B p={[0, 2.17, 0]} s={[1.1, 0.1, 0.2]} c="#e8e2d2" />
      <B p={[0.62, 2.0, 0.08]} s={[0.06, 0.06, 0.02]} c={led} e={led} ei={0.9} />
      {/* anta: cardine sul lato sinistro (x = -0.45) */}
      <group ref={ref} position={[-0.45, 0, 0]}>
        <group position={[0.45, 0, 0]}>
          <B p={[0, 1.05, 0]} s={[0.9, 2.1, 0.06]} c={C.white} />
          <B p={[0, 1.5, 0.035]} s={[0.66, 0.7, 0.01]} c="#e4e0d4" />
          <B p={[0, 0.6, 0.035]} s={[0.66, 0.7, 0.01]} c="#e4e0d4" />
          <B p={[0, 1.85, 0.04]} s={[0.2, 0.1, 0.01]} c={led} e={led} ei={0.8} />
          <B p={[0.34, 1.0, 0.06]} s={[0.05, 0.05, 0.06]} c={C.alu} />
          <B p={[0.3, 1.0, 0.1]} s={[0.14, 0.03, 0.03]} c={C.alu} />
          {state === "unlocked" && <pointLight position={[0.3, 1.0, 0.25]} color="#5be08a" intensity={0.5} distance={1.2} />}
        </group>
      </group>
    </group>
  );
}

export function Generic(): ReactNode {
  return <B p={[0, 0.5, 0]} s={[1, 1, 1]} c={C.grey} />;
}

/** Ombra finta: piano scuro semitrasparente sul pavimento (niente ombre dinamiche). */
export function FakeShadow({ w, d }: { w: number; d: number }) {
  return (
    <mesh position={[0, 0.047, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[w + 0.14, d + 0.14]} />
      <meshBasicMaterial color="#000000" transparent opacity={0.2} depthWrite={false} />
    </mesh>
  );
}
