// Componenti di un impianto su pareti e soffitto (node.place), i loro cavi e la luce della lampada montata. Il resto sta in InstallWall.
import { useMemo } from "react";
import { AdditiveBlending, Color, Vector3 } from "three";
import type { NetworkData, NetworkLink, NetworkNode, RoomProp } from "../../../types/api";
import { noRay } from "../cantiere/parts";
import { glowTexture } from "../cantiere/siteTextures";
import { mergeShapes, plateSheet } from "./geometry";
import { AZURE, Bulb, DeviceGlow, HeldCable, LaidCable, Mark, type WallWork, YELLOW } from "./InstallWall";
import { LanLights } from "./LanLights";
import { CEILING_R, componentShapes, terminalZ } from "./parts";
import { cableMaterials, useDisposable } from "./resources";
import { cableRay, devicePicker, placePose, type Pose, roomCables, roomPicker, roomSpots, type RoomSize } from "./room";
import { cableAimed, componentPlates, type SceneTarget, SWITCHES } from "./wall";

/** Schiarisce i componenti finché si lavora: sulla parete c'è la lampada da lavoro, qui le luci sono ancora spente. */
const BRIGHT = new Color(2.4, 2.4, 2.4), PLAIN = new Color(1, 1, 1);

/** Contorno e alone azzurri, uguali per tutti: dicono dove sono i componenti, non quale collegare. Si vedono anche a luci spente. */
function Hint({ node }: { node: NetworkNode }) {
  return (
    <>
      <mesh position={[0, 0, 0.004]} raycast={noRay}>
        {node.place?.surface === "ceiling" ? <circleGeometry args={[CEILING_R + 0.025, 32]} /> : <planeGeometry args={[node.w + 0.06, node.h + 0.06]} />}
        <meshBasicMaterial color={AZURE} fog={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} raycast={noRay}>
        <planeGeometry args={[node.w * 3.4, node.h * 3.4]} />
        <meshBasicMaterial map={glowTexture()} color={AZURE} transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </>
  );
}

interface PlacedProps { node: NetworkNode; pose: Pose; data: NetworkData; links: NetworkLink[]; held: WallWork["held"]; hint: boolean; solved: boolean; on: boolean; pointed?: string; toggle: SceneTarget | null; aimed: boolean; lit: boolean }

function Placed({ node, pose, data, links, held, hint, solved, on, pointed, toggle, aimed, lit }: PlacedProps) {
  const { system } = data, from = held?.from, lan = system === "lan";
  const body = useDisposable(useMemo(() => mergeShapes(componentShapes(system, node)), [system, node]));
  const sheet = useDisposable(useMemo(() => plateSheet(componentPlates({ ...node, x: 0, y: 0 })), [node]));
  const self = useMemo(() => [{ ...node, x: 0, y: 0 }], [node]);
  const userData = useMemo(() => (toggle ? { pick: () => toggle } : {}), [toggle]);
  const z = terminalZ(node.type);
  return (
    <group position={pose.position} quaternion={pose.quaternion} userData={userData}>
      <mesh geometry={body}>
        <meshStandardMaterial vertexColors color={solved || lan ? PLAIN : BRIGHT} roughness={0.75} />
      </mesh>
      {sheet && (
        <mesh geometry={sheet.geometry}>
          <meshBasicMaterial map={sheet.texture} color="#e9e9e9" />
        </mesh>
      )}
      {node.type === "lampada" && <Bulb on={on} dome />}
      {lan && <LanLights nodes={self} links={links} materials={data.materials} held={held} solved={solved} />}
      {lit && <DeviceGlow w={node.w} h={node.h} round={node.place?.surface === "ceiling" ? CEILING_R : undefined} />}
      {hint && <Hint node={node} />}
      {aimed && (
        <mesh position={[0, 0, 0.004]} raycast={noRay}>
          <planeGeometry args={[node.w + 0.06, node.h + 0.06]} />
          <meshBasicMaterial color={YELLOW} />
        </mesh>
      )}
      {node.terminals.map((t) => {
        const ref = `${node.id}.${t.id}`;
        return (ref === from || ref === pointed) && <Mark key={t.id} x={t.x} y={t.y} z={z} color={ref === from ? AZURE : YELLOW} />;
      })}
    </group>
  );
}

export function RoomWork({ puzzleId, data, solved, links, held, aim, live, dark, prop, room }: WallWork & { prop: RoomProp; room: RoomSize }) {
  const placed = useMemo(() => data.nodes.flatMap((node) => (node.place ? [{ node, pose: placePose(node.place, room, prop) }] : [])), [data, room, prop]);
  const spots = useMemo(() => roomSpots(data, room, prop), [data, room, prop]);
  const cables = useMemo(() => roomCables(data, links, room, prop), [data, links, room, prop]);
  const materials = useDisposable(useMemo(() => cableMaterials(data.materials), [data]));
  const raycast = useMemo(() => cableRay(cables), [cables]);
  // il Player chiede qui che cosa c'è nel punto colpito; propId: il resto del componente apre l'enigma, come la parete
  const userData = useMemo(() => ({ propId: prop.id, ...(live && { pick: roomPicker(puzzleId, spots, cables, devicePicker(puzzleId, data, room, prop)) }) }), [prop, live, puzzleId, spots, cables, data, room]);
  const toggle = useMemo((): SceneTarget => ({ puzzleId, toggle: true }), [puzzleId]);

  const on = solved && !dark;
  const from = spots.find((t) => t.ref === held?.from);
  const out = useMemo(() => new Vector3(0, 0, 1).applyQuaternion(placed.find((p) => p.node === from?.node)?.pose.quaternion ?? { x: 0, y: 0, z: 0, w: 1 }), [placed, from]);
  const material = held && data.materials.find((m) => m.id === held.material);
  const lamp = placed.find((p) => p.node.type === "lampada")?.pose.position;
  return (
    <group userData={userData}>
      {placed.map(({ node, pose }) => (
        <Placed key={node.id} node={node} pose={pose} data={data} links={links} held={held} hint={!!held} solved={solved} on={on} lit={!!aim && "node" in aim && aim.node === node.id} pointed={aim && "terminal" in aim ? aim.terminal : undefined}
          toggle={solved && SWITCHES.has(node.type) ? toggle : null} aimed={!!aim && "toggle" in aim && SWITCHES.has(node.type)} />
      ))}
      <group raycast={raycast}>
        {cables.map((c) => (
          <LaidCable key={`${links[c.index].from} ${links[c.index].to} ${c.material}`} corners={c.corners} size={c.size} material={materials.byId.get(c.material)}
            pipe={data.system === "water"} aimed={cableAimed(data.system, aim, links[c.index], c.index)} />
        ))}
      </group>
      {material && from && <HeldCable from={from.at} out={out} material={material} system={data.system} />}
      {/* sempre montata: aggiungere una luce a impianto finito farebbe ricompilare tutti i materiali */}
      {lamp && <pointLight position={[lamp.x, lamp.y - 0.35, lamp.z]} color="#ffd9a0" intensity={on ? 7 : 0} distance={12} decay={1.3} />}
    </group>
  );
}
