import type { PatternKind } from "./textures";
import { CANTIERE_DEFS, CANTIERE_PROP_SIZE, isSiteKind, SITE_NO_COLLIDE, SITE_SIZES, type SiteKind, type SiteSpec } from "./cantiere/layouts";
import { isOfficeKind, OFFICE_NO_COLLIDE, OFFICE_PROP_SIZE, OFFICE_SIZES, UFFICIO_DEFS, type OfficeKind } from "./ufficio/layouts";
import { ASSISTENZA_DEFS } from "./ufficio/assistenza";
import { COMMERCIO_DEFS } from "./ufficio/commercio";

export type Kind =
  | "counter" | "chair" | "plant" | "desk" | "divider" | "cabinet" | "table" | "screen"
  | "rack" | "bigdesk" | "shelf" | "rug" | "frame" | "window" | "armchair" | "tray"
  | SiteKind | OfficeKind;

/** Mobile decorativo non interattivo generato dal motore. ry in radianti (fronte = +z). */
export interface Item {
  k: Kind;
  x: number;
  z: number;
  ry?: number;
  w?: number;
  d?: number;
  /** altezza (solo oggetti coperti da telo del cantiere) */
  h?: number;
  /** quota (solo per oggetti a parete o a soffitto) */
  y?: number;
  /** colore opzionale (tappeti, colline dei quadri) */
  c?: string;
}

export interface Palette {
  wood: string;
  top: string;
  fabric: string;
  metal: string;
  accent: string;
}

export interface LayoutDef {
  width: number;
  depth: number;
  height: number;
  doorWall: "north";
  bg: string;
  wall: string;
  /** fascia bassa delle pareti (boiserie) */
  low?: { h: number; c1: string; c2: string; kind: PatternKind };
  skirt: string;
  floor: { kind: PatternKind; c1: string; c2: string; tile: number };
  ceil: { c1: string; c2: string; tile: number };
  glass?: "east";
  amb: [string, number];
  hemi: [string, string, number];
  dir: [string, number];
  fixtures: { pos: [number, number][]; size: [number, number]; color: string; housing: string };
  pal: Palette;
  items: Item[];
  /** nebbia [vicino, lontano]: se manca, quella predefinita */
  fog?: [number, number];
  /** ufficio in costruzione (gioco dell'elettricista): muri, soffitto e pavimento da cantiere */
  site?: SiteSpec;
}

const P = Math.PI;
const H = P / 2;

const reception: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#2a2018", wall: "#e6dbbc", skirt: "#5a3a26",
  low: { h: 0.9, c1: "#8a5a38", c2: "#774a2c", kind: "stripes" },
  floor: { kind: "noise", c1: "#6a3238", c2: "#592a30", tile: 1.5 },
  ceil: { c1: "#e4dac2", c2: "#c8bc9e", tile: 1.25 },
  amb: ["#f5dcb4", 0.85], hemi: ["#f6e6c8", "#7a5a44", 0.4], dir: ["#f6e0bc", 0.65],
  fixtures: { pos: [[-2.5, -1.5], [2.5, -1.5], [-2.5, 2], [2.5, 2]], size: [0.7, 0.7], color: "#f6e2b0", housing: "#6b4a30" },
  pal: { wood: "#6a3a28", top: "#c9a46a", fabric: "#2f5a6a", metal: "#4a4440", accent: "#b8863a" },
  items: [
    { k: "counter", x: -3, z: -3.1, w: 3.4 },
    { k: "chair", x: 4.4, z: -1.6, ry: -H },
    { k: "chair", x: 4.4, z: -0.6, ry: -H },
    { k: "chair", x: 4.4, z: 0.4, ry: -H },
    { k: "plant", x: -4.4, z: 3.3 },
    { k: "plant", x: 4.4, z: 3.3 },
    { k: "plant", x: 4.4, z: -3.4 },
    { k: "rug", x: 0, z: 0.8, w: 4, d: 2.4, c: "#7a4a50" },
    { k: "cabinet", x: -4.7, z: 0.6, ry: H },
    { k: "frame", x: 3.2, z: -3.97, y: 1.8, w: 1.2 },
    { k: "frame", x: -4.97, z: -1.4, y: 1.8, ry: H, w: 1.0 },
  ],
};

