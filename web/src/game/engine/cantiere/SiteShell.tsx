import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, Object3D, type Group, type InstancedMesh, type MeshBasicMaterial } from "three";
import type { LayoutDef } from "../layouts";
import { wallXf, type WallName } from "../Shell";
import { useCeilingTexture, usePatternTexture, usePlasterTexture } from "../textures";
import type { SiteWall } from "./layouts";
import { lamps } from "./RoomLights";
import { noRay } from "./parts";
import { useDrywallTexture, useScreedTexture } from "./siteTextures";

const SLOT = 1.2;
const NAMES: WallName[] = ["north", "south", "west", "east"];
const TINTS = ["#ffffff", "#f3efe6", "#e6e0d4", "#fbf8f0"];

/** Fila di montanti metallici (una sola istanza GPU). */
function StudRow({ xs, h }: { xs: number[]; h: number }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    xs.forEach((x, i) => {
      o.position.set(x, h / 2, -0.05);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [xs, h]);
  return (
    <instancedMesh key={xs.length} ref={ref} args={[undefined, undefined, xs.length]} frustumCulled={false} raycast={noRay}>
      <boxGeometry args={[0.05, h - 0.08, 0.08]} />
      <meshStandardMaterial color="#a4acb0" roughness={0.55} metalness={0.2} />
    </instancedMesh>
  );
}

/** Tratto di parete senza cartongesso: guide a terra e a soffitto, montanti ogni 60 cm, traversa e qualche cavo. */
function Frame({ x0, x1, h, seed }: { x0: number; x1: number; h: number; seed: number }) {
  const len = x1 - x0;
  const xs = useMemo(() => {
    const out: number[] = [];
    for (let x = x0; x < x1 - 0.05; x += 0.6) out.push(x + 0.03);
    out.push(x1 - 0.03);
    return out;
  }, [x0, x1]);
  const c = (x0 + x1) / 2;
  const metal = <meshStandardMaterial color="#a4acb0" roughness={0.55} metalness={0.2} />;
  return (
    <group>
      <StudRow xs={xs} h={h} />
      {[0.02, h - 0.02].map((y) => (
        <mesh key={y} position={[c, y, -0.05]} raycast={noRay}>
          <boxGeometry args={[len, 0.04, 0.09]} />
          {metal}
        </mesh>
      ))}
      <mesh position={[c, 1.2, -0.05]} raycast={noRay}>
        <boxGeometry args={[len, 0.03, 0.06]} />
        {metal}
      </mesh>
      <mesh position={[c, 0.9 + (seed % 3) * 0.1, -0.02]} raycast={noRay}>
        <boxGeometry args={[len, 0.014, 0.014]} />
        <meshStandardMaterial color="#202020" roughness={0.7} />
      </mesh>
      <mesh position={[c, 1.65, -0.03]} raycast={noRay}>
        <boxGeometry args={[len, 0.022, 0.022]} />
        <meshStandardMaterial color="#e07a1a" roughness={0.7} />
      </mesh>
    </group>
  );
}

function SiteWallView({ def, name, spec, index }: { def: LayoutDef; name: WallName; spec: SiteWall; index: number }) {
  const site = def.site!;
  const h = def.height;
  const xf = wallXf(name, def.width, def.depth);
  const len = xf.len;
  const n = Math.max(1, Math.ceil(len / SLOT - 1e-6));
  const painted = spec.style === "painted";
  const paintH = painted ? Math.min(spec.paintH ?? 1.5, h) : 0;
  const rough = h - paintH;
  const tex = useDrywallTexture(site.sheet[0], site.sheet[1], 1, Math.max(0.05, rough / 2.4));
  const plaster = usePlasterTexture(spec.paint ?? def.wall, len / 2, Math.max(0.5, paintH / 2));
  const holes = useMemo(() => new Set(spec.style === "studs" ? Array.from({ length: n }, (_, i) => i) : (spec.holes ?? [])), [spec, n]);

  // gruppi di campate vuote consecutive
  const runs = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      if (!holes.has(i)) continue;
      const last = out[out.length - 1];
      if (last && last[1] === i - 1) last[1] = i;
      else out.push([i, i]);
    }
    return out;
  }, [holes, n]);

  const slotW = (i: number) => (i < n - 1 ? SLOT : len - SLOT * (n - 1));
  const slotX = (i: number) => -len / 2 + SLOT * i + slotW(i) / 2;

  return (
    <group position={xf.pos} rotation={[0, xf.rot, 0]}>
      {runs.length > 0 && (
        <mesh position={[0, h / 2, -0.12]} raycast={noRay}>
          <planeGeometry args={[len, h]} />
          <meshStandardMaterial color="#5a5953" roughness={1} />
        </mesh>
      )}
      {runs.map(([a, b], k) => (
        <Frame key={a} x0={-len / 2 + SLOT * a} x1={Math.min(len / 2, -len / 2 + SLOT * (b + 1))} h={h} seed={index * 3 + k} />
      ))}
      {rough > 0.01 &&
        Array.from({ length: n }, (_, i) =>
          holes.has(i) ? null : (
            <mesh key={i} position={[slotX(i), paintH + rough / 2, 0]} raycast={noRay}>
              <planeGeometry args={[slotW(i), rough]} />
              <meshStandardMaterial color={TINTS[(i * 7 + index * 3) % 4]} map={tex} roughness={0.95} />
            </mesh>
          ),
        )}
      {painted && paintH > 0 && (
        <>
          <mesh position={[0, paintH / 2, 0.002]} raycast={noRay}>
            <planeGeometry args={[len, paintH]} />
            <meshStandardMaterial color="#ffffff" map={plaster} roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.05, 0.014]} raycast={noRay}>
            <boxGeometry args={[len, 0.1, 0.024]} />
            <meshStandardMaterial color={def.skirt} roughness={0.8} />
          </mesh>
          {paintH < h - 0.05 && (
            <mesh position={[0, paintH + 0.02, 0.006]} raycast={noRay}>
              <boxGeometry args={[len, 0.04, 0.008]} />
              <meshStandardMaterial color="#7fa8d8" roughness={0.8} />
            </mesh>
          )}
        </>
      )}
      {spec.sheet && (
        <mesh position={[0, h / 2, 0.08]} raycast={noRay}>
          <planeGeometry args={[len, h]} />
          <meshStandardMaterial color="#dfe9ee" transparent opacity={0.26} side={DoubleSide} depthWrite={false} roughness={0.4} />
        </mesh>
      )}
    </group>
  );
}

