import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, DoubleSide, Quaternion, Vector3, type Material } from "three";
import { lamps } from "./RoomLights";
import { glowTexture } from "./siteTextures";

type V3 = [number, number, number];

export const noRay = () => null;

/** Asta (parallelepipedo sottile) tra due punti: gambe di treppiedi, diagonali, scale. */
export function Bar({ from, to, w = 0.04, t, c, metal = 0.15 }: { from: V3; to: V3; w?: number; t?: number; c: string; metal?: number }) {
  const a = new Vector3(...from);
  const d = new Vector3(...to).sub(a);
  const len = d.length();
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize());
  const m = a.clone().addScaledVector(d, 0.5);
  return (
    <mesh position={[m.x, m.y, m.z]} quaternion={q}>
      <boxGeometry args={[w, len, t ?? w]} />
      <meshStandardMaterial color={c} roughness={0.6} metalness={metal} />
    </mesh>
  );
}

/** Opacità che segue le luci della stanza: a luci spente aloni e pozze spariscono. */
function useLampOpacity<T extends Material>(opacity: number) {
  const ref = useRef<T>(null);
  useFrame(() => {
    if (ref.current) ref.current.opacity = opacity * lamps.k;
  });
  return ref;
}

/** Alone additivo che guarda sempre la camera (nessuna luce vera: solo un bagliore). */
export function Glow({ p, size, color, opacity = 0.6 }: { p: V3; size: number; color: string; opacity?: number }) {
  const mat = useLampOpacity(opacity);
  return (
    <sprite position={p} scale={[size, size, 1]} raycast={noRay}>
      <spriteMaterial ref={mat} map={glowTexture()} color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} fog={false} />
    </sprite>
  );
}

/** Piano orizzontale chiaro sul pavimento sotto una lampada (finta pozza di luce). */
export function Pool({ p, r, color, opacity = 0.16 }: { p: V3; r: number; color: string; opacity?: number }) {
  const mat = useLampOpacity(opacity);
  return (
    <mesh position={p} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
      <circleGeometry args={[r, 16]} />
      <meshBasicMaterial ref={mat} color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}
