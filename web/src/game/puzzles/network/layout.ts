// Posizioni dello schema 2D: componenti in griglia come sulla parete, morsetti grandi abbastanza per un dito, cavi ad angoli retti.
// Misure in pixel alla grandezza minima: lo schema si può ingrandire, mai rimpicciolire.
import type { NetworkData, NetworkLink, NetworkNode, NetworkTerminal } from "../../../types/api";
import { addressFields } from "./config";
import { isMount } from "./mounts";

const TOUCH = 46;
const WIDE = 80; // morsetti con un nome lungo ("Attacco acqua fredda")
const TALL = 60;
const NAME = 30;
const LINE = 18; // una riga di indirizzo sotto il nome
const NODE_MIN = 116;
const GUTTER = 34;
const CHANNEL = 58;
const EDGE = 8;

interface Rect { x: number; y: number; w: number; h: number }
/** nameY: centro del nome, tra i morsetti di sopra e quelli di sotto (dal bordo alto del componente) */
export interface NodeBox extends Rect { node: NetworkNode; nameY: number }
/** channel: corridoio orizzontale (0 sopra la prima riga) dove escono i cavi del morsetto; exitY: bordo da cui partono */
export interface TerminalBox extends Rect { ref: string; node: NetworkNode; terminal: NetworkTerminal; up: boolean; channel: number; exitY: number }
export interface BoardLayout {
  width: number; height: number;
  nodes: NodeBox[]; terminals: TerminalBox[];
  channels: { y: number; h: number }[];
  /** centro dei passaggi verticali tra le colonne */
  gutters: number[];
}
/** at: dove sta il numero del cavo */
export interface Wire { index: number; link: NetworkLink; d: string; at: { x: number; y: number } }

const uniq = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);
const isLong = (t: NetworkTerminal) => t.label.length > 7 || t.label.split(" ").some((word) => word.length > 5); // "Porta 1" sta in un morsetto corto
const slot = (t: NetworkTerminal) => (isLong(t) ? WIDE : TOUCH);
const rowWidth = (ts: NetworkTerminal[]) => ts.reduce((n, t) => n + slot(t), 0);
const rowHeight = (ts: NetworkTerminal[]) => (ts.length === 0 ? 0 : ts.some(isLong) ? TALL : TOUCH);

/** Morsetti sul bordo alto e sul bordo basso, da sinistra a destra come sulla parete. Le due file di porte di uno switch possono stare tutte sotto il centro. */
const sides = ({ terminals, fields }: NetworkNode) => {
  const ys = terminals.map((t) => t.y), low = Math.min(...ys), high = Math.max(...ys), middle = fields && low < high ? (low + high) / 2 : 0;
  const row = (up: boolean) => terminals.filter((t) => t.y > middle === up).sort((a, b) => a.x - b.x);
  return { top: row(true), bottom: row(false) };
};
/** point: sta in un punto di fissaggio, sotto il nome c'è il numero del punto; se è libero si tocca */
const nodeSize = (n: NetworkNode, point: boolean) => {
  const { top, bottom } = sides(n), ips = addressFields(n).length;
  const min = ips > 1 ? 182 : ips ? 146 : NODE_MIN, name = n.fields?.length ? Math.max(TOUCH, NAME + LINE * ips) : point ? TOUCH : NAME;
  return { w: Math.max(min, rowWidth(top) + 8, rowWidth(bottom) + 8), h: rowHeight(top) + name + rowHeight(bottom) };
};

