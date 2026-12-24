// Banco dei pezzi accanto alla parete di montaggio, e pezzo in mano.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type Group, type Vector3 } from "three";
import type { NetworkData, NetworkNode, NetworkPiece } from "../../../types/api";
import { noRay } from "../cantiere/parts";
import { xrPointer } from "../xr/xrState";
import { mergeShapes, plateSheet } from "./geometry";
import { DeviceGlow, Hint } from "./Marks";
import { benchShapes, componentShapes } from "./parts";
import { useDisposable } from "./resources";
import { BENCH_Z, benchPlates, componentPlates, stockPicker, stockNodes, type SceneTarget } from "./wall";

/** Schiarisce i componenti lontani dalla lampada da lavoro, finché le luci della stanza sono spente. */
export const BRIGHT = new Color(2.4, 2.4, 2.4);

/** Sta nelle coordinate della parete. Il pezzo in mano resta segnato: con un altro clic si rimette a posto. */
export function Bench({ puzzleId, data, live, aim, taken }: { puzzleId: string; data: NetworkData; live: boolean; aim: SceneTarget | null; taken?: string }) {
  const { system, stock } = data, root = useRef<Group>(null);
  const nodes = useMemo(() => stockNodes(stock), [stock]);
  const body = useDisposable(useMemo(() => mergeShapes(benchShapes(system, nodes)), [system, nodes]));
  const sheet = useDisposable(useMemo(() => plateSheet(benchPlates(nodes)), [nodes]));
  useEffect(() => {
    const g = root.current;
    if (!g || !live) return;
    const pick = stockPicker(puzzleId, nodes);
    g.userData.pick = (p: Vector3) => pick(p.x, p.y);
    return () => { delete g.userData.pick; };
  }, [puzzleId, nodes, live]);
  const pointed = aim && "stock" in aim ? aim.stock : undefined;
  return (
    <group ref={root} position={[0, 0, BENCH_Z]}>
      <mesh geometry={body}><meshStandardMaterial vertexColors color={live ? BRIGHT : undefined} roughness={0.75} /></mesh>
      {sheet && <mesh geometry={sheet.geometry}><meshBasicMaterial map={sheet.texture} color="#e9e9e9" /></mesh>}
      {nodes.map((n) => (
        <group key={n.id} position={[n.x, n.y, 0]}>
          {n.type === taken && <Hint node={n} />}
          {n.type === pointed && <DeviceGlow node={n} />}
        </group>
      ))}
    </group>
  );
}

export interface PieceInHand { system: NetworkData["system"]; piece: NetworkPiece }

/** Il pezzo com'è sul banco, con il centro nell'origine. */
export function PieceModel({ system, piece }: PieceInHand) {
  const node = useMemo((): NetworkNode => ({ ...piece, id: "", x: 0, y: 0 }), [piece]);
  const body = useDisposable(useMemo(() => mergeShapes(componentShapes(system, node)), [system, node]));
  const sheet = useDisposable(useMemo(() => plateSheet(componentPlates(node)), [node]));
  return (
    <>
      <mesh geometry={body} raycast={noRay}><meshStandardMaterial vertexColors roughness={0.75} /></mesh>
      {sheet && <mesh geometry={sheet.geometry} raycast={noRay}><meshBasicMaterial map={sheet.texture} /></mesh>}
    </>
  );
}

/** Nel visore non ci sono mani disegnate: il pezzo sta sul controller, girato verso chi guarda. */
export function XrPiece(props: PieceInHand) {
  const root = useRef<Group>(null);
  useFrame(({ gl, camera }) => {
    const g = root.current;
    if (!g) return;
    g.visible = gl.xr.isPresenting && xrPointer.tracked;
    if (!g.visible) return;
    g.position.copy(xrPointer.origin);
    camera.getWorldQuaternion(g.quaternion);
  });
  return <group ref={root} scale={0.35} visible={false}><PieceModel {...props} /></group>;
}