const openSpace: LayoutDef = {
  width: 14, depth: 10, height: 3, doorWall: "north",
  bg: "#262a2e", wall: "#e0d6b6", skirt: "#7a6c58",
  floor: { kind: "checker", c1: "#b58340", c2: "#a6763a", tile: 1.5 },
  ceil: { c1: "#cfcfc6", c2: "#b4b4ab", tile: 1.25 },
  amb: ["#f3efe2", 0.8], hemi: ["#f0ecdc", "#a58a5a", 0.4], dir: ["#eaf2ff", 0.9],
  fixtures: {
    pos: [-4.5, 0, 4.5].flatMap((x) => [-3, 0, 3].map((z) => [x, z] as [number, number])),
    size: [1.7, 0.4], color: "#eaf4ff", housing: "#8d949a",
  },
  pal: { wood: "#8a6a46", top: "#d9d4c4", fabric: "#5a7a9a", metal: "#8e949a", accent: "#c0504a" },
  items: [
    ...[-5.5, 5.5].flatMap((x) =>
      [-2.5, -0.5, 1.5].flatMap((z): Item[] => [
        { k: "desk", x, z },
        { k: "divider", x, z: z - 0.5, w: 1.8, d: 0.08 },
        { k: "divider", x: x > 0 ? x - 0.95 : x + 0.95, z, ry: H, w: 1.2, d: 0.08 },
        { k: "chair", x, z: z + 0.85, ry: P },
      ]),
    ),
    { k: "cabinet", x: -4, z: -4.7 }, { k: "cabinet", x: -3.1, z: -4.7 },
    { k: "cabinet", x: 4, z: -4.7 }, { k: "cabinet", x: 4.9, z: -4.7 },
    { k: "plant", x: -6.5, z: 4.4 }, { k: "plant", x: 6.5, z: 4.4 },
    { k: "frame", x: -2.5, z: -4.97, y: 1.8 }, { k: "frame", x: 2.5, z: -4.97, y: 1.8 },
  ],
};

const riunioni: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#c4d4d0", wall: "#e8e2cc", skirt: "#5a6068",
  floor: { kind: "noise", c1: "#667282", c2: "#576373", tile: 1.5 },
  ceil: { c1: "#e6e6de", c2: "#c6c6bc", tile: 1.25 },
  glass: "east",
  amb: ["#eeeadc", 0.8], hemi: ["#f2f0e2", "#5e6672", 0.4], dir: ["#fff6e6", 0.75],
  fixtures: { pos: [[-1.5, 0], [1.5, 0]], size: [1.0, 3.4], color: "#f6f4e8", housing: "#9a9e9c" },
  pal: { wood: "#9a8a76", top: "#b89c78", fabric: "#2f4a6a", metal: "#6a7480", accent: "#3a8ab8" },
  items: [
    { k: "table", x: 0, z: 0, w: 4.6, d: 1.5 },
    ...[-1.6, 0, 1.6].flatMap((x): Item[] => [
      { k: "chair", x, z: -1.15 },
      { k: "chair", x, z: 1.15, ry: P },
    ]),
    { k: "chair", x: 2.9, z: 0, ry: -H },
    { k: "chair", x: -2.9, z: 0, ry: H },
    { k: "screen", x: -4.95, z: 0, y: 1.9, ry: H, w: 3 },
    { k: "plant", x: -4.4, z: -3.4 },
    { k: "plant", x: 4.4, z: 3.4 },
    { k: "frame", x: -2.5, z: -3.97, y: 1.8, w: 1.4 },
  ],
};

const server: LayoutDef = {
  width: 12, depth: 10, height: 3.2, doorWall: "north",
  bg: "#0c1218", wall: "#3a4852", skirt: "#1a232b",
  low: { h: 0.5, c1: "#2a3640", c2: "#1e2830", kind: "tiles" },
  floor: { kind: "tiles", c1: "#7c868e", c2: "#4e565c", tile: 0.6 },
  ceil: { c1: "#242e36", c2: "#161d24", tile: 1.2 },
  amb: ["#a8bccc", 0.55], hemi: ["#a4b8c8", "#18242e", 0.3], dir: ["#dce8f4", 0.5],
  fixtures: {
    pos: [-2.5, 2.5].flatMap((x) => [-3, 0, 3].map((z) => [x, z] as [number, number])),
    size: [0.25, 3.2], color: "#eaf2fa", housing: "#2a343c",
  },
  pal: { wood: "#2a343c", top: "#3a4650", fabric: "#2a343c", metal: "#3c464e", accent: "#5ad8e8" },
  items: [
    ...[-3.4, -2.3, -1.2, -0.1, 1.0].flatMap((z): Item[] => [
      { k: "rack", x: -5.2, z, ry: H },
      { k: "rack", x: 5.2, z, ry: -H },
    ]),
    { k: "tray", x: -5.2, z: -1, y: 2.95, w: 0.5, d: 9.4 },
    { k: "tray", x: 5.2, z: -1, y: 2.95, w: 0.5, d: 9.4 },
    { k: "tray", x: 0, z: -2, y: 2.85, w: 10.4, d: 0.5 },
    { k: "tray", x: 0, z: 2, y: 2.85, w: 10.4, d: 0.5 },
  ],
};

