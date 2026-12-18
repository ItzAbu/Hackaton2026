import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { StereoCamera, type PerspectiveCamera } from "three";
import { onVrChange, vrState } from "./vrState";

/** Vista stereo a due metà dello schermo (una per occhio). Solo mentre la modalità VR è attiva. */
function StereoPass() {
  const stereo = useMemo(() => {
    const s = new StereoCamera();
    s.eyeSep = 0.064;
    s.aspect = 0.5; // ogni occhio occupa metà larghezza
    return s;
  }, []);

  // priorità 1: R3F smette di disegnare da solo e il rendering lo facciamo qui
  useFrame((state) => {
    const { gl, scene, camera, size } = state;
    const cam = camera as PerspectiveCamera;
    cam.updateMatrixWorld();
    stereo.update(cam);

    const w = size.width;
    const h = size.height;
    const half = Math.floor(w / 2);
    gl.setScissorTest(true);
    gl.setViewport(0, 0, half, h);
    gl.setScissor(0, 0, half, h);
    gl.render(scene, stereo.cameraL);
    gl.setViewport(half, 0, w - half, h);
    gl.setScissor(half, 0, w - half, h);
    gl.render(scene, stereo.cameraR);
    gl.setScissorTest(false);
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
  }, 1);

  return null;
}

/** Monta la vista stereo solo quando vrState.active è vero; altrimenti non fa nulla (rendering normale). */
export function VrRenderer() {
  const [on, setOn] = useState(vrState.active);
  useEffect(() => onVrChange(() => setOn(vrState.active)), []);
  return on ? <StereoPass /> : null;
}
