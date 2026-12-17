// Prop interattive del gioco dell'ELETTRICISTA. Fronte verso +z; quadro e scatola stanno contro il muro (retro a z = -0.15).
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { phase, type AnimVal } from "../anim";
import { B } from "../props";
import { Bar } from "./parts";
import { Floodlight, SignGlyph } from "./SiteDecor";

type Anim = { anim: RefObject<AnimVal> };
const H = Math.PI / 2;
const GREY = "#8e949a";
const LIGHT = "#c9ccce";
const WIRE = { brown: "#7a4a22", blue: "#2a5fb0", earth: "#6aa83a", black: "#1c1c1c", grey: "#8a8a86" };

/** Guaina corrugata verticale: tubo scuro con anelli. */
function Conduit({ p, len, c = "#2c2f33" }: { p: [number, number, number]; len: number; c?: string }) {
  const n = Math.max(2, Math.round(len / 0.1));
  return (
    <group position={p}>
      <mesh>
        <cylinderGeometry args={[0.02, 0.02, len, 6]} />
        <meshStandardMaterial color={c} roughness={0.8} />
      </mesh>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[0, -len / 2 + ((i + 0.5) * len) / n, 0]}>
          <cylinderGeometry args={[0.026, 0.026, 0.012, 6]} />
          <meshStandardMaterial color={c} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** Quadro elettrico a muro: sportello grigio con finestra scura; si apre e una levetta scatta. 1.0 x 0.3. */
export function ElectricalPanel({ anim }: Anim) {
  const door = useRef<Group>(null);
  const lever = useRef<Group>(null);
  useFrame(() => {
    const a = anim.current;
    if (door.current) door.current.rotation.y = -phase(a, 0, 0.55) * 1.8;
    if (lever.current) lever.current.rotation.x = -0.5 + phase(a, 0.55, 0.85) * 1.0;
  });
  const rows = [1.18, 1.5, 1.82];
  return (
    <group>
      {/* cassa: cornice e fondo */}
      <B p={[0, 1.5, -0.14]} s={[1.0, 1.3, 0.02]} c="#b9bec1" />
      <B p={[0, 2.14, -0.04]} s={[1.0, 0.03, 0.22]} c={GREY} />
      <B p={[0, 0.86, -0.04]} s={[1.0, 0.03, 0.22]} c={GREY} />
      <B p={[-0.485, 1.5, -0.04]} s={[0.03, 1.3, 0.22]} c={GREY} />
      <B p={[0.485, 1.5, -0.04]} s={[0.03, 1.3, 0.22]} c={GREY} />
      {/* guide DIN con interruttori modulari */}
      {rows.map((y, r) => (
        <group key={y}>
          <B p={[0, y - 0.07, -0.12]} s={[0.86, 0.035, 0.012]} c="#9aa0a4" />
          {Array.from({ length: 9 }, (_, i) => {
            const big = r === 0 && i < 2;
            const x = -0.4 + i * 0.095 + (r === 0 && i > 1 ? 0.04 : 0);
            return (
              <group key={i} position={[x, y, -0.08]}>
                <B p={[0, 0, 0]} s={[big ? 0.09 : 0.085, 0.16, 0.07]} c={big ? "#d6d3c6" : "#e8e6de"} />
                <B p={[0, 0.03, 0.037]} s={[0.05, 0.05, 0.006]} c="#2a2d30" />
                {r === 1 && i === 3 ? (
                  <group ref={lever} position={[0, 0.03, 0.04]}>
                    <B p={[0, 0.03, 0.01]} s={[0.022, 0.07, 0.022]} c="#e0731a" />
                  </group>
                ) : (
                  <B p={[0, i % 3 ? 0.03 : 0.012, 0.045]} s={[0.022, 0.04, 0.02]} c="#2a2d30" />
                )}
                {big && <B p={[0, -0.05, 0.037]} s={[0.03, 0.025, 0.008]} c="#2a5fb0" />}
                <B p={[0, -0.065, 0.036]} s={[0.06, 0.012, 0.006]} c={[WIRE.blue, WIRE.brown, WIRE.black][i % 3]} />
              </group>
            );
          })}
          {/* cavi che salgono dalle morsettiere */}
          {[-0.42, 0.42].map((x) => (
            <B key={x} p={[x, y + 0.02, -0.1]} s={[0.014, 0.18, 0.014]} c={r % 2 ? WIRE.blue : WIRE.brown} />
          ))}
        </group>
      ))}
      <Conduit p={[0.3, 2.6, -0.08]} len={0.9} />
      <Conduit p={[-0.3, 2.6, -0.08]} len={0.9} />
      {/* sportello: cardini a sinistra */}
      <group ref={door} position={[-0.495, 1.5, 0.075]}>
        <B p={[0.495, 0, 0.0125]} s={[0.99, 1.28, 0.025]} c={GREY} />
        <B p={[0.495, 0.28, 0.027]} s={[0.76, 0.46, 0.01]} c="#2b3036" />
        <B p={[0.495, 0.28, 0.034]} s={[0.78, 0.015, 0.004]} c={LIGHT} />
        <B p={[0.9, -0.1, 0.035]} s={[0.05, 0.18, 0.03]} c="#26292d" />
        <group position={[0.2, -0.38, 0.03]}>
          <SignGlyph scale={0.55} />
        </group>
      </group>
    </group>
  );
}

/** Scatola di derivazione a muro: il coperchio si solleva e mostra morsetti e fili. 0.5 x 0.3. */
export function JunctionBox({ anim }: Anim) {
  const lid = useRef<Group>(null);
  useFrame(() => {
    const g = lid.current;
    if (!g) return;
    const k = phase(anim.current, 0, 0.7);
    g.rotation.x = k * 0.6;
    g.position.z = -0.03 + k * 0.03;
  });
  return (
    <group>
      <B p={[0, 1.5, -0.1]} s={[0.4, 0.4, 0.1]} c="#cfd2d4" />
      <B p={[0, 1.5, -0.046]} s={[0.32, 0.32, 0.012]} c="#2b2e31" />
      {[-0.1, 0, 0.1].map((x, i) => (
        <group key={x}>
          <B p={[x, 1.5, -0.036]} s={[0.07, 0.1, 0.012]} c="#e8e6de" />
          <B p={[x, 1.5, -0.028]} s={[0.025, 0.025, 0.006]} c={LIGHT} />
          <B p={[x, 1.6, -0.034]} s={[0.014, 0.12, 0.012]} c={[WIRE.brown, WIRE.blue, WIRE.earth][i]} />
          <B p={[x, 1.4, -0.034]} s={[0.014, 0.12, 0.012]} c={[WIRE.black, WIRE.blue, WIRE.earth][i]} />
        </group>
      ))}
      {/* coperchio con cerniera in basso */}
      <group ref={lid} position={[0, 1.3, -0.03]}>
        <B p={[0, 0.2, 0.006]} s={[0.4, 0.4, 0.014]} c="#dcdfe0" />
        {[-0.17, 0.17].flatMap((x) =>
          [0.03, 0.37].map((y) => <B key={`${x}${y}`} p={[x, y, 0.016]} s={[0.025, 0.025, 0.008]} c="#8a8f93" />),
        )}
        <B p={[0, 0.2, 0.016]} s={[0.12, 0.012, 0.006]} c="#b0b5b8" />
      </group>
      {/* guaine corrugate */}
      <Conduit p={[-0.12, 1.95, -0.1]} len={0.7} />
      <Conduit p={[0.12, 1.95, -0.1]} len={0.7} c="#3a3320" />
      <Conduit p={[0, 1.05, -0.1]} len={0.5} />
      <B p={[-0.12, 1.72, -0.1]} s={[0.07, 0.04, 0.07]} c="#54595e" />
      <B p={[0.12, 1.72, -0.1]} s={[0.07, 0.04, 0.07]} c="#54595e" />
    </group>
  );
}

/** Bobina di cavo su supporto: gira un po' al clic. 0.8 x 0.8. */
export function CableReel({ anim }: Anim) {
  const spool = useRef<Group>(null);
  useFrame(() => {
    if (spool.current) spool.current.rotation.x = phase(anim.current, 0, 0.9) * Math.PI * 1.6;
  });
  return (
    <group>
      {[-0.29, 0.29].map((x) => (
        <group key={x}>
          <Bar from={[x, 0.42, 0]} to={[x, 0.02, 0.32]} w={0.04} t={0.035} c="#3a3f44" />
          <Bar from={[x, 0.42, 0]} to={[x, 0.02, -0.32]} w={0.04} t={0.035} c="#3a3f44" />
          <B p={[x, 0.02, 0]} s={[0.05, 0.04, 0.72]} c="#3a3f44" />
        </group>
      ))}
      <B p={[0, 0.42, 0]} s={[0.66, 0.03, 0.03]} c="#26292d" />
      <group ref={spool} position={[0, 0.42, 0]}>
        {[-0.22, 0.22].map((x) => (
          <group key={x}>
            <mesh position={[x, 0, 0]} rotation={[0, 0, H]}>
              <cylinderGeometry args={[0.38, 0.38, 0.03, 12]} />
              <meshStandardMaterial color="#a07a4a" roughness={0.9} />
            </mesh>
            {[0, 1].map((k) => (
              <B key={k} p={[x + Math.sign(x) * 0.02, 0, 0]} s={[0.012, 0.7, 0.06]} c="#7a5a34" r={[k * 0.785 + 0.4, 0, 0]} />
            ))}
            <B p={[x + Math.sign(x) * 0.02, 0.3, 0.05]} s={[0.012, 0.07, 0.07]} c="#e0b020" />
          </group>
        ))}
        <mesh rotation={[0, 0, H]}>
          <cylinderGeometry args={[0.1, 0.1, 0.44, 8]} />
          <meshStandardMaterial color="#8a6a3e" roughness={0.9} />
        </mesh>
        <mesh rotation={[0, 0, H]}>
          <cylinderGeometry args={[0.3, 0.3, 0.4, 12]} />
          <meshStandardMaterial color="#e8a020" roughness={0.85} />
        </mesh>
        {[-0.15, -0.05, 0.05, 0.15].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, H]}>
            <cylinderGeometry args={[0.304, 0.304, 0.02, 12]} />
            <meshStandardMaterial color="#c88218" roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* capo libero a terra */}
      <B p={[0.12, 0.02, 0.3]} s={[0.03, 0.03, 0.2]} c="#e8a020" r={[0, 0.15, 0]} />
      <B p={[0.14, 0.03, 0.4]} s={[0.06, 0.05, 0.08]} c="#26292d" />
    </group>
  );
}

