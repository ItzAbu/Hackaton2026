import { DoubleSide } from "three";
import type { LayoutDef } from "./layouts";
import { usePatternTexture } from "./textures";

type WallName = "north" | "south" | "west" | "east";

function wallXf(n: WallName, w: number, d: number): { pos: [number, number, number]; rot: number; len: number } {
  switch (n) {
    case "north": return { pos: [0, 0, -d / 2], rot: 0, len: w };
    case "south": return { pos: [0, 0, d / 2], rot: Math.PI, len: w };
    case "west": return { pos: [-w / 2, 0, 0], rot: Math.PI / 2, len: d };
    case "east": return { pos: [w / 2, 0, 0], rot: -Math.PI / 2, len: d };
  }
}

const WALLS: WallName[] = ["north", "south", "west", "east"];

/** Pareti, pavimento, soffitto e plafoniere di un layout. Nessun elemento intercetta i raggi. */
export function Shell({ def }: { def: LayoutDef }) {
  const { width: w, depth: d, height: h } = def;
  const floorTex = usePatternTexture(def.floor.kind, def.floor.c1, def.floor.c2, w / def.floor.tile, d / def.floor.tile);
  const ceilTex = usePatternTexture("tiles", def.ceil.c1, def.ceil.c2, w / def.ceil.tile, d / def.ceil.tile);
  const low = def.low;
  const lowTex = usePatternTexture(low?.kind ?? "noise", low?.c1 ?? def.wall, low?.c2 ?? def.wall, Math.max(w, d) / 1.2, 1);
  const noRay = () => null;
  const lowH = low?.h ?? 0;
  const fx = def.fixtures;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#ffffff" map={floorTex} />
      </mesh>
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial map={ceilTex} />
      </mesh>
      {fx.pos.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, h - 0.03, z]}>
          <mesh raycast={noRay}>
            <boxGeometry args={[fx.size[0] + 0.2, 0.06, fx.size[1] + 0.15]} />
            <meshBasicMaterial color={fx.housing} />
          </mesh>
          <mesh position={[0, -0.032, 0]} raycast={noRay}>
            <boxGeometry args={[fx.size[0], 0.02, fx.size[1]]} />
            <meshBasicMaterial color={fx.color} />
          </mesh>
        </group>
      ))}
      {WALLS.map((n) => {
        const xf = wallXf(n, w, d);
        const isGlass = def.glass === n;
        return (
          <group key={n} position={xf.pos} rotation={[0, xf.rot, 0]}>
            {isGlass ? (
              <>
                {/* parete a vetri: piani semitrasparenti azzurrini con montanti */}
                <mesh position={[0, h / 2, 0]} raycast={noRay}>
                  <planeGeometry args={[xf.len, h]} />
                  <meshBasicMaterial color="#9fd4ff" transparent opacity={0.22} depthWrite={false} side={DoubleSide} />
                </mesh>
                {[-1, -0.5, 0, 0.5, 1].map((k) => (
                  <mesh key={k} position={[k * (xf.len / 2 - 0.05), h / 2, 0]} raycast={noRay}>
                    <boxGeometry args={[0.08, h, 0.08]} />
                    <meshStandardMaterial color="#6a7480" flatShading />
                  </mesh>
                ))}
                <mesh position={[0, 1.0, 0]} raycast={noRay}>
                  <boxGeometry args={[xf.len, 0.06, 0.06]} />
                  <meshStandardMaterial color="#6a7480" flatShading />
                </mesh>
                <mesh position={[0, 0, -3]} raycast={noRay}>
                  <planeGeometry args={[60, 30]} />
                  <meshBasicMaterial color="#bfe3ff" />
                </mesh>
              </>
            ) : (
              <>
                {low && (
                  <mesh position={[0, lowH / 2, 0]} raycast={noRay}>
                    <planeGeometry args={[xf.len, lowH]} />
                    <meshStandardMaterial color="#ffffff" map={lowTex} flatShading />
                  </mesh>
                )}
                <mesh position={[0, lowH + (h - lowH) / 2, 0]} raycast={noRay}>
                  <planeGeometry args={[xf.len, h - lowH]} />
                  <meshStandardMaterial color={def.wall} flatShading />
                </mesh>
                <mesh position={[0, 0.1, 0.03]} raycast={noRay}>
                  <boxGeometry args={[xf.len, 0.2, 0.06]} />
                  <meshStandardMaterial color={def.skirt} flatShading />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}
