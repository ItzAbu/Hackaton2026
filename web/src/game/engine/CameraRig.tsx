import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { RoomProp } from "../../types/api";

export const OVERVIEW_POS = new Vector3(0, 2.4, 5.9);
export const OVERVIEW_LOOK = new Vector3(0, 0.9, -2);

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Camera a clic: vista d'insieme fissa, oppure davanti alla prop in focus (lerp morbido ~0.6 s). */
export function CameraRig({
  focused,
  onViewChange,
}: {
  focused: RoomProp | null;
  onViewChange?: (x: number, z: number) => void;
}) {
  const camera = useThree((s) => s.camera);
  const cbRef = useRef(onViewChange);
  useEffect(() => {
    cbRef.current = onViewChange;
  }, [onViewChange]);
  const targetPos = useRef(OVERVIEW_POS.clone());
  const targetLook = useRef(OVERVIEW_LOOK.clone());
  const look = useRef(OVERVIEW_LOOK.clone());
  const moving = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    if (focused) {
      const [x, , z] = focused.position;
      const r = focused.rotationY ?? 0;
      const dx = Math.sin(r);
      const dz = Math.cos(r);
      const dist = focused.type === "door" ? 4.2 : 3.4;
      targetPos.current.set(x + dx * dist, 2.1, z + dz * dist);
      targetLook.current.set(x, 1.2, z);
    } else {
      targetPos.current.copy(OVERVIEW_POS);
      targetLook.current.copy(OVERVIEW_LOOK);
    }
    if (reduced()) {
      camera.position.copy(targetPos.current);
      look.current.copy(targetLook.current);
      camera.lookAt(look.current);
      moving.current = false;
      if (!first.current) cbRef.current?.(targetLook.current.x, targetLook.current.z);
    } else {
      moving.current = !first.current;
    }
    if (first.current) {
      camera.position.copy(targetPos.current);
      look.current.copy(targetLook.current);
      camera.lookAt(look.current);
      first.current = false;
    }
  }, [focused, camera]);

  useFrame((_, dt) => {
    if (!moving.current) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 8); // assestamento ~0.6 s
    camera.position.lerp(targetPos.current, k);
    look.current.lerp(targetLook.current, k);
    camera.lookAt(look.current);
    if (camera.position.distanceTo(targetPos.current) < 0.02 && look.current.distanceTo(targetLook.current) < 0.02) {
      camera.position.copy(targetPos.current);
      look.current.copy(targetLook.current);
      camera.lookAt(look.current);
      moving.current = false;
      cbRef.current?.(look.current.x, look.current.z);
    }
  });
  return null;
}
