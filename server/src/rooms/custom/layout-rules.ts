// Regole di posizione usate solo dai test (layout.test.ts, environments.test.ts): dentro la stanza, fuori dai mobili,
// senza sovrapposizioni, raggiungibile a piedi dal punto di partenza.
export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Placed = { id: string; box: Box };
type Size = { width: number; depth: number };

const R = 0.3; // raggio del giocatore
const REACH = 2.3; // il dito arriva a 2.5 m: un po' di margine
export const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

/** Ingombri dei mobili fissi. `engine` è web/src/game/engine/layouts.ts, importato dal test. */
export function decorBoxes(engine: any, layout: any): Placed[] {
  return layout.items.filter((it: any) => !engine.NO_COLLIDE.has(it.k)).map((it: any) => {
    const [w, d] = engine.itemSize(it);
    return { id: it.k, box: engine.footprint(it.x, it.z, w, d, it.ry ?? 0) as Box };
  });
}

export function placementProblems(L: Size, decor: Placed[], props: Placed[]): string[] {
  const problems: string[] = [];
  for (const { id, box } of props) {
    if (box.minX < -L.width / 2 || box.maxX > L.width / 2 || box.minZ < -L.depth / 2 || box.maxZ > L.depth / 2) problems.push(`${id} fuori stanza`);
    for (const d of decor) if (overlap(box, d.box)) problems.push(`${id} dentro ${d.id}`);
    for (const o of props) if (o.id < id && overlap(box, o.box)) problems.push(`${id} sovrapposta a ${o.id}`);
  }
  return problems;
}

/** Id dei bersagli che non si raggiungono dalla partenza; ["partenza"] se la partenza stessa è occupata. */
export function unreachable(L: Size, boxes: Box[], targets: { id: string; x: number; z: number }[]): string[] {
  const step = 0.2;
  const nx = Math.floor(L.width / step), nz = Math.floor(L.depth / step);
  const cx = (i: number) => -L.width / 2 + (i + 0.5) * step;
  const cz = (j: number) => -L.depth / 2 + (j + 0.5) * step;
  const free = (x: number, z: number) =>
    Math.abs(x) <= L.width / 2 - R && Math.abs(z) <= L.depth / 2 - R &&
    !boxes.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R);
  const seen = new Set<number>();
  const si = Math.floor((0 + L.width / 2) / step), sj = Math.floor((L.depth / 2 - 1.2 + L.depth / 2) / step);
  if (!free(cx(si), cz(sj))) return ["partenza"];
  const q = [[si, sj]];
  seen.add(sj * nx + si);
  while (q.length) {
    const [i, j] = q.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen.has(b * nx + a) || !free(cx(a), cz(b))) continue;
      seen.add(b * nx + a);
      q.push([a, b]);
    }
  }
  const cells = [...seen];
  return targets.filter((t) => !cells.some((k) => Math.hypot(cx(k % nx) - t.x, cz(Math.floor(k / nx)) - t.z) <= REACH)).map((t) => t.id);
}
