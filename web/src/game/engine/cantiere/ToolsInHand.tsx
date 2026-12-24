import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MeshLambertMaterial } from "three";
import type { NetworkMaterial } from "../../../types/api";
import { type PieceInHand, PieceModel } from "../impianti/Bench";

/** Attrezzi nelle mani del gioco dell'elettricista (stile a blocchetti, pochi poligoni, nessuna texture):
 *  forbici da elettricista nella destra, rotolo di nastro isolante nella sinistra. */

type V3 = [number, number, number];

function Box({ s, p, m, r }: { s: V3; p: V3; m: MeshLambertMaterial; r?: V3 }) {
  return (
    <mesh position={p} rotation={r} material={m}>
      <boxGeometry args={s} />
    </mesh>
  );
}

function useToolMats() {
  const mats = useMemo(
    () => ({
      steel: new MeshLambertMaterial({ color: "#b9c2c9" }),
      red: new MeshLambertMaterial({ color: "#c8372b" }),
      yellow: new MeshLambertMaterial({ color: "#e8b923" }),
      tape: new MeshLambertMaterial({ color: "#2a5db0" }),
      core: new MeshLambertMaterial({ color: "#a8957a" }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );
  return mats;
}

/** Anello a blocchetti (manico): quadrato 0.03 con foro 0.014, asse verticale. */
function Ring({ p, m }: { p: V3; m: MeshLambertMaterial }) {
  return (
    <group position={p}>
      <Box s={[0.03, 0.018, 0.008]} p={[0, 0, -0.011]} m={m} />
      <Box s={[0.03, 0.018, 0.008]} p={[0, 0, 0.011]} m={m} />
      <Box s={[0.008, 0.018, 0.014]} p={[-0.011, 0, 0]} m={m} />
      <Box s={[0.008, 0.018, 0.014]} p={[0.011, 0, 0]} m={m} />
    </group>
  );
}

const SC_ARM = 0.06;
const SC_BLADE = 0.14;

/** Rotazione (asse z) della mano destra chiusa a pugno: pollice in alto, dorso verso camera e destra. */
export const FIST_ROLL = -1.0;

/** Un lato delle forbici (asse y verso l'alto): lama in su, braccio con anello in giù; ruota attorno al perno. */
function ScissorHalf({ gRef, steel, handle }: { gRef: RefObject<Group | null>; steel: MeshLambertMaterial; handle: MeshLambertMaterial }) {
  return (
    <group ref={gRef}>
      <Box s={[0.02, SC_BLADE, 0.008]} p={[0, SC_BLADE / 2, 0]} m={steel} />
      <Box s={[0.012, SC_ARM, 0.01]} p={[0, -SC_ARM / 2, 0]} m={handle} />
      <group position={[0, -SC_ARM - 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <Ring p={[0, 0, 0]} m={handle} />
      </group>
    </group>
  );
}

/** Forbici da elettricista nel pugno destro (stesso riferimento del gruppo della mano, y su): escono dritte dalla parte
 *  alta del pugno con le lame in alto, punte un po' in avanti e verso il centro, leggermente aperte; dei manici si vede
 *  solo un pezzo tra le dita. `snap` (0..1) è lo scatto delle lame al clic. */
export function ScissorsModel({ snap }: { snap: MutableRefObject<number> }) {
  const mats = useToolMats();
  const bladeA = useRef<Group>(null);
  const bladeB = useRef<Group>(null);
  useFrame(() => {
    const a = 0.13 * (1 - snap.current);
    if (bladeA.current) bladeA.current.rotation.z = a;
    if (bladeB.current) bladeB.current.rotation.z = -a;
  });
  return (
    <group position={[-0.03, 0.0, -0.065]} rotation={[-0.2, 0, 0.3]}>
      <group position={[0, 0.03, 0]}>
        <ScissorHalf gRef={bladeA} steel={mats.steel} handle={mats.red} />
        <ScissorHalf gRef={bladeB} steel={mats.steel} handle={mats.yellow} />
        {/* perno */}
        <Box s={[0.014, 0.014, 0.016]} p={[0, 0, 0]} m={mats.steel} />
      </group>
    </group>
  );
}

const SK = 0.0175;

/** Materiale preso dalla parete di montaggio: matassa di filo con il capo libero, oppure un pezzo di tubo. plug: cavo di rete, il capo ha il connettore. */
function HeldMaterial({ m, plug }: { m: NetworkMaterial; plug?: boolean }) {
  const paint = (c: string) => <meshLambertMaterial color={c} />;
  if (m.size > 0.029) {
    const r = Math.min(m.size, 0.05) / 2;
    return (
      <group position={[0, 0.03, 0]} rotation={[0, 0, -0.35]}>
        <mesh>
          <cylinderGeometry args={[r, r, 0.3, 14]} />
          {paint(m.color)}
        </mesh>
        <mesh>
          <cylinderGeometry args={[r * 0.75, r * 0.75, 0.302, 12]} />
          {paint("#1c2024")}
        </mesh>
      </group>
    );
  }
  const r = m.size * 0.3;
  return (
    <group position={[0, 0.03, 0]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0, (i - 1) * r * 2]}>
          <torusGeometry args={[0.046 - (i % 2) * 0.004, r, 6, 20]} />
          {paint(i === 1 && m.color2 ? m.color2 : m.color)}
        </mesh>
      ))}
      <mesh position={[0.03, 0.062, 0]} rotation={[0, 0, -0.5]}>
        <cylinderGeometry args={[r, r, 0.06, 7]} />
        {paint(m.color)}
      </mesh>
      <mesh position={[0.05, 0.098, 0]} rotation={[0, 0, -0.5]}>
        {plug ? <boxGeometry args={[0.018, 0.026, 0.014]} /> : <cylinderGeometry args={[r * 0.6, r * 0.6, 0.022, 6]} />}
        {paint(plug ? "#dfe7eb" : "#c87941")}
      </mesh>
    </group>
  );
}

/** Mano sinistra che regge un rotolo di nastro isolante, il cavo in posa o il pezzo da montare. Stesso riferimento del portablocco (y su, +z verso la camera,
 *  avambraccio che scende a sinistra dietro): le dita salgono dietro il rotolo e lo fermano da sopra. */
export function TapeHand({ skin, sleeve, cuff, held, piece, plug }: { held?: NetworkMaterial; piece?: PieceInHand; plug?: boolean; skin: MeshLambertMaterial; sleeve: MeshLambertMaterial; cuff: MeshLambertMaterial }) {
  const mats = useToolMats();
  const PZ = -0.034;
  const fingers: [number, number, number, number][] = [
    [-0.027, 0.065, 0.045, 0.028],
    [-0.009, 0.068, 0.047, 0.03],
    [0.009, 0.065, 0.045, 0.028],
    [0.027, 0.06, 0.04, 0.024],
  ];
  return (
    <>
      {/* rotolo: asse verso la camera, anima di cartone */}
      {piece ? <group position={[0.02, 0.065, 0.03]} rotation={[-0.1, 0.12, 0]} scale={0.25}><PieceModel {...piece} /></group> : held ? <HeldMaterial m={held} plug={plug} /> : (
        <>
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.tape}>
            <cylinderGeometry args={[0.036, 0.036, 0.026, 14]} />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.core}>
            <cylinderGeometry args={[0.02, 0.02, 0.028, 10]} />
          </mesh>
        </>
      )}
      {/* palmo dietro il rotolo */}
      <Box s={[0.075, 0.07, 0.028]} p={[0, -0.025, PZ]} m={skin} />
      {fingers.map(([x, l1, l2, l3]) => (
        <group key={x} position={[x, 0.01, PZ]}>
          <Box s={[SK, l1, SK]} p={[0, l1 / 2, 0]} m={skin} />
          <group position={[0, l1, 0]} rotation={[1.5, 0, 0]}>
            <Box s={[SK, l2, SK]} p={[0, l2 / 2, 0]} m={skin} />
            <group position={[0, l2, 0]} rotation={[1.1, 0, 0]}>
              <Box s={[SK * 0.9, l3, SK * 0.9]} p={[0, l3 / 2, 0]} m={skin} />
            </group>
          </group>
        </group>
      ))}
      {/* pollice davanti */}
      <group position={[0.046, -0.03, PZ]} rotation={[0, 0, -0.5]}>
        <Box s={[0.02, 0.038, 0.02]} p={[0, 0.019, 0]} m={skin} />
        <group position={[0, 0.038, 0]} rotation={[0.9, 0, -0.2]}>
          <Box s={[0.018, 0.03, 0.018]} p={[0, 0.015, 0]} m={skin} />
        </group>
      </group>
      {/* avambraccio dietro, verso il basso a sinistra */}
      <group position={[0, -0.05, PZ]} rotation={[0, 0, -0.55]}>
        <Box s={[0.08, 0.03, 0.05]} p={[0, -0.015, 0]} m={cuff} />
        <Box s={[0.074, 0.45, 0.05]} p={[0, -0.255, 0]} m={sleeve} />
      </group>
    </>
  );
}
