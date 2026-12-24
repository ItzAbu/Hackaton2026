// Tracciato dei cavi e dei tubi sulla parete: percorso più breve su una griglia, ad angoli retti.
// Un cavo già posato non si sposta mai: i nuovi gli passano accanto, su un'altra corsia.
import type { NetworkData, NetworkLink } from "../../../types/api";
import { terminalPlates, terminalSpots, type Route, type TerminalSpot, type XY } from "./wall";

const STEP = 0.035; // corsia: un filo da 2,5 mm² (28 mm disegnati) e un po' di aria
const X0 = -1.54, Y0 = 0.6, COLS = 89, ROWS = 48;
const CELLS = COLS * ROWS;
const COST = { turn: 5, own: 1, part: 9, label: 6, terminal: 60, over: 45, beside: 1.5, cross: 3 };

const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
const cellAt = (x: number, y: number) => clamp(Math.round((y - Y0) / STEP), ROWS - 1) * COLS + clamp(Math.round((x - X0) / STEP), COLS - 1);
const xOf = (c: number) => X0 + (c % COLS) * STEP;
const yOf = (c: number) => Y0 + Math.floor(c / COLS) * STEP;

interface Ground { part: Int16Array; terminal: Int16Array; label: Uint8Array }

/** Che cosa c'è in ogni punto: componente, morsetto (indice, -1 = nessuno), scritta. */
function groundOf(data: NetworkData, spots: TerminalSpot[]): Ground {
  const part = new Int16Array(CELLS), terminal = new Int16Array(CELLS), label = new Uint8Array(CELLS);
  const tags = data.nodes.flatMap(terminalPlates);
  for (let c = 0; c < CELLS; c++) {
    const x = xOf(c), y = yOf(c);
    const inside = (r: { x: number; y: number; w: number; h: number }) => Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.h / 2;
    part[c] = data.nodes.findIndex(inside);
    terminal[c] = spots.findIndex((t) => Math.hypot(x - t.x, y - t.y) < 0.055);
    label[c] = tags.some(inside) ? 1 : 0;
  }
  return { part, terminal, label };
}

/** Coda di priorità: [costo, stato]. */
class Heap {
  private items: [number, number][] = [];
  get size() { return this.items.length; }
  push(key: number, state: number) {
    const a = this.items;
    let i = a.push([key, state]) - 1;
    for (let up = (i - 1) >> 1; i > 0 && a[up][0] > a[i][0]; up = (i - 1) >> 1) {
      [a[up], a[i]] = [a[i], a[up]];
      i = up;
    }
  }
  pop(): number {
    const a = this.items, top = a[0][1], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0, k = 1; k < a.length; k = 2 * i + 1) {
        if (k + 1 < a.length && a[k + 1][0] < a[k][0]) k++;
        if (a[k][0] >= a[i][0]) break;
        [a[k], a[i]] = [a[i], a[k]];
        i = k;
      }
    }
    return top;
  }
}

/** Celle da start a end. Uno stato è cella * 2 + verso (0 orizzontale, 1 verticale). */
function findPath(start: number, end: number, stepCost: (cell: number, dir: number) => number): number[] {
  const cost = new Float32Array(CELLS * 2).fill(Infinity), from = new Int32Array(CELLS * 2).fill(-1);
  const ex = end % COLS, ey = Math.floor(end / COLS);
  const left = (c: number) => Math.abs((c % COLS) - ex) + Math.abs(Math.floor(c / COLS) - ey);
  const heap = new Heap();
  for (const dir of [0, 1]) {
    cost[start * 2 + dir] = 0;
    heap.push(left(start), start * 2 + dir);
  }
  while (heap.size) {
    const state = heap.pop(), cell = state >> 1, dir = state & 1;
    if (cell === end) {
      const cells: number[] = [];
      for (let s = state; s >= 0; s = from[s]) cells.push(s >> 1);
      return cells.reverse();
    }
    const col = cell % COLS;
    for (const [move, to] of [[-1, 0], [1, 0], [-COLS, 1], [COLS, 1]]) {
      const next = cell + move;
      if (next < 0 || next >= CELLS || (to === 0 && col === (move < 0 ? 0 : COLS - 1))) continue;
      const c = cost[state] + (to === dir ? 0 : COST.turn) + stepCost(next, to), s = next * 2 + to;
      if (c >= cost[s]) continue;
      cost[s] = c;
      from[s] = state;
      heap.push(c + left(next), s);
    }
  }
  return [start, end]; // non succede: la griglia è tutta collegata
}

/** Da celle a spigoli: gli estremi stanno esattamente sui morsetti, il primo e l'ultimo tratto sono in asse con loro. */
function corners(cells: number[], a: TerminalSpot, b: TerminalSpot): XY[] {
  const turns = cells.filter((c, i) => i > 0 && i < cells.length - 1 && c - cells[i - 1] !== cells[i + 1] - c);
  const points = turns.map((c): XY => [xOf(c), yOf(c)]);
  if (points.length) {
    const flat = (i: number) => Math.abs(cells[i + 1] - cells[i]) === 1; // tratto orizzontale
    if (flat(0)) points[0][1] = a.y;
    else points[0][0] = a.x;
    if (flat(cells.length - 2)) points[points.length - 1][1] = b.y;
    else points[points.length - 1][0] = b.x;
  }
  return [[a.x, a.y], ...points, [b.x, b.y]];
}

export function cableRoutes(data: NetworkData, links: NetworkLink[]): Route[] {
  if (!links.length) return [];
  const spots = terminalSpots(data), ground = groundOf(data, spots);
  /** punti occupati: [0] da tratti orizzontali, [1] da tratti verticali */
  const used = [new Uint8Array(CELLS), new Uint8Array(CELLS)];
  return links.flatMap((link, index) => {
    const a = spots.findIndex((t) => t.ref === link.from), b = spots.findIndex((t) => t.ref === link.to);
    if (a < 0 || b < 0) return [];
    const size = data.materials.find((m) => m.id === link.material)?.size ?? 0.02;
    const wide = Math.round(size / 2 / STEP); // corsie in più occupate da ogni lato
    const parts = [spots[a], spots[b]].map((t) => data.nodes.indexOf(t.node));
    const end = cellAt(spots[b].x, spots[b].y);

    const cells = findPath(cellAt(spots[a].x, spots[a].y), end, (cell, dir) => {
      if (cell === end) return 1;
      const side = dir === 0 ? COLS : 1, part = ground.part[cell], terminal = ground.terminal[cell];
      let c = 1 + (ground.label[cell] ? COST.label : 0);
      if (part >= 0) c += parts.includes(part) ? COST.own : COST.part;
      if (terminal >= 0 && terminal !== a && terminal !== b) c += COST.terminal;
      let over = false;
      for (let k = -wide; k <= wide; k++) over ||= !!used[dir][cell + k * side];
      if (over) c += COST.over;
      else if (used[dir][cell - (wide + 1) * side] || used[dir][cell + (wide + 1) * side]) c += COST.beside;
      return used[1 - dir][cell] ? c + COST.cross : c;
    });
    for (let i = 1; i < cells.length; i++) {
      const dir = Math.abs(cells[i] - cells[i - 1]) === 1 ? 0 : 1, side = dir === 0 ? COLS : 1;
      for (const c of [cells[i - 1], cells[i]]) for (let k = -wide; k <= wide; k++) used[dir][c + k * side] = 1;
    }
    return [{ index, material: link.material, size, points: corners(cells, spots[a], spots[b]) }];
  });
}
