import { useLayoutEffect, useRef } from "react";
import { Color, Object3D, type InstancedMesh } from "three";

/** [x, y, z, larghezza, altezza, profondità, colore, rotazione z?] */
export type Cell = [number, number, number, number, number, number, string, number?];

/** Tante scatole ferme in una sola istanza GPU: un faldone in più non costa un disegno in più.
 *  `matte`: materiale senza riflessi, più leggero, per le scene con molte scatole vicine.
 *  `cells` va creato una volta sola (costante di modulo o useMemo). */
export function Boxes({ cells, metal = 0, rough = 0.85, matte }: { cells: Cell[]; metal?: number; rough?: number; matte?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const col = new Color();
    cells.forEach(([x, y, z, w, h, d, c, rz], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(0, 0, rz ?? 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.set(c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [cells]);
  return (
    <instancedMesh key={cells.length} ref={ref} args={[undefined, undefined, cells.length]}>
      <boxGeometry />
      {matte ? <meshLambertMaterial /> : <meshStandardMaterial roughness={rough} metalness={metal} />}
    </instancedMesh>
  );
}

const BINDERS = ["#2f5d50", "#8a2f2a", "#27466b", "#b9822c", "#43474a", "#6f4f34"];

/** Fila di faldoni in piedi tra x0 e x1, appoggiati a quota y: dorso con etichetta e foro; ogni tanto manca uno e il vicino si inclina.
 *  zf = fronte dei dorsi. `skip`: posto lasciato libero (il faldone che si muove). */
export function binderRow(x0: number, x1: number, y: number, zf: number, seed: number, depth = 0.26, skip = -1): Cell[] {
  const out: Cell[] = [];
  const step = 0.088;
  const n = Math.floor((x1 - x0) / step);
  for (let i = 0; i < n; i++) {
    const r = (i * 7 + seed * 5) % 11;
    if (i === skip || r === 10) continue;
    const x = x0 + (i + 0.5) * step;
    const h = r % 4 === 3 ? 0.29 : 0.32;
    const lean = r === 9 && i > 0 && i < n - 1 ? 0.05 : 0;
    // blocchi dello stesso colore: gli archivi veri sono ordinati per anno
    const c = BINDERS[(Math.floor(i / 4) + seed) % BINDERS.length];
    out.push([x, y + h / 2, zf - depth / 2, 0.076, h, depth, c, lean]);
    out.push([x, y + h * 0.66, zf + 0.002, 0.054, 0.11, 0.005, "#f2eee0", lean]);
    out.push([x, y + h * 0.69, zf + 0.005, 0.036, 0.008, 0.003, "#4a4a48", lean]);
    out.push([x, y + 0.06, zf + 0.002, 0.024, 0.024, 0.005, "#c9ccce", lean]);
  }
  return out;
}