const direzione: LayoutDef = {
  width: 10, depth: 10, height: 3.2, doorWall: "north",
  bg: "#2a1e16", wall: "#cdb88e", skirt: "#3a2616",
  low: { h: 2.0, c1: "#5a3a24", c2: "#4a2e1c", kind: "stripes" },
  floor: { kind: "stripes", c1: "#7a5a3c", c2: "#66482e", tile: 1.0 },
  ceil: { c1: "#e0d2b4", c2: "#c8b894", tile: 1.25 },
  amb: ["#f4d4a6", 0.8], hemi: ["#f4e0bc", "#5a4026", 0.4], dir: ["#f4d8aa", 0.65],
  fixtures: { pos: [[2.5, -3.3], [-1, 1.2], [1.5, 1.2]], size: [0.5, 0.5], color: "#ffcf8a", housing: "#4a3018" },
  pal: { wood: "#5a3a20", top: "#7a5030", fabric: "#6a2a2a", metal: "#a88a4a", accent: "#d8b060" },
  items: [
    { k: "bigdesk", x: 2.5, z: -3.3, w: 2.5, d: 1.1 },
    { k: "armchair", x: 2.5, z: -4.2 },
    { k: "shelf", x: -4.75, z: -2.5, ry: H },
    { k: "shelf", x: -4.75, z: 1.0, ry: H },
    { k: "rug", x: 0, z: 1.2, w: 4, d: 3, c: "#6a3a3a" },
    { k: "armchair", x: 3.4, z: 1.6, ry: -H },
    { k: "armchair", x: 3.4, z: 3.0, ry: -H },
    { k: "window", x: 4.97, z: 0, y: 1.8, ry: -H, w: 3 },
    { k: "plant", x: -4.3, z: 4.3 },
    { k: "plant", x: 4.4, z: -4.3 },
    { k: "frame", x: -3, z: -4.97, y: 2.0, w: 1.3 },
  ],
};

export const LAYOUT_DEFS: Record<string, LayoutDef> = {
  reception,
  "open-space": openSpace,
  "sala-riunioni": riunioni,
  "sala-server": server,
  "ufficio-direzione": direzione,
  ...CANTIERE_DEFS,
  ...UFFICIO_DEFS,
  ...ASSISTENZA_DEFS,
  ...COMMERCIO_DEFS,
};

export function resolveLayout(id: string): { id: string; def: LayoutDef } {
  const key = Object.prototype.hasOwnProperty.call(LAYOUT_DEFS, id) ? id : "open-space";
  return { id: key, def: LAYOUT_DEFS[key] };
}

/** Dimensioni dei layout: stanza centrata in (0,0), porta sulla parete nord (z = -depth/2). */
export const LAYOUTS: Record<string, { width: number; depth: number; height: number; doorWall: "north" }> =
  Object.fromEntries(
    Object.entries(LAYOUT_DEFS).map(([k, v]) => [k, { width: v.width, depth: v.depth, height: v.height, doorWall: v.doorWall }]),
  );

/** Dimensioni predefinite [larghezza, profondità, altezza] per tipo di mobile. */
export const SIZES: Record<Kind, [number, number, number]> = {
  ...SITE_SIZES, ...OFFICE_SIZES,
  counter: [3.2, 0.8, 1.1], chair: [0.5, 0.5, 0.9], plant: [0.6, 0.6, 1.5], desk: [1.6, 0.8, 0.75],
  divider: [1.8, 0.08, 1.35], cabinet: [0.8, 0.5, 1.4], table: [4, 1.4, 0.76], screen: [3, 0.06, 1.7],
  rack: [0.9, 0.8, 2.2], bigdesk: [2.4, 1.1, 0.78], shelf: [2.4, 0.4, 2.4], rug: [3, 2, 0.02],
  frame: [1.1, 0.05, 0.8], window: [3, 0.05, 1.4], armchair: [0.8, 0.8, 0.9], tray: [1, 0.5, 0.1],
};

export const NO_COLLIDE: ReadonlySet<Kind> = new Set<Kind>(["rug", "frame", "screen", "window", "tray", ...SITE_NO_COLLIDE, ...OFFICE_NO_COLLIDE]);

export { isOfficeKind, isSiteKind };

export interface Box { minX: number; maxX: number; minZ: number; maxZ: number }

/** Bounding box 2D (x/z) di un rettangolo w x d ruotato di ry attorno a (x,z). */
export function footprint(x: number, z: number, w: number, d: number, ry = 0): Box {
  const c = Math.abs(Math.cos(ry));
  const s = Math.abs(Math.sin(ry));
  const hx = (c * w + s * d) / 2;
  const hz = (s * w + c * d) / 2;
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz };
}

export function itemSize(it: Item): [number, number, number] {
  const [w, d, h] = SIZES[it.k];
  return [it.w ?? w, it.d ?? d, it.h ?? h];
}

/** Ingombro delle prop interattive [larghezza, profondità] (la porta sta nel muro: nessun ingombro). */
export const PROP_SIZE: Record<string, [number, number]> = {
  terminal: [1.7, 0.9], desk: [2.0, 0.9], whiteboard: [2.6, 0.4], "server-rack": [1, 0.85],
  "log-monitor": [1.9, 0.9], cabinet: [0.9, 0.6], plant: [0.6, 0.6], "install-wall": [3.2, 0.3],
  ...CANTIERE_PROP_SIZE, ...OFFICE_PROP_SIZE,
};
