// Parete di montaggio (prop install-wall): componenti, materiali, cavi posati e cavo in mano. Lo stato è di chi usa la scena.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending, BackSide, Color, type Group, type InstancedMesh, type Material, Object3D, SphereGeometry, Vector3,
} from "three";
import type { NetworkData, NetworkLink, NetworkMaterial } from "../../../types/api";
import type { NetworkWork } from "../../contracts";
import { heldSpot, newAnimVal, readBreaker, reducedMotion } from "../anim";
import { noRay } from "../cantiere/parts";
import { glowTexture } from "../cantiere/siteTextures";
import { build } from "../textures";
import { xrPointer } from "../xr/xrState";
import { cableGeometry, mergeShapes, plateSheet, rounded, wallCablePoints } from "./geometry";
import { BULB, terminalZ, WATER, wallShapes } from "./parts";
import { LanLights } from "./LanLights";
import { cableMaterials, useDisposable } from "./resources";
import { cableRoutes } from "./route";
import { boardNodes, cableAimed, cableLift, controlPicker, inRoom, LEVER, PANEL_Z, PLATE_Z, plates, REEL_Y, reelX, type SceneTarget, targetPicker, terminalSpots, WALL } from "./wall";

export interface WallWork {
  puzzleId: string;
  data: NetworkData;
  solved: boolean;
  links: NetworkLink[];
  held: NetworkWork["held"];
  aim: SceneTarget | null;
  /** si può lavorare: c'è chi riceve i clic e l'impianto non è finito */
  live: boolean;
  /** a impianto finito l'interruttore ha spento la luce (solo effetto) */
  dark: boolean;
}

export const YELLOW = "#ffd93a", AZURE = "#4db4ff";