/** Display a cristalli liquidi del multimetro: spento a riposo, si accende con l'animazione. */
function Lcd({ anim }: Anim) {
  const lcd = useRef<Mesh>(null);
  const digits = useRef<Group>(null);
  useFrame(() => {
    const k = phase(anim.current, 0.25, 0.55);
    const m = lcd.current?.material as MeshStandardMaterial | undefined;
    if (m) m.emissiveIntensity = k * 1.3;
    if (digits.current) digits.current.visible = k > 0.4;
  });
  return (
    <group>
      <mesh ref={lcd} position={[0, 0.06, 0.022]}>
        <boxGeometry args={[0.08, 0.045, 0.006]} />
        <meshStandardMaterial color="#2e3a30" emissive="#b9e6a6" emissiveIntensity={0} roughness={0.4} />
      </mesh>
      <group ref={digits} position={[0, 0.06, 0.027]} visible={false}>
        {[-0.024, -0.004, 0.016].map((x) => (
          <B key={x} p={[x, 0, 0]} s={[0.014, 0.026, 0.002]} c="#1d2a1e" />
        ))}
        <B p={[0.032, -0.012, 0]} s={[0.005, 0.005, 0.002]} c="#1d2a1e" />
      </group>
    </group>
  );
}

/** Banco da lavoro con morsa, pannello con attrezzi e multimetro. 1.8 x 0.8. */
export function Workbench({ anim }: Anim) {
  return (
    <group>
      <B p={[0, 0.9, 0.0]} s={[1.8, 0.06, 0.8]} c="#a7845a" />
      {[-0.84, 0.84].flatMap((x) =>
        [-0.34, 0.34].map((z) => <B key={`${x}${z}`} p={[x, 0.435, z]} s={[0.07, 0.87, 0.07]} c="#6a4a2a" />),
      )}
      <B p={[0, 0.25, 0]} s={[1.7, 0.03, 0.7]} c="#8a6a3e" />
      <B p={[0, 0.83, 0.36]} s={[1.7, 0.1, 0.03]} c="#8a6a3e" />
      <B p={[0, 0.5, -0.34]} s={[1.7, 0.03, 0.04]} c="#6a4a2a" />
      {/* pannello forato con attrezzi */}
      <B p={[0, 1.5, -0.37]} s={[1.7, 0.8, 0.03]} c="#b8a07a" />
      {[-0.7, -0.2, 0.5].map((x, i) => (
        <group key={x} position={[x, 1.5, -0.345]}>
          {i === 0 && (
            <>
              <B p={[0, 0.02, 0]} s={[0.018, 0.2, 0.008]} c="#d6d9db" r={[0, 0, 0.15]} />
              <B p={[0, 0.02, 0]} s={[0.018, 0.2, 0.008]} c="#d6d9db" r={[0, 0, -0.15]} />
              <B p={[-0.03, -0.12, 0]} s={[0.04, 0.08, 0.014]} c="#e0731a" r={[0, 0, -0.2]} />
              <B p={[0.03, -0.12, 0]} s={[0.04, 0.08, 0.014]} c="#e0731a" r={[0, 0, 0.2]} />
            </>
          )}
          {i === 1 && (
            <>
              <B p={[0, 0.04, 0]} s={[0.03, 0.18, 0.012]} c="#b83a3a" />
              <B p={[0.12, 0.0, 0]} s={[0.025, 0.07, 0.025]} c="#e0b020" />
              <B p={[0.12, -0.08, 0]} s={[0.008, 0.12, 0.008]} c={LIGHT} />
              <B p={[0.2, 0.0, 0]} s={[0.025, 0.07, 0.025]} c="#2a5fb0" />
              <B p={[0.2, -0.08, 0]} s={[0.008, 0.12, 0.008]} c={LIGHT} />
            </>
          )}
          {i === 2 && (
            <>
              <B p={[0, 0.05, 0]} s={[0.04, 0.2, 0.012]} c="#3a3f44" />
              <B p={[0, -0.1, 0]} s={[0.07, 0.07, 0.014]} c="#e0b020" />
              <mesh position={[0.28, 0.0, 0]} rotation={[H, 0, 0]}>
                <cylinderGeometry args={[0.07, 0.07, 0.04, 10]} />
                <meshStandardMaterial color="#1c1c1c" roughness={0.9} />
              </mesh>
            </>
          )}
        </group>
      ))}
      {/* morsa */}
      <B p={[-0.7, 0.99, 0.28]} s={[0.22, 0.12, 0.14]} c="#3a5a7a" />
      <B p={[-0.7, 1.0, 0.36]} s={[0.2, 0.1, 0.035]} c="#4a6a8a" />
      <B p={[-0.7, 0.99, 0.42]} s={[0.025, 0.025, 0.12]} c="#26292d" />
      <B p={[-0.7, 0.99, 0.49]} s={[0.12, 0.018, 0.018]} c="#26292d" />
      {/* multimetro inclinato */}
      <group position={[0.35, 1.03, 0.05]} rotation={[-0.35, 0, 0]}>
        <B p={[0, 0, -0.008]} s={[0.125, 0.215, 0.03]} c="#26292d" />
        <B p={[0, 0, 0.008]} s={[0.11, 0.2, 0.04]} c="#e8c020" />
        <Lcd anim={anim} />
        <mesh position={[0, -0.03, 0.03]} rotation={[H, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.012, 8]} />
          <meshStandardMaterial color="#1c1c1c" roughness={0.8} />
        </mesh>
        <B p={[0, -0.01, 0.038]} s={[0.006, 0.026, 0.004]} c="#f1eee6" />
        {[-0.03, 0, 0.03].map((x, i) => (
          <B key={x} p={[x, -0.085, 0.03]} s={[0.02, 0.02, 0.01]} c={["#c0392b", "#1c1c1c", "#e0b020"][i]} />
        ))}
      </group>
      {/* puntali */}
      <Bar from={[0.32, 0.95, 0.14]} to={[0.1, 0.935, 0.3]} w={0.012} c="#c0392b" metal={0} />
      <Bar from={[0.1, 0.935, 0.3]} to={[-0.1, 0.94, 0.2]} w={0.012} c="#c0392b" metal={0} />
      <B p={[-0.1, 0.945, 0.2]} s={[0.014, 0.014, 0.1]} c={LIGHT} r={[0, 0.5, 0]} />
      <Bar from={[0.35, 0.95, 0.14]} to={[0.5, 0.935, 0.32]} w={0.012} c="#1c1c1c" metal={0} />
      <B p={[0.55, 0.945, 0.3]} s={[0.014, 0.014, 0.1]} c={LIGHT} r={[0, -0.6, 0]} />
      {/* nastro isolante e fili sul piano */}
      <mesh position={[0.7, 0.955, 0.1]}>
        <cylinderGeometry args={[0.045, 0.045, 0.035, 10]} />
        <meshStandardMaterial color="#1c1c1c" roughness={0.9} />
      </mesh>
      <B p={[0.0, 0.935, 0.2]} s={[0.3, 0.012, 0.012]} c={WIRE.brown} r={[0, 0.3, 0]} />
      <B p={[-0.25, 0.935, 0.0]} s={[0.012, 0.012, 0.3]} c={WIRE.blue} r={[0, 0.5, 0]} />
    </group>
  );
}

