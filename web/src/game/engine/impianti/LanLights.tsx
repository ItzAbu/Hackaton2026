// Parti di una rete informatica che cambiano mentre si gioca: connettori, spie delle porte e, a rete finita, schermi accesi.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MeshBasicMaterial } from "three";
import type { NetworkLink, NetworkMaterial, NetworkNode } from "../../../types/api";
import { reducedMotion } from "../anim";
import { noRay } from "../cantiere/parts";
import { mergeShapes } from "./geometry";
import { LAN_ON, pluggedShapes } from "./rack";
import { useDisposable } from "./resources";
import { at, type Shape } from "./shapes";

const useMerged = (shapes: Shape[]) => useDisposable(useMemo(() => (shapes.length ? mergeShapes(shapes) : null), [shapes]));

/** nodes: nelle coordinate di chi disegna. Spie bianche = c'è un cavo; verdi e lampeggianti = rete finita. */
export function LanLights({ nodes, links, materials, held, solved }: { nodes: NetworkNode[]; links: NetworkLink[]; materials: NetworkMaterial[]; held: { from: string | null; material: string } | null; solved: boolean }) {
  const { plugs, leds } = useMemo(() => pluggedShapes(nodes, links, materials, held), [nodes, links, materials, held]);
  const screens = useMemo(() => (solved ? nodes.flatMap((n) => at(n.x, n.y, Object.hasOwn(LAN_ON, n.type) ? LAN_ON[n.type] : [])) : []), [nodes, solved]);
  const plugMesh = useMerged(plugs), ledMesh = useMerged(leds), screenMesh = useMerged(screens);
  const light = useRef<MeshBasicMaterial>(null);
  const still = useMemo(() => reducedMotion(), []);
  useFrame(({ clock }) => {
    if (!light.current) return;
    if (!solved) light.current.color.setRGB(0.85, 0.95, 1);
    else light.current.color.setRGB(0.05, 0.85, 0.2).multiplyScalar(still ? 1 : 0.65 + 0.35 * Math.sin(clock.elapsedTime * 2.5));
  });
  return (
    <>
      {plugMesh && <mesh geometry={plugMesh}><meshStandardMaterial vertexColors roughness={0.6} /></mesh>}
      {ledMesh && <mesh geometry={ledMesh} raycast={noRay}><meshBasicMaterial ref={light} /></mesh>}
      {screenMesh && <mesh geometry={screenMesh} raycast={noRay}><meshBasicMaterial vertexColors /></mesh>}
    </>
  );
}