/** Cavo o tubo posato lungo punti 3D qualsiasi; i tubi hanno un gomito a ogni spigolo. */
export function LaidCable({ corners, size, material, pipe, aimed }: { corners: Vector3[]; size: number; material: Material | undefined; pipe: boolean; aimed: boolean }) {
  const elbows = useRef<InstancedMesh>(null);
  const line = useMemo(() => rounded(corners, pipe ? 0.012 : 0.03), [corners, pipe]);
  const tube = useDisposable(useMemo(() => cableGeometry(line, size / 2), [line, size]));
  const halo = useDisposable(useMemo(() => (aimed ? cableGeometry(line, size / 2 + 0.008) : null), [line, size, aimed]));
  const elbow = useDisposable(useMemo(() => (pipe ? new SphereGeometry(size * 0.66, 10, 8) : null), [pipe, size]));
  const count = corners.length;
  useEffect(() => {
    const m = elbows.current, o = new Object3D();
    if (!m) return;
    corners.forEach((p, i) => {
      o.position.copy(p);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [corners, count]);
  return (
    <>
      {/* dispose={null}: il materiale è di tutti i cavi uguali, togliere un cavo non deve liberarlo */}
      <mesh geometry={tube} material={material} dispose={null} />
      {elbow && <instancedMesh key={count} ref={elbows} args={[elbow, material, count]} frustumCulled={false} raycast={noRay} dispose={null} />}
      {halo && (
        <mesh geometry={halo} raycast={noRay}>
          <meshBasicMaterial color={YELLOW} side={BackSide} />
        </mesh>
      )}
    </>
  );
}

const SEGMENTS = 28;

const FORWARD = new Vector3(0, 0, 1);

/** Cavo ancora libero: dal morsetto (se è già fissato) alla mano, a qualsiasi distanza. out = da che parte esce dal morsetto. Il tratto in più pende e si appoggia a terra. */
export function HeldCable({ from, out: side = FORWARD, material, system }: { from: Vector3 | null; out?: Vector3; material: NetworkMaterial; system: NetworkData["system"] }) {
  const root = useRef<Group>(null);
  const cable = useRef<InstancedMesh>(null);
  const spare = useRef<Group>(null);
  const tmp = useRef({ end: new Vector3(), a: new Vector3(), b: new Vector3(), up: new Vector3(0, 1, 0), o: new Object3D() });
  const radius = Math.min(material.size, 0.045) / 2;

  useEffect(() => {
    const m = cable.current;
    if (!m) return;
    const c = [new Color(material.color), new Color(material.color2 ?? material.color)];
    for (let i = 0; i < SEGMENTS; i++) m.setColorAt(i, c[i % 2]);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [material, from]);

  useFrame(({ gl, camera }) => {
    const g = root.current;
    if (!g) return;
    const { end, a, b, up, o } = tmp.current;
    const xr = gl.xr.isPresenting;
    if (xr) end.copy(xrPointer.origin);
    else camera.localToWorld(end.set(heldSpot.x * 1.33, heldSpot.y * 1.33, heldSpot.z)); // 1.33 = tan(75/2) / tan(60/2), i due angoli di vista
    g.worldToLocal(end);
    if (spare.current) {
      spare.current.visible = xr && xrPointer.tracked;
      spare.current.position.copy(end);
    }
    const m = cable.current;
    if (!m || !from) return;
    m.visible = !xr || xrPointer.tracked;
    const sag = 0.12 + from.distanceTo(end) * 0.22;
    const point = (i: number, out: Vector3) => {
      const t = i / SEGMENTS;
      out.lerpVectors(from, end, t);
      out.addScaledVector(side, 0.12 * Math.sin(Math.PI * Math.min(1, t * 3)) * (1 - t)); // esce dal morsetto verso chi guarda
      out.y = Math.max(radius, out.y - sag * 4 * t * (1 - t));
      return out;
    };
    point(0, a);
    for (let i = 0; i < SEGMENTS; i++) {
      point(i + 1, b);
      o.position.lerpVectors(a, b, 0.5);
      o.scale.set(radius, a.distanceTo(b) * 1.06, radius);
      o.quaternion.setFromUnitVectors(up, a.subVectors(b, a).normalize());
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      a.copy(b);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={root}>
      {from && (
        <instancedMesh ref={cable} args={[undefined, undefined, SEGMENTS]} frustumCulled={false} raycast={noRay}>
          <cylinderGeometry args={[1, 1, 1, 7]} />
          <meshStandardMaterial roughness={0.6} />
        </instancedMesh>
      )}
      {/* nel visore non ci sono mani disegnate: la matassa sta sul controller */}
      <group ref={spare} visible={false}>
        <mesh raycast={noRay}>
          {system !== "water" ? <torusGeometry args={[0.05, 0.014, 6, 16]} /> : <cylinderGeometry args={[radius, radius, 0.26, 10]} />}
          <meshStandardMaterial color={material.color} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

/** Globo di una lampada, nelle coordinate del componente. dome: largo e basso, da plafoniera. */
export function Bulb({ on, dome }: { on: boolean; dome?: boolean }) {
  return (
    <group position={dome ? [0, -0.1, 0.04] : BULB}>
      <mesh scale={dome ? [2.4, 2.4, 1.1] : 1}>
        <sphereGeometry args={[0.062, 14, 10]} />
        <meshStandardMaterial color={on ? "#fff4cf" : "#b9c2c6"} emissive="#ffd98a" emissiveIntensity={on ? 1.1 : 0} roughness={0.3} />
      </mesh>
      {on && (
        <sprite position={[0, 0, 0.07]} scale={dome ? 1.3 : 0.75} raycast={noRay}>
          <spriteMaterial map={glowTexture()} color="#ffd98a" transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} fog={false} />
        </sprite>
      )}
    </group>
  );
}

/** Impianto elettrico finito: lampadine accese e spia verde sul quadro. */
function Bulbs({ data, solved, dark }: { data: NetworkData; solved: boolean; dark: boolean }) {
  return data.nodes.map((n) => {
    if (n.type === "lampada") return <group key={n.id} position={[n.x, n.y, 0]}><Bulb on={solved && !dark} /></group>;
    if (n.type === "quadro") return (
      <mesh key={n.id} position={[n.x + 0.215, n.y + 0.255, 0.024]}>
        <boxGeometry args={[0.03, 0.03, 0.018]} />
        <meshStandardMaterial color={solved ? "#4fe07d" : "#40584a"} emissive="#2fd566" emissiveIntensity={solved ? 1.4 : 0} />
      </mesh>
    );
    return null;
  });
}

/** Impianto idraulico finito: l'acqua esce dai rubinetti e riempie gli apparecchi. */
function Flow({ data }: { data: NetworkData }) {
  const map = useDisposable(useMemo(() => build("getto", 2, 1, (g, rnd) => {
    g.fillStyle = "#6fc0ef";
    g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = rnd() < 0.6 ? "#d9f1ff" : "#3f9bd6";
      g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 2, 5 + Math.floor(rnd() * 8));
    }
  }), []));
  const still = useMemo(() => reducedMotion(), []);
  const flow = useRef(map);
  useFrame((_, dt) => {
    if (!still) flow.current.offset.y = (flow.current.offset.y + Math.min(dt, 0.1) * 1.6) % 1;
  });
  return data.nodes.map((n) => {
    const water = Object.hasOwn(WATER, n.type) ? WATER[n.type] : undefined;
    if (!water) return null;
    const { jet, pool } = water;
    return (
      <group key={n.id} position={[n.x, n.y, 0]}>
        {jet && (
          <mesh position={[jet.p[0], jet.p[1] - jet.len / 2, jet.p[2]]} raycast={noRay}>
            <cylinderGeometry args={[jet.d / 2, jet.d / 2, jet.len, 10, 1, true]} />
            <meshBasicMaterial map={map} transparent opacity={0.8} />
          </mesh>
        )}
        {pool && (
          <mesh position={pool.p} raycast={noRay}>
            <boxGeometry args={pool.s} />
            <meshBasicMaterial color={pool.c} />
          </mesh>
        )}
      </group>
    );
  });
}

/** Leva sul quadro: giù finché l'impianto non è provato, su mentre si aspetta l'esito e a impianto finito. */
function Lever({ puzzleId, solved, aimed }: { puzzleId: string; solved: boolean; aimed: boolean }) {
  const handle = useRef<Group>(null);
  const anim = useRef(newAnimVal());
  useFrame(() => {
    readBreaker(puzzleId, anim.current);
    if (handle.current) handle.current.rotation.x = 0.85 - 1.7 * (solved ? 1 : anim.current.open);
  });
  return (
    <group position={[LEVER.x, LEVER.y, 0]}>
      <mesh position={[0, 0, PLATE_Z + 0.036]}>
        <boxGeometry args={[LEVER.w, LEVER.h, 0.072]} />
        <meshStandardMaterial color="#dfe3e5" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.088]}>
        <boxGeometry args={[0.05, 0.19, 0.004]} />
        <meshStandardMaterial color="#26292d" roughness={0.8} />
      </mesh>
      <group ref={handle} position={[0, 0, 0.085]}>
        <mesh position={[0, 0, 0.055]}>
          <boxGeometry args={[0.042, 0.03, 0.11]} />
          <meshStandardMaterial color="#c0392b" emissive="#c0392b" emissiveIntensity={0.35} roughness={0.5} />
        </mesh>
      </group>
      {aimed && (
        <mesh position={[0, 0, 0.05]} raycast={noRay}>
          <boxGeometry args={[LEVER.w + 0.025, LEVER.h + 0.025, 0.1]} />
          <meshBasicMaterial color={YELLOW} side={BackSide} />
        </mesh>
      )}
    </group>
  );
}

/** Segno giallo sul bersaglio puntato, azzurro sul morsetto dove il cavo è già fissato. */
export function Mark({ x, y, z, color }: { x: number; y: number; z: number; color: string }) {
  return (
    <mesh position={[x, y, z]} raycast={noRay}>
      <torusGeometry args={[0.046, 0.009, 6, 20]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

/** Apparato puntato: cornice gialla e scocca più chiara. round: raggio, a soffitto la base è un disco. */
export function DeviceGlow({ w, h, round }: { w: number; h: number; round?: number }) {
  return (
    <>
      <mesh position={[0, 0, 0.012]} raycast={noRay}>
        {round ? <circleGeometry args={[round + 0.025, 32]} /> : <planeGeometry args={[w + 0.05, h + 0.05]} />}
        <meshBasicMaterial color={YELLOW} />
      </mesh>
      <mesh position={[0, 0, round ? 0.07 : 0.13]} raycast={noRay}>
        {round ? <circleGeometry args={[round, 32]} /> : <planeGeometry args={[w, h]} />}
        <meshBasicMaterial color="#ffffff" transparent opacity={0.12} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </>
  );
}

function Work({ puzzleId, data: all, solved, links, held, aim, live, dark }: WallWork) {
  const root = useRef<Group>(null);
  const wide = inRoom(all);
  // qui solo i componenti sulla parete: gli altri li disegna RoomWork
  const data = useMemo(() => (wide ? { ...all, nodes: boardNodes(all) } : all), [all, wide]);
  const spots = useMemo(() => terminalSpots(data), [data]);
  const routes = useMemo(() => cableRoutes(all, links), [all, links]);
  const cables = useMemo(() => {
    const thick = Math.max(cableLift(all.system), ...routes.map((r) => (r.size > 0.04 ? r.size : 0)));
    const ends = ({ from, to }: NetworkLink) => [from, to].flatMap((ref) => spots.filter((t) => t.ref === ref)).map((t) => terminalZ(t.node.type));
    return routes.map((r) => ({ ...r, corners: wallCablePoints(r, thick, ends(links[r.index])) }));
  }, [all.system, routes, links, spots]);
  const materials = useDisposable(useMemo(() => cableMaterials(data.materials), [data]));
  const sheet = useDisposable(useMemo(() => plateSheet(plates(all)), [all]));

  // il Player chiede qui che cosa c'è nel punto colpito dal raggio
  useEffect(() => {
    const g = root.current?.parent;
    if (!g || !(live || (wide && solved))) return;
    const pick = live ? targetPicker(puzzleId, data, routes) : () => null, control = wide ? controlPicker(puzzleId, data, solved) : () => null;
    g.userData.pick = (p: Vector3) => control(p.x, p.y) ?? pick(p.x, p.y);
    return () => {
      delete g.userData.pick;
    };
  }, [puzzleId, data, routes, live, wide, solved]);

  const spot = (ref: string | null | undefined) => spots.find((t) => t.ref === ref);
  const from = spot(held?.from), pointed = aim && "terminal" in aim ? spot(aim.terminal) : undefined;
  const start = useMemo(() => (from ? new Vector3(from.x, from.y, terminalZ(from.node.type)) : null), [from]);
  const heldMaterial = held && data.materials.find((m) => m.id === held.material);
  const device = aim && "node" in aim ? data.nodes.find((n) => n.id === aim.node) : undefined;
  const reel = aim && "material" in aim ? data.materials.findIndex((m) => m.id === aim.material) : -1;

  return (
    <group ref={root}>
      {sheet && (
        <mesh geometry={sheet.geometry}>
          <meshBasicMaterial map={sheet.texture} color="#e9e9e9" />
        </mesh>
      )}
      {cables.map((c) => (
        <LaidCable key={`${links[c.index].from} ${links[c.index].to} ${c.material}`} corners={c.corners} size={c.size} material={materials.byId.get(c.material)}
          pipe={data.system === "water"} aimed={cableAimed(all.system, aim, links[c.index], c.index)} />
      ))}
      {data.system === "electric" && <Bulbs data={data} solved={solved} dark={dark} />}
      {data.system === "water" && solved && <Flow data={data} />}
      {data.system === "lan" && <LanLights nodes={data.nodes} links={links} materials={data.materials} held={held} solved={solved} />}
      {device && <group position={[device.x, device.y, 0]}><DeviceGlow w={device.w} h={device.h} /></group>}
      {wide && data.nodes.filter((n) => n.type === "quadro").map((n) => (
        <group key={n.id} position={[n.x, n.y, 0]}><Lever puzzleId={puzzleId} solved={solved} aimed={!!aim && "breaker" in aim} /></group>
      ))}
      {/* fissato a un componente della stanza lo disegna RoomWork */}
      {heldMaterial && (!held.from || from) && <HeldCable from={start} material={heldMaterial} system={data.system} />}
      {from && <Mark x={from.x} y={from.y} z={terminalZ(from.node.type)} color={AZURE} />}
      {pointed && pointed !== from && <Mark x={pointed.x} y={pointed.y} z={terminalZ(pointed.node.type)} color={YELLOW} />}
      {reel >= 0 && (
        <mesh position={[reelX(reel, data.materials.length), REEL_Y - 0.03, 0.09]} raycast={noRay}>
          <boxGeometry args={[Math.min(0.46, WALL.w / data.materials.length - 0.04), 0.33, 0.2]} />
          <meshBasicMaterial color={YELLOW} side={BackSide} />
        </mesh>
      )}
    </group>
  );
}

export function InstallWall({ work }: { work: WallWork | undefined }) {
  const data = work?.data;
  const body = useDisposable(useMemo(() => mergeShapes(wallShapes(data)), [data]));
  const lamps = data ? boardNodes(data).filter((n) => n.type === "lampada") : [];
  // una luce sola: prima è quella da lavoro sopra la parete, a impianto finito quella delle lampade montate
  const on = !!work?.solved && !work.dark && lamps.length > 0;
  const x = on ? lamps.reduce((s, n) => s + n.x, 0) / lamps.length : 0;
  return (
    <group position={[0, 0, PANEL_Z]}>
      <mesh geometry={body}>
        <meshStandardMaterial vertexColors roughness={0.75} />
      </mesh>
      <mesh position={[0, WALL.h - 0.008, 0.2]}>
        <boxGeometry args={[1.24, 0.008, 0.045]} />
        <meshBasicMaterial color="#fff6df" />
      </mesh>
      <pointLight position={on ? [x, lamps[0].y + BULB[1], 0.5] : [0, 1.9, 1.25]} color={on ? "#ffd9a0" : "#fff3dc"} intensity={on ? 2 : 1.6} distance={on ? 6 : 4} decay={on ? 1.6 : 1} />
      {work && <Work {...work} />}
    </group>
  );
}
