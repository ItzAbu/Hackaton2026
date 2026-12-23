import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type AmbientLight, type DirectionalLight, type Fog, type Group, type HemisphereLight, type Mesh, type MeshStandardMaterial, type PointLight } from "three";
import { reducedMotion } from "../anim";
import type { LayoutDef } from "../layouts";

/** Stato delle luci di una stanza da cantiere (def.site): 1 = accese, 0 = spente. Lo leggono faretti e plafoniere (LampFace, CeilPanel). */
export const lamps = { k: 1 };

type V3 = [number, number, number];

/** tempo di accensione/spegnimento (s), e intensità delle luci spente rispetto a quelle accese: sopra 1 perché OFF_TINT è scuro, sotto porta e arredi non si riconoscono */
const FADE_S = 0.8;
const OFF_LEVEL = 1.6;
const OFF_TINT = "#5d6e80";
const OFF_BG = "#1c2530";
const OFF_LAMP = "#4a5560";

/** Luci di una stanza da cantiere (def.site): accese con i valori del layout, spente (penombra blu-grigia, nebbia più vicina)
 *  finché non sono risolti tutti gli enigmi. Un faro d'emergenza arancio resta acceso con le luci spente.
 *  Montare con key={room.id}: ogni stanza parte dal suo stato senza dissolvenza. */
export function RoomLights({ def, lit }: { def: LayoutDef; lit: boolean }) {
  const bg = useRef<Color>(null);
  const fog = useRef<Fog>(null);
  const amb = useRef<AmbientLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const dir = useRef<DirectionalLight>(null);
  const ember = useRef<PointLight>(null);
  const emberLamp = useRef<Group>(null);
  const started = useRef(false);
  const reduced = useMemo(() => reducedMotion(), []);
  const onBg = useMemo(() => new Color(def.bg), [def.bg]);
  const offBg = useMemo(() => new Color(OFF_BG), []);
  const offTint = useMemo(() => new Color(OFF_TINT), []);
  const offGround = useMemo(() => new Color(OFF_LAMP), []);
  const onAmb = useMemo(() => new Color(def.amb[0]), [def.amb]);
  const onHemiSky = useMemo(() => new Color(def.hemi[0]), [def.hemi]);
  const onHemiGround = useMemo(() => new Color(def.hemi[1]), [def.hemi]);
  const onDir = useMemo(() => new Color(def.dir[0]), [def.dir]);
  const fogOn = def.fog ?? [10, 42];

  // lo stato spento è blu-grigio: lo sfondo, la nebbia e le luci passano dal colore del layout a quello spento
  useEffect(() => () => {
    lamps.k = 1;
  }, []);

  useFrame((_, delta) => {
    const target = lit ? 1 : 0;
    if (!started.current || reduced) {
      lamps.k = target;
      started.current = true;
    } else {
      const step = Math.min(delta, 0.1) / FADE_S;
      lamps.k = target > lamps.k ? Math.min(target, lamps.k + step) : Math.max(target, lamps.k - step);
    }
    const k = lamps.k;
    const s = OFF_LEVEL + (1 - OFF_LEVEL) * k;

    if (bg.current) bg.current.lerpColors(offBg, onBg, k);
    if (fog.current) {
      fog.current.color.copy(bg.current ?? onBg);
      fog.current.near = fogOn[0] * (0.5 + 0.5 * k);
      fog.current.far = fogOn[1] * (0.45 + 0.55 * k);
    }
    if (amb.current) {
      amb.current.intensity = def.amb[1] * s;
      amb.current.color.lerpColors(offTint, onAmb, k);
    }
    if (hemi.current) {
      hemi.current.intensity = def.hemi[2] * s;
      hemi.current.color.lerpColors(offTint, onHemiSky, k);
      hemi.current.groundColor.lerpColors(offGround, onHemiGround, k);
    }
    if (dir.current) {
      dir.current.intensity = def.dir[1] * 0.5 * s;
      dir.current.color.lerpColors(offTint, onDir, k);
    }
    if (ember.current) ember.current.intensity = 1.2 * (1 - k);
    if (emberLamp.current) emberLamp.current.visible = k < 1;
  });

  const emberPos: V3 = [0, def.height - 0.35, 0];
  return (
    <>
      <color attach="background" ref={bg} args={[def.bg]} />
      <fog attach="fog" ref={fog} args={[def.bg, fogOn[0], fogOn[1]]} />
      <ambientLight ref={amb} intensity={def.amb[1]} color={def.amb[0]} />
      <hemisphereLight ref={hemi} args={[def.hemi[0], def.hemi[1], def.hemi[2]]} />
      <directionalLight ref={dir} position={[0, 8, 1]} intensity={def.dir[1] * 0.5} color={def.dir[0]} />
      {/* faro d'emergenza appeso al soffitto: c'è solo finché le luci non sono tornate del tutto */}
      <pointLight ref={ember} position={emberPos} color="#ff7a2a" intensity={0} distance={7} decay={2} />
      <group ref={emberLamp} position={emberPos}>
        <mesh>
          <boxGeometry args={[0.16, 0.1, 0.16]} />
          <meshBasicMaterial color="#ff7a2a" />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.03, 0.3, 0.03]} />
          <meshBasicMaterial color="#15181c" />
        </mesh>
      </group>
    </>
  );
}

/** Faccia luminosa (faretto, plafoniera): emissiva con le luci accese, grigio-blu e spenta con le luci spente. */
export function LampFace({ p, s, c, e, ei }: { p: V3; s: V3; c: string; e: string; ei: number }) {
  const ref = useRef<Mesh>(null);
  const on = useMemo(() => new Color(c), [c]);
  const off = useMemo(() => new Color(OFF_LAMP), []);
  useFrame(() => {
    const m = ref.current?.material as MeshStandardMaterial | undefined;
    if (!m) return;
    m.emissiveIntensity = ei * lamps.k;
    m.color.lerpColors(off, on, lamps.k);
  });
  return (
    <mesh ref={ref} position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} emissive={e} emissiveIntensity={ei} roughness={0.85} metalness={0} />
    </mesh>
  );
}
