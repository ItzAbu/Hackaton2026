import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import type { XrHand } from "./xrInput";
import { xrPointer } from "./xrState";

/** Scritto dal Player a ogni frame. */
export interface XrView {
  hand: XrHand;
  /** il raggio punta qualcosa che si può usare */
  hot: boolean;
  reach: number;
}

const COLD = "#ffffff";
const HOT = "#ffd93a";
// sopra il pannello degli enigmi e le tavole (renderOrder 1000)
const MAT = { transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false } as const;

function place(o: Object3D | null, pose: XRPose | null | undefined): void {
  if (!o) return;
  o.visible = !!pose;
  if (!pose) return;
  const { position: p, orientation: q } = pose.transform;
  o.position.set(p.x, p.y, p.z);
  o.quaternion.set(q.x, q.y, q.z, q.w);
}

/** Impugnature e raggio, in coordinate del rig. Fuori dagli occluders: i raggi del gioco non li colpiscono. */
export function XrHands({ view }: { view: RefObject<XrView> }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const aim = useRef<Group>(null);
  const line = useRef<Mesh>(null);
  const dot = useRef<Mesh>(null);

  useFrame(({ gl }, _delta, frame?: XRFrame) => {
    const ref = gl.xr.getReferenceSpace();
    const session = gl.xr.getSession();
    if (!frame || !ref || !session) return;
    const v = view.current;
    const find = (h: XrHand) => Array.from(session.inputSources).find((s) => s.handedness === h);
    for (const [h, g] of [["left", left.current], ["right", right.current]] as const) {
      const space = find(h)?.gripSpace;
      place(g, space && frame.getPose(space, ref));
    }
    const src = find(v.hand);
    place(aim.current, src && frame.getPose(src.targetRaySpace, ref));
    if (!line.current || !dot.current) return;
    const len = xrPointer.hitDist ?? v.reach;
    line.current.scale.z = len;
    line.current.position.z = -len / 2;
    dot.current.position.z = -len;
    dot.current.visible = xrPointer.hitDist !== null;
    for (const m of [line.current, dot.current]) (m.material as MeshBasicMaterial).color.set(v.hot ? HOT : COLD);
  });

  const grip = (
    <>
      <mesh renderOrder={1010} frustumCulled={false}>
        <boxGeometry args={[0.035, 0.035, 0.11]} />
        <meshBasicMaterial color="#2b2f36" {...MAT} />
      </mesh>
      <mesh position={[0, 0.005, -0.06]} renderOrder={1011} frustumCulled={false}>
        <sphereGeometry args={[0.024, 12, 8]} />
        <meshBasicMaterial color="#8d97a5" {...MAT} />
      </mesh>
    </>
  );
  return (
    <>
      <group ref={left} visible={false}>{grip}</group>
      <group ref={right} visible={false}>{grip}</group>
      <group ref={aim} visible={false}>
        <mesh ref={line} renderOrder={1012} frustumCulled={false}>
          <boxGeometry args={[0.004, 0.004, 1]} />
          <meshBasicMaterial {...MAT} opacity={0.75} />
        </mesh>
        <mesh ref={dot} renderOrder={1013} frustumCulled={false}>
          <sphereGeometry args={[0.012, 12, 8]} />
          <meshBasicMaterial {...MAT} />
        </mesh>
      </group>
    </>
  );
}
