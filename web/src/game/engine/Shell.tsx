import { AdditiveBlending, DoubleSide } from "three";
import type { LayoutDef } from "./layouts";
import { SiteShell } from "./cantiere/SiteShell";
import { useCeilingTexture, usePatternTexture, usePlasterTexture } from "./textures";

export type WallName = "north" | "south" | "west" | "east";

export function wallXf(n: WallName, w: number, d: number): { pos: [number, number, number]; rot: number; len: number } {
  switch (n) {
    case "north": return { pos: [0, 0, -d / 2], rot: 0, len: w };
    case "south": return { pos: [0, 0, d / 2], rot: Math.PI, len: w };
    case "west": return { pos: [-w / 2, 0, 0], rot: Math.PI / 2, len: d };
    case "east": return { pos: [w / 2, 0, 0], rot: -Math.PI / 2, len: d };
  }
}

const WALLS: WallName[] = ["north", "south", "west", "east"];
const noRay = () => null;

function Wall({ def, name }: { def: LayoutDef; name: WallName }) {
  const { width: w, depth: d, height: h } = def;
  const xf = wallXf(name, w, d);
  const low = def.low;
  const lowH = low?.h ?? 0;
  const plaster = usePlasterTexture(def.wall, xf.len / 2, (h - lowH) / 2);
  const lowTex = usePatternTexture(low?.kind ?? "noise", low?.c1 ?? def.wall, low?.c2 ?? def.wall, xf.len / 1.2, Math.max(1, lowH / 1.2));
  const isGlass = def.glass === name;

  return (
    <group position={xf.pos} rotation={[0, xf.rot, 0]}>
      {isGlass ? (
        <>
          {/* parete a vetri: piani semitrasparenti azzurrini con montanti */}
          <mesh position={[0, h / 2, 0]} raycast={noRay}>
            <planeGeometry args={[xf.len, h]} />
            <meshBasicMaterial color="#b4d6c4" transparent opacity={0.22} depthWrite={false} side={DoubleSide} />
          </mesh>
          {[-1, -0.5, 0, 0.5, 1].map((k) => (
            <mesh key={k} position={[k * (xf.len / 2 - 0.05), h / 2, 0]} raycast={noRay}>
              <boxGeometry args={[0.08, h, 0.08]} />
              <meshStandardMaterial color="#6e767a" roughness={0.5} metalness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 1.0, 0]} raycast={noRay}>
            <boxGeometry args={[xf.len, 0.06, 0.06]} />
            <meshStandardMaterial color="#6e767a" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, -3]} raycast={noRay}>
            <planeGeometry args={[60, 30]} />
            <meshBasicMaterial color="#d4e0da" fog={false} />
          </mesh>
        </>
      ) : (
        <>
          {low && (
            <mesh position={[0, lowH / 2, 0]} raycast={noRay}>
              <planeGeometry args={[xf.len, lowH]} />
              <meshStandardMaterial color="#ffffff" map={lowTex} roughness={0.9} />
            </mesh>
          )}
          <mesh position={[0, lowH + (h - lowH) / 2, 0]} raycast={noRay}>
            <planeGeometry args={[xf.len, h - lowH]} />
            <meshStandardMaterial color="#ffffff" map={plaster} roughness={0.95} />
          </mesh>
          {/* zoccolo da 10 cm */}
          <mesh position={[0, 0.05, 0.012]} raycast={noRay}>
            <boxGeometry args={[xf.len, 0.1, 0.024]} />
            <meshStandardMaterial color={def.skirt} roughness={0.8} />
          </mesh>
          {/* fascia scura in alto, come una cornice */}
          <mesh position={[0, h - 0.025, 0.01]} raycast={noRay}>
            <boxGeometry args={[xf.len, 0.05, 0.02]} />
            <meshStandardMaterial color={def.skirt} roughness={0.8} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Pareti, pavimento, soffitto e plafoniere di un layout. Nessun elemento intercetta i raggi. */
function OfficeShell({ def }: { def: LayoutDef }) {
  const { width: w, depth: d, height: h } = def;
  const floorTex = usePatternTexture(def.floor.kind, def.floor.c1, def.floor.c2, w / def.floor.tile, d / def.floor.tile);
  const ceilTex = useCeilingTexture(def.ceil.c1, def.ceil.c2, w / def.ceil.tile, d / def.ceil.tile);
  const fx = def.fixtures;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#ffffff" map={floorTex} roughness={0.95} />
      </mesh>
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial color="#e6e6e6" map={ceilTex} />
      </mesh>
      {fx.pos.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, h - 0.03, z]}>
          <mesh raycast={noRay}>
            <boxGeometry args={[fx.size[0] + 0.2, 0.06, fx.size[1] + 0.15]} />
            <meshStandardMaterial color={fx.housing} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.032, 0]} raycast={noRay}>
            <boxGeometry args={[fx.size[0], 0.02, fx.size[1]]} />
            <meshBasicMaterial color={fx.color} />
          </mesh>
          {/* leggero alone sotto la plafoniera */}
          <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
            <planeGeometry args={[fx.size[0] + 0.7, fx.size[1] + 0.7]} />
            <meshBasicMaterial color={fx.color} transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {WALLS.map((n) => (
        <Wall key={n} def={def} name={n} />
      ))}
    </group>
  );
}

/** Sceglie il guscio: ufficio finito oppure cantiere (gioco dell'elettricista). */
export function Shell({ def }: { def: LayoutDef }) {
  return def.site ? <SiteShell def={def} /> : <OfficeShell def={def} />;
}