/** Tavolo da disegno su cavalletti con progetti arrotolati e un foglio blu che si srotola. 1.6 x 0.9. */
export function BlueprintTable({ anim }: Anim) {
  const sheet = useRef<Group>(null);
  const roll = useRef<Group>(null);
  useFrame(() => {
    const e = phase(anim.current, 0, 0.85);
    const s = 0.55 + 0.45 * e;
    if (sheet.current) sheet.current.scale.x = s;
    if (roll.current) {
      roll.current.position.x = -0.65 + 1.2 * s;
      roll.current.scale.setScalar(1.5 - 0.7 * e);
    }
  });
  return (
    <group>
      <B p={[0, 0.82, 0]} s={[1.6, 0.04, 0.9]} c="#b89a70" />
      {[-0.6, 0.6].map((x) => (
        <group key={x}>
          {[-1, 1].map((s) => (
            <Bar key={s} from={[x, 0.8, s * 0.1]} to={[x, 0, s * 0.4]} w={0.06} t={0.05} c="#8a6a3e" metal={0} />
          ))}
          <B p={[x, 0.45, 0]} s={[0.05, 0.04, 0.5]} c="#8a6a3e" />
        </group>
      ))}
      <B p={[0, 0.3, 0]} s={[1.2, 0.04, 0.05]} c="#8a6a3e" />
      {/* foglio blu: ancorato a sinistra, si srotola verso destra */}
      <group ref={sheet} position={[-0.65, 0.843, 0.12]}>
        <B p={[0.6, 0, 0]} s={[1.2, 0.006, 0.5]} c="#2f5fb0" />
        {[
          [0.6, -0.17, 1.1, 0.01], [0.6, 0.17, 1.1, 0.01],
          [0.05, 0, 0.01, 0.34], [1.15, 0, 0.01, 0.34],
          [0.5, 0.0, 0.01, 0.34], [0.82, 0.05, 0.6, 0.01], [0.3, 0.07, 0.4, 0.01],
        ].map(([x, z, w, d], i) => (
          <B key={i} p={[x, 0.005, z]} s={[w, 0.002, d]} c="#dbe8f8" />
        ))}
        {[0.2, 0.75, 1.0].map((x, i) => (
          <B key={x} p={[x, 0.005, -0.08 + i * 0.1]} s={[0.07, 0.002, 0.07]} c="#dbe8f8" />
        ))}
      </group>
      <group ref={roll} position={[-0.1, 0.89, 0.12]}>
        <mesh rotation={[H, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.5, 8]} />
          <meshStandardMaterial color="#2a55a0" roughness={0.9} />
        </mesh>
      </group>
      {/* fermafogli */}
      {[-0.1, 0.34].map((z) => (
        <B key={z} p={[-0.66, 0.855, z]} s={[0.05, 0.025, 0.04]} c="#26292d" />
      ))}
      {/* progetti arrotolati */}
      {[[-0.1, 0.875, -0.33, "#ece8d8"], [-0.1, 0.875, -0.26, "#2a55a0"], [-0.12, 0.935, -0.3, "#ece8d8"]].map(([x, y, z, c], i) => (
        <mesh key={i} position={[x as number, y as number, z as number]} rotation={[0, 0, H]}>
          <cylinderGeometry args={[0.035, 0.035, 0.7, 8]} />
          <meshStandardMaterial color={c as string} roughness={0.9} />
        </mesh>
      ))}
      <B p={[0.55, 0.85, -0.3]} s={[0.012, 0.012, 0.16]} c="#e0b020" r={[0, 0.4, 0]} />
    </group>
  );
}

