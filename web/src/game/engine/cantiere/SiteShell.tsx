import { useLayoutEffect, useMemo, useRef } from "react";
import { DoubleSide, Object3D, type InstancedMesh } from "three";
import type { LayoutDef } from "../layouts";
import { wallXf, type WallName } from "../Shell";
import { usePatternTexture, usePlasterTexture } from "../textures";
import type { SiteWall } from "./layouts";
import { noRay } from "./parts";
import { useDrywallTexture, useScreedTexture, useSlabTexture } from "./siteTextures";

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

const DROP = 0.25;
const GRID = 0.6;

/** Orditura vuota del controsoffitto: profili a T ogni 60 cm nei due versi e pendini, una sola istanza GPU per stanza. */
function CeilGrid({ def }: { def: LayoutDef }) {
  const ref = useRef<InstancedMesh>(null);
  const items = useMemo(() => {
    const out: [number, number, number, number, number, number][] = []; // x, y, z, sx, sy, sz
    const yT = def.height - DROP;
    for (const [x, z, pw, pd] of def.site!.panels) {
      const nz = Math.round(pd / GRID);
      const nx = Math.round(pw / GRID);
      for (let i = 0; i <= nz; i++) out.push([x, yT, z - pd / 2 + (pd * i) / nz, pw, 0.025, 0.02]);
      for (let i = 0; i <= nx; i++) out.push([x - pw / 2 + (pw * i) / nx, yT, z, 0.02, 0.025, pd]);
      // pendini ogni 1,2 m sugli incroci
      for (let i = 0; i <= nx; i += 2) for (let j = 0; j <= nz; j += 2) out.push([x - pw / 2 + (pw * i) / nx, def.height - DROP / 2, z - pd / 2 + (pd * j) / nz, 0.008, DROP, 0.008]);
    }
    return out;
  }, [def]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    items.forEach(([x, y, z, sx, sy, sz], i) => {
      o.position.set(x, y, z);
      o.scale.set(sx, sy, sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [items]);
  return (
    <instancedMesh key={items.length} ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false} raycast={noRay}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#8d959a" roughness={0.5} metalness={0.3} />
    </instancedMesh>
  );
}

/** Canaline portacavi lungo la stanza e fascio di cavi arancioni a vista sotto il solaio. */
function CeilServices({ def }: { def: LayoutDef }) {
  const { width: w, depth: d, height: h } = def;
  const y = h - 0.14;
  const len = Math.max(1, w - 0.6);
  const metal = <meshStandardMaterial color="#9aa2a6" roughness={0.5} metalness={0.35} />;
  const tray = (z: number) => (
    <group key={z} position={[0, y, z]}>
      <mesh position={[0, -0.02, 0]} raycast={noRay}>
        <boxGeometry args={[len, 0.008, 0.22]} />
        {metal}
      </mesh>
      {[-0.11, 0.11].map((dz) => (
        <mesh key={dz} position={[0, 0, dz]} raycast={noRay}>
          <boxGeometry args={[len, 0.05, 0.008]} />
          {metal}
        </mesh>
      ))}
      <mesh position={[0, 0.002, 0]} raycast={noRay}>
        <boxGeometry args={[len, 0.016, 0.1]} />
        <meshStandardMaterial color="#2b2b2b" roughness={0.8} />
      </mesh>
    </group>
  );
  const cx = -w * 0.25;
  return (
    <group>
      {tray(-d * 0.22)}
      {d > 5 && tray(d * 0.28)}
      {[-0.025, 0.0, 0.025].map((dx, i) => (
        <mesh key={dx} position={[cx + dx, h - 0.1 - (i === 1 ? 0.03 : 0), 0]} raycast={noRay}>
          <boxGeometry args={[0.02, 0.02, d - 0.5]} />
          <meshStandardMaterial color="#e07a1a" roughness={0.7} />
        </mesh>
      ))}
    </group>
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

/** Ufficio in costruzione: pareti di cartongesso grezzo o solo montanti, massetto, controsoffitto aperto, polvere. */
export function SiteShell({ def }: { def: LayoutDef }) {
  const site = def.site!;
  const slab = useSlabTexture(def.width / 3, def.depth / 3);
  return (
    <group>
      {site.floor === "screed" ? <ScreedFloor def={def} /> : <ParquetFloor def={def} />}
      <mesh position={[0, def.height, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[def.width, def.depth]} />
        <meshStandardMaterial color="#ffffff" map={slab} roughness={1} />
      </mesh>
      <CeilGrid def={def} />
      <CeilServices def={def} />
      {NAMES.map((n, i) => (
        <SiteWallView key={n} def={def} name={n} spec={site.walls[n]} index={i} />
      ))}
    </group>
  );
}