function CeilPanel({ def, rect }: { def: LayoutDef; rect: [number, number, number, number] }) {
  const [x, z, pw, pd] = rect;
  const tex = useCeilingTexture(def.ceil.c1, def.ceil.c2, pw / def.ceil.tile, pd / def.ceil.tile);
  const mat = useRef<MeshBasicMaterial>(null);
  // il pannello si scurisce con le luci spente (lamps.k: 1 accese, 0 spente)
  useFrame(() => mat.current?.color.setScalar(0.4 + 0.5 * lamps.k));
  return (
    <mesh position={[x, def.height - 0.02, z]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
      <planeGeometry args={[pw, pd]} />
      <meshBasicMaterial ref={mat} color="#e6e6e6" map={tex} />
    </mesh>
  );
}

function ScreedFloor({ def }: { def: LayoutDef }) {
  const tex = useScreedTexture(def.floor.c1, def.floor.c2, def.width / def.floor.tile, def.depth / def.floor.tile);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
      <planeGeometry args={[def.width, def.depth]} />
      <meshStandardMaterial color="#ffffff" map={tex} roughness={0.95} />
    </mesh>
  );
}

function ParquetFloor({ def }: { def: LayoutDef }) {
  const tex = usePatternTexture(def.floor.kind, def.floor.c1, def.floor.c2, def.width / def.floor.tile, def.depth / def.floor.tile);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
      <planeGeometry args={[def.width, def.depth]} />
      <meshStandardMaterial color="#ffffff" map={tex} roughness={0.8} />
    </mesh>
  );
}

/** Pulviscolo: poche decine di puntini che galleggiano piano (un solo draw call). */
function Dust({ def, count }: { def: LayoutDef; count: number }) {
  const ref = useRef<Group>(null);
  const geo = useMemo(() => {
    let a = 12345;
    const rnd = () => {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      return a / 4294967296;
    };
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * def.width * 0.95;
      pos[i * 3 + 1] = 0.3 + rnd() * (def.height - 0.5);
      pos[i * 3 + 2] = (rnd() - 0.5) * def.depth * 0.95;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    return g;
  }, [def.width, def.depth, def.height, count]);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.position.y = Math.sin(t * 0.15) * 0.08;
    g.position.x = Math.sin(t * 0.07) * 0.1;
    g.rotation.y = Math.sin(t * 0.05) * 0.03;
  });
  return (
    <group ref={ref}>
      <points geometry={geo} raycast={noRay} frustumCulled={false}>
        <pointsMaterial color="#fff3d6" size={0.035} transparent opacity={0.4} depthWrite={false} sizeAttenuation />
      </points>
    </group>
  );
}

/** Ufficio in costruzione: pareti di cartongesso grezzo o solo montanti, massetto, controsoffitto aperto, polvere. */
export function SiteShell({ def }: { def: LayoutDef }) {
  const site = def.site!;
  return (
    <group>
      {site.floor === "screed" ? <ScreedFloor def={def} /> : <ParquetFloor def={def} />}
      <mesh position={[0, def.height, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[def.width, def.depth]} />
        <meshStandardMaterial color={site.slab} roughness={1} />
      </mesh>
      {site.panels.map((r) => (
        <CeilPanel key={r.join(",")} def={def} rect={r} />
      ))}
      {NAMES.map((n, i) => (
        <SiteWallView key={n} def={def} name={n} spec={site.walls[n]} index={i} />
      ))}
      <Dust def={def} count={site.dust} />
    </group>
  );
}