export function boardLayout(data: NetworkData): BoardLayout {
  const { nodes } = data, sizeOf = (n: NetworkNode) => nodeSize(n, isMount(data, n.id));
  const xs = uniq(nodes.map((n) => n.x)), ys = uniq(nodes.map((n) => -n.y));
  const row = (n: NetworkNode) => ys.indexOf(-n.y);
  const largest = (ns: NetworkNode[], side: "w" | "h") => Math.max(...ns.map((n) => sizeOf(n)[side]));

  const gutters = [GUTTER / 2], centers: number[] = [];
  let x = GUTTER;
  for (const cx of xs) {
    const w = largest(nodes.filter((n) => n.x === cx), "w");
    centers.push(x + w / 2);
    x += w + GUTTER;
    gutters.push(x - GUTTER / 2);
  }

  // un corridoio dove non esce nessun morsetto resta sottile
  const exits = new Set(nodes.flatMap((n) => { const { top, bottom } = sides(n); return [top.length ? row(n) : -1, bottom.length ? row(n) + 1 : -1]; }));
  const channels = [{ y: 0, h: exits.has(0) ? CHANNEL : EDGE }], tops: number[] = [];
  ys.forEach((_, r) => {
    const above = channels[r];
    tops.push(above.y + above.h);
    channels.push({ y: above.y + above.h + largest(nodes.filter((n) => row(n) === r), "h"), h: exits.has(r + 1) ? CHANNEL : EDGE });
  });
  const last = channels[ys.length];

  const boxes = nodes.map((node): NodeBox => {
    const { w } = sizeOf(node), { top, bottom } = sides(node), r = row(node), h = channels[r + 1].y - tops[r];
    return { node, x: centers[xs.indexOf(node.x)] - w / 2, y: tops[r], w, h, nameY: (rowHeight(top) + h - rowHeight(bottom)) / 2 };
  });
  const terminals = boxes.flatMap(({ node, ...box }) => {
    const { top, bottom } = sides(node);
    return [top, bottom].flatMap((ts, side): TerminalBox[] => {
      const up = side === 0, h = rowHeight(ts), y = up ? box.y : box.y + box.h - h;
      let left = box.x + (box.w - rowWidth(ts)) / 2;
      return ts.map((terminal) => {
        const w = slot(terminal);
        left += w;
        return { ref: `${node.id}.${terminal.id}`, node, terminal, up, channel: row(node) + side, exitY: up ? y : y + h, x: left - w, y, w, h };
      });
    });
  });
  return { width: x, height: last.y + last.h, nodes: boxes, terminals, channels, gutters };
}

/** Il k-esimo di n, distribuiti attorno a center senza superare span. */
const spread = (k: number, n: number, center: number, span: number, step: number) => center + (k - (n - 1) / 2) * Math.min(step, span / Math.max(1, n - 1));

/** Tracciati dei cavi: ognuno ha la sua corsia nei corridoi e nei passaggi, così due cavi si incrociano ma non si coprono. */
export function wireRoutes(layout: BoardLayout, links: NetworkLink[]): Wire[] {
  const find = (ref: string) => layout.terminals.find((t) => t.ref === ref);
  const plans = links.flatMap((link, index) => {
    const a = find(link.from), b = find(link.to);
    if (!a || !b) return [];
    const mid = (t: TerminalBox) => t.x + t.w / 2;
    const detour = (g: number) => Math.abs(mid(a) - g) + Math.abs(g - mid(b));
    const gutter = a.channel === b.channel ? null : layout.gutters.reduce((best, g) => (detour(g) < detour(best) ? g : best));
    return [{ index, link, a, b, gutter }];
  });
  type Plan = (typeof plans)[number];
  const lane = (p: Plan, uses: (q: Plan) => boolean) => { const all = plans.filter(uses); return [all.indexOf(p), all.length] as const; };
  const exitX = (p: Plan, t: TerminalBox) => {
    const [k, n] = lane(p, (q) => q.a === t || q.b === t);
    return spread(k, n, t.x + t.w / 2 + (t.up ? 4 : -4), 26, 8);
  };
  const trackY = (p: Plan, channel: number) => {
    const [k, n] = lane(p, (q) => q.a.channel === channel || q.b.channel === channel);
    const c = layout.channels[channel];
    return spread(k, n, c.y + c.h / 2, c.h - 14, 11);
  };
  return plans.map((p) => {
    const { a, b, gutter, index, link } = p;
    const ax = exitX(p, a), bx = exitX(p, b), ay = trackY(p, a.channel), by = trackY(p, b.channel);
    const start = `M${ax} ${a.exitY}V${ay}`, end = `H${bx}V${b.exitY}`;
    // il numero sta sul tratto orizzontale più lungo, in un punto diverso da cavo a cavo
    const t = 0.2 + ((index * 0.28) % 0.6);
    if (gutter === null) return { index, link, d: start + end, at: { x: ax + (bx - ax) * t, y: ay } };
    const [k, n] = lane(p, (q) => q.gutter === gutter);
    const gx = spread(k, n, gutter, GUTTER - 10, 8);
    const [far, y] = Math.abs(ax - gx) > Math.abs(bx - gx) ? [ax, ay] : [bx, by];
    return { index, link, d: `${start}H${gx}V${by}${end}`, at: { x: gx + (far - gx) * t, y } };
  });
}
