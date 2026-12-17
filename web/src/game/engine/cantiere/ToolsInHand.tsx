import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MeshLambertMaterial } from "three";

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

const SC_PIVOT: V3 = [0, 0, -0.1];
const SC_ARM = 0.07;
const SC_BLADE = 0.11;

/** Un lato delle forbici: lama verso `u` (x,z) e braccio con anello dal lato opposto; ruota attorno al perno. */
function ScissorHalf({ u, gRef, steel, handle }: { u: [number, number]; gRef: RefObject<Group | null>; steel: MeshLambertMaterial; handle: MeshLambertMaterial }) {
  const dir = Math.atan2(u[0], u[1]);
  const back = dir + Math.PI;
  return (
    <group position={SC_PIVOT} ref={gRef}>
      <Box s={[0.012, 0.008, SC_BLADE]} p={[(u[0] * SC_BLADE) / 2, 0, (u[1] * SC_BLADE) / 2]} r={[0, dir, 0]} m={steel} />
      <Box s={[0.01, 0.008, SC_ARM]} p={[(-u[0] * SC_ARM) / 2, 0, (-u[1] * SC_ARM) / 2]} r={[0, back, 0]} m={handle} />
      <Ring p={[-u[0] * SC_ARM, 0, -u[1] * SC_ARM]} m={handle} />
    </group>
  );
}

/** Forbici da elettricista nella destra, impugnatura classica a due dita (origine = palmo, si punta verso -z):
 *  pollice nell'anello rosso, medio e anulare in quello giallo, indice appoggiato sopra. Gruppo alzato e ruotato
 *  verso il centro, lame lunghe in avanti. `snap` (0..1) è lo scatto delle lame al clic. */
export function ScissorsModel({ snap }: { snap: MutableRefObject<number> }) {
  const mats = useToolMats();
  const bladeA = useRef<Group>(null);
  const bladeB = useRef<Group>(null);
  useFrame(() => {
    const a = 0.16 * (1 - snap.current);
    if (bladeA.current) bladeA.current.rotation.y = a;
    if (bladeB.current) bladeB.current.rotation.y = -a;
  });
  return (
    <group position={[0.02, 0.02, -0.02]} rotation={[0.2, 0.25, 0]}>
      <ScissorHalf u={[0.371, -0.928]} gRef={bladeA} steel={mats.steel} handle={mats.red} />
      <ScissorHalf u={[-0.371, -0.928]} gRef={bladeB} steel={mats.steel} handle={mats.yellow} />
      {/* perno */}
      <Box s={[0.012, 0.012, 0.012]} p={SC_PIVOT} m={mats.steel} />
    </group>
  );
}

const SK = 0.0175;

/** Mano sinistra che regge un rotolo di nastro isolante. Stesso riferimento del portablocco (y su, +z verso la camera,
 *  avambraccio che scende a sinistra dietro): le dita salgono dietro il rotolo e lo fermano da sopra. */
export function TapeHand({ skin, sleeve, cuff }: { skin: MeshLambertMaterial; sleeve: MeshLambertMaterial; cuff: MeshLambertMaterial }) {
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
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.tape}>
        <cylinderGeometry args={[0.036, 0.036, 0.026, 14]} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.core}>
        <cylinderGeometry args={[0.02, 0.02, 0.028, 10]} />
      </mesh>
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
