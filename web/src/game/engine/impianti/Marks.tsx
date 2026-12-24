// Segni sui componenti: puntato (giallo), dove si può lavorare (azzurro).
import { AdditiveBlending } from "three";
import type { NetworkNode } from "../../../types/api";
import { FREE } from "../../puzzles/network/mounts";
import { noRay } from "../cantiere/parts";
import { glowTexture } from "../cantiere/siteTextures";
import { CEILING_R } from "./parts";

export const YELLOW = "#ffd93a", AZURE = "#4db4ff";
type Size = Pick<NetworkNode, "type" | "w" | "h" | "place">;
/** a soffitto la base di un componente è un disco; un punto libero è sempre una staffa quadrata */
const isRound = (n: Size) => n.place?.surface === "ceiling" && n.type !== FREE;

/** Contorno e alone azzurri, uguali per tutti: dicono dove sono i componenti (o i punti liberi), non quale è giusto. Si vedono anche a luci spente. */
export function Hint({ node }: { node: Size }) {
  return (
    <>
      <mesh position={[0, 0, 0.004]} raycast={noRay}>
        {isRound(node) ? <circleGeometry args={[CEILING_R + 0.025, 32]} /> : <planeGeometry args={[node.w + 0.06, node.h + 0.06]} />}
        <meshBasicMaterial color={AZURE} fog={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} raycast={noRay}>
        <planeGeometry args={[node.w * 3.4, node.h * 3.4]} />
        <meshBasicMaterial map={glowTexture()} color={AZURE} transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </>
  );
}

/** Componente puntato: cornice gialla e scocca più chiara. */
export function DeviceGlow({ node }: { node: Size }) {
  const round = isRound(node), { w, h } = node;
  return (
    <>
      <mesh position={[0, 0, 0.012]} raycast={noRay}>
        {round ? <circleGeometry args={[CEILING_R + 0.025, 32]} /> : <planeGeometry args={[w + 0.05, h + 0.05]} />}
        <meshBasicMaterial color={YELLOW} />
      </mesh>
      <mesh position={[0, 0, round ? 0.07 : 0.13]} raycast={noRay}>
        {round ? <circleGeometry args={[CEILING_R, 32]} /> : <planeGeometry args={[w, h]} />}
        <meshBasicMaterial color="#ffffff" transparent opacity={0.12} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </>
  );
}
