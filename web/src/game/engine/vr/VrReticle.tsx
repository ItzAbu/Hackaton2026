import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, MeshBasicMaterial, PlaneGeometry, Vector3 } from "three";
import { onVrChange, vrState } from "./vrState";

const DIST = 1.5; // m davanti alla camera
const OUTER = 0.05; // lato del bordo nero
const INNER = 0.035; // lato del quadratino bianco

const geoOuter = new PlaneGeometry(OUTER, OUTER);
const geoInner = new PlaneGeometry(INNER, INNER);
const matBlack = new MeshBasicMaterial({ color: "#000000", depthTest: false, fog: false });
const matWhite = new MeshBasicMaterial({ color: "#ffffff", depthTest: false, fog: false });

function Reticle() {
  const camera = useThree((s) => s.camera);
  const group = useRef<Group>(null);
  const dir = useRef(new Vector3());

  // segue la camera ogni frame (priorità 0: prima del rendering stereo)
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    camera.getWorldDirection(dir.current);
    g.position.copy(camera.position).addScaledVector(dir.current, DIST);
    g.quaternion.copy(camera.quaternion);
  });

  return (
    <group ref={group} renderOrder={999}>
      <mesh geometry={geoOuter} material={matBlack} renderOrder={999} />
      <mesh geometry={geoInner} material={matWhite} position={[0, 0, 0.001]} renderOrder={1000} />
    </group>
  );
}

/** Mirino 3D fisso al centro dello sguardo, visibile solo in VR. */
export function VrReticle() {
  const [on, setOn] = useState(vrState.active);
  useEffect(() => onVrChange(() => setOn(vrState.active)), []);
  return on ? <Reticle /> : null;
}