/** Scala a libretto (stepladder), alta circa 1.5 m. 0.6 x 0.9. */
export function Ladder() {
  const front = (y: number) => 0.4 - (0.35 * y) / 1.45;
  return (
    <group>
      {[-0.27, 0.27].map((x) => (
        <group key={x}>
          <Bar from={[x, 0, 0.4]} to={[x, 1.45, 0.05]} w={0.045} t={0.03} c="#e0b020" />
          <Bar from={[x, 0, -0.45]} to={[x, 1.45, -0.05]} w={0.035} t={0.03} c="#c9a018" />
          <Bar from={[x, 0.75, front(0.75)]} to={[x, 0.55, -0.3]} w={0.02} c="#7a7f84" />
        </group>
      ))}
      {[0.3, 0.6, 0.9, 1.2].map((y) => (
        <B key={y} p={[0, y, front(y)]} s={[0.5, 0.035, 0.09]} c="#aab0b4" />
      ))}
      <B p={[0, 0.7, -0.27]} s={[0.5, 0.025, 0.03]} c="#c9a018" />
      <B p={[0, 1.47, 0]} s={[0.58, 0.04, 0.28]} c="#aab0b4" />
      <B p={[0.12, 0.31, front(0.3) + 0.02]} s={[0.06, 0.005, 0.04]} c="#e8e4d4" />
      <B p={[-0.15, 0.61, front(0.6) + 0.02]} s={[0.04, 0.005, 0.05]} c="#2a5fb0" />
    </group>
  );
}

/** Faro da cantiere su treppiede (solo emissivo, nessuna luce vera). 0.6 x 0.6. */
export function WorkLight() {
  return (
    <group>
      <Floodlight c="#fff1c8" />
      <B p={[0.1, 0.02, 0.35]} s={[0.025, 0.025, 0.2]} c="#e8a020" r={[0, 0.4, 0]} />
    </group>
  );
}
