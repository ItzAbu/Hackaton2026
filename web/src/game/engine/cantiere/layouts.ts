// Gioco dell'ELETTRICISTA: cinque "uffici in costruzione". Dati soltanto: il disegno sta in SiteShell.tsx e SiteDecor.tsx.
import type { Item, LayoutDef } from "../layouts";

export type SiteKind =
  | "scaffold" | "bucket" | "sacks" | "boards" | "toolbox" | "sawhorse" | "tape" | "sign" | "tarp" | "cardboard"
  | "covered" | "floodlight" | "lamp" | "duct" | "vduct" | "hangcables" | "jbox" | "panellight";

export type SiteWallName = "north" | "south" | "west" | "east";

/** Parete da cantiere. Le campate ("slot") sono larghe 1.2 m (un foglio di cartongesso) e si contano da sinistra
 *  guardando la parete da dentro: nord da ovest, sud da est, ovest da sud, est da nord. */
export interface SiteWall {
  /** drywall = fogli di cartongesso grezzo; studs = solo montanti; painted = tinteggiata fino a paintH, sopra cartongesso */
  style: "drywall" | "studs" | "painted";
  /** campate dove il foglio manca e si vedono i montanti metallici */
  holes?: number[];
  paint?: string;
  paintH?: number;
  /** telo di plastica teso davanti ai montanti */
  sheet?: boolean;
}

export interface SiteSpec {
  walls: Record<SiteWallName, SiteWall>;
  floor: "screed" | "parquet";
  /** colore del foglio di cartongesso e delle fughe stuccate */
  sheet: [string, string];
  /** colore della soletta a vista sopra il controsoffitto aperto */
  slab: string;
  /** rettangoli [x, z, larghezza, profondità] di controsoffitto ancora montato; il resto è aperto */
  panels: [number, number, number, number][];
  /** quantità di pulviscolo */
  dust: number;
}

export const SITE_SIZES: Record<SiteKind, [number, number, number]> = {
  scaffold: [1.6, 0.8, 2.4], bucket: [0.4, 0.4, 0.4], sacks: [0.7, 0.5, 0.4], boards: [1.2, 0.2, 2.4],
  toolbox: [0.5, 0.25, 0.25], sawhorse: [1.0, 0.4, 0.8], tape: [2.0, 0.1, 1.0], sign: [0.5, 0.05, 0.5],
  tarp: [2, 2, 0.02], cardboard: [2.4, 1.2, 0.01], covered: [1.6, 0.8, 0.9], floodlight: [0.6, 0.6, 1.9],
  lamp: [0.2, 0.2, 0.3], duct: [3, 0.3, 0.12], vduct: [0.1, 0.1, 3], hangcables: [0.3, 0.3, 1],
  jbox: [0.3, 0.15, 0.2], panellight: [0.6, 0.6, 0.05],
};

/** Senza ingombro: a parete, a soffitto, a terra (teli) o basse (nastro). */
export const SITE_NO_COLLIDE: readonly SiteKind[] = [
  "tape", "sign", "tarp", "cardboard", "lamp", "duct", "vduct", "hangcables", "jbox", "panellight",
];

const SITE_KINDS = new Set<string>(Object.keys(SITE_SIZES));
export const isSiteKind = (k: string): k is SiteKind => SITE_KINDS.has(k);

/** Ingombro [larghezza, profondità] delle prop dell'elettricista. Il retro di quadro e scatola sta contro il muro:
 *  la posizione della prop è il centro dell'ingombro (il muro sta a profondità/2 dietro). */
export const CANTIERE_PROP_SIZE: Record<string, [number, number]> = {
  "electrical-panel": [1.0, 0.3],
  "junction-box": [0.5, 0.3],
  "cable-reel": [0.8, 0.8],
  workbench: [1.8, 0.8],
  "blueprint-table": [1.6, 0.9],
  ladder: [0.6, 0.9],
  "work-light": [0.6, 0.6],
};

const P = Math.PI;
const H = P / 2;

const WARM = "#fff1c8";
const COLD = "#cfe6ff";

const ingresso: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#8c8576", wall: "#c9c4b6", skirt: "#6a665c",
  floor: { kind: "noise", c1: "#8d8f8e", c2: "#7a7c7b", tile: 2 },
  ceil: { c1: "#d8d4c6", c2: "#b4b0a2", tile: 1.25 },
  amb: ["#efe3cc", 0.85], hemi: ["#e8dcc4", "#5a5248", 0.4], dir: ["#fff0d8", 0.55],
  fog: [6, 36],
  fixtures: { pos: [], size: [1, 1], color: WARM, housing: "#444" },
  pal: { wood: "#a7845a", top: "#b89a70", fabric: "#5a6a76", metal: "#8e949a", accent: "#e0b020" },
  site: {
    walls: {
      north: { style: "drywall", holes: [1, 7] },
      west: { style: "studs" },
      east: { style: "drywall", holes: [3] },
      south: { style: "drywall" },
    },
    floor: "screed", sheet: ["#cfc9b8", "#ece8da"], slab: "#6d6c68",
    panels: [[0, 2.4, 10, 3.2], [3.5, -1.0, 3, 2.4]], dust: 90,
  },
  items: [
    { k: "scaffold", x: -4.0, z: -3.45 },
    { k: "bucket", x: -4.55, z: -2.55 }, { k: "bucket", x: -3.85, z: -2.5, c: "#c9c2b0" },
    { k: "boards", x: 4.2, z: -3.88 },
    { k: "sacks", x: 4.45, z: -3.0 },
    { k: "toolbox", x: -4.5, z: 3.6, ry: 0.2 },
    { k: "sawhorse", x: -3.55, z: 3.5 },
    { k: "floodlight", x: 4.4, z: 3.4, ry: -2.2 },
    { k: "tape", x: -2.5, z: -2.6, ry: H, w: 2.4 },
    { k: "tarp", x: 2.6, z: -0.2, w: 3.2, d: 2.6, ry: 0.1 },
    { k: "tarp", x: -3.4, z: 1.0, w: 2.0, d: 1.6, ry: -0.2 },
    { k: "sign", x: -2.0, z: -3.97, y: 1.7 },
    { k: "sign", x: -4.97, z: 1.8, y: 1.7, ry: H },
    { k: "lamp", x: 2.8, z: -1.6, y: 2.2 },
    { k: "lamp", x: -2.0, z: 0.8, y: 2.3 },
    { k: "duct", x: 0, z: -1.6, y: 2.62, w: 9.4 },
    { k: "duct", x: -3.3, z: -1.0, y: 2.78, w: 6, ry: H },
    { k: "hangcables", x: 1.6, z: -2.6, y: 1.8 },
    { k: "hangcables", x: -1.8, z: -1.6, y: 1.7 },
    { k: "jbox", x: -3.3, z: -3.3, y: 2.95 },
    { k: "vduct", x: -4.9, z: -1.0 },
  ],
};

const openspace: LayoutDef = {
  width: 14, depth: 10, height: 3, doorWall: "north",
  bg: "#8a8c8a", wall: "#c9c4b6", skirt: "#6a665c",
  floor: { kind: "noise", c1: "#92938f", c2: "#7f807c", tile: 2 },
  ceil: { c1: "#d6d6cc", c2: "#b0b0a6", tile: 1.25 },
  amb: ["#e9e6dc", 0.85], hemi: ["#e8ecf0", "#5c5a52", 0.4], dir: ["#f0f4ff", 0.7],
  fog: [7, 40],
  fixtures: { pos: [], size: [1, 1], color: WARM, housing: "#444" },
  pal: { wood: "#a7845a", top: "#b89a70", fabric: "#5a6a76", metal: "#8e949a", accent: "#e0b020" },
  site: {
    walls: {
      north: { style: "drywall", holes: [2, 10] },
      west: { style: "studs" },
      east: { style: "drywall", holes: [1, 2, 3, 6] },
      south: { style: "drywall", holes: [3, 4] },
    },
    floor: "screed", sheet: ["#cdc8b8", "#ebe7d9"], slab: "#6a6a68",
    panels: [[-4.75, 0, 4.5, 10], [4.75, -2, 4.5, 6]], dust: 120,
  },
  items: [
    ...[-3.6, 3.6].flatMap((x) => [-2.4, -0.4, 1.6].map((z): Item => ({ k: "covered", x, z, w: 1.6, d: 0.8, h: 0.9 }))),
    { k: "tarp", x: -3.6, z: -0.4, w: 2.6, d: 6.4 }, { k: "tarp", x: 3.6, z: -0.4, w: 2.6, d: 6.4, ry: 0.05 },
    { k: "scaffold", x: -6.0, z: -4.5 },
    { k: "sacks", x: 6.4, z: -4.5 }, { k: "bucket", x: 5.7, z: -4.6 }, { k: "boards", x: 4.6, z: -4.88 },
    { k: "floodlight", x: -6.4, z: 4.3, ry: 0.6 }, { k: "toolbox", x: -5.6, z: 4.5 }, { k: "sawhorse", x: -4.7, z: 4.4 },
    { k: "boards", x: 6.0, z: 4.88, ry: P }, { k: "bucket", x: 6.4, z: 4.2, c: "#c9c2b0" },
    { k: "tape", x: -4.2, z: 2.9, w: 2.4 },
    { k: "sign", x: -2.2, z: -4.97, y: 1.7 }, { k: "sign", x: 6.97, z: 0.2, y: 1.8, ry: -H },
    { k: "lamp", x: -3.6, z: -1.4, y: 2.25 }, { k: "lamp", x: 3.6, z: -1.4, y: 2.25 }, { k: "lamp", x: 1.7, z: -3.5, y: 2.3 },
    { k: "duct", x: -1.5, z: 0, y: 2.7, w: 10, ry: H }, { k: "duct", x: 1.5, z: 0, y: 2.7, w: 10, ry: H },
    { k: "duct", x: 0, z: -3, y: 2.58, w: 4 },
    { k: "hangcables", x: 0.6, z: 0.5, y: 1.7 }, { k: "hangcables", x: -1.2, z: 3.2, y: 1.9 },
    { k: "jbox", x: 1.5, z: -1.0, y: 2.95 }, { k: "jbox", x: -1.5, z: 2.0, y: 2.95 },
  ],
};

const riunioni: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#8a8e8e", wall: "#c9c4b6", skirt: "#6a665c",
  floor: { kind: "noise", c1: "#868887", c2: "#747675", tile: 2 },
  ceil: { c1: "#d8d8d0", c2: "#b4b4aa", tile: 1.25 },
  amb: ["#e6e4da", 0.8], hemi: ["#e4eaee", "#58595a", 0.4], dir: ["#fff6e6", 0.6],
  fog: [6, 36],
  fixtures: { pos: [], size: [1, 1], color: WARM, housing: "#444" },
  pal: { wood: "#9a8a76", top: "#b89c78", fabric: "#46586a", metal: "#6a7480", accent: "#e0b020" },
  site: {
    walls: {
      north: { style: "drywall", holes: [1, 7] },
      west: { style: "drywall", holes: [3] },
      east: { style: "studs", sheet: true },
      south: { style: "drywall" },
    },
    floor: "screed", sheet: ["#cfcab9", "#ece8da"], slab: "#6c6c6a",
    panels: [[3.4, 2.4, 3.2, 3.2], [-3.6, 3.0, 2.8, 2]], dust: 90,
  },
  items: [
    { k: "covered", x: -2.1, z: -0.6, w: 2.2, d: 1.4, h: 0.8 }, { k: "covered", x: 2.1, z: -0.6, w: 2.2, d: 1.4, h: 0.8 },
    ...[-2.6, -1.5, 1.5, 2.6].map((x): Item => ({ k: "chair", x, z: 0.65, ry: P })),
    { k: "chair", x: -2.3, z: -1.65 }, { k: "chair", x: 2.3, z: -1.65 },
    { k: "boards", x: -4.3, z: -3.88 }, { k: "bucket", x: -3.4, z: -3.6 },
    { k: "scaffold", x: 4.0, z: -3.45 },
    { k: "chair", x: -4.5, z: 3.5, ry: 0.3 }, { k: "chair", x: -3.8, z: 3.5, ry: -0.3 }, { k: "toolbox", x: -4.55, z: 2.6 },
    { k: "floodlight", x: 4.4, z: 3.4, ry: -2.4 }, { k: "sacks", x: 3.5, z: 3.3, ry: 0.2 },
    { k: "tarp", x: 3.0, z: 2.6, w: 2.4, d: 1.6, ry: 0.3 },
    { k: "sign", x: 2.0, z: -3.97, y: 1.7 }, { k: "sign", x: -4.97, z: -2.4, y: 1.7, ry: H },
    { k: "lamp", x: -2.1, z: -0.6, y: 2.2 }, { k: "lamp", x: 2.1, z: -0.6, y: 2.2 },
    { k: "duct", x: 0, z: -2.4, y: 2.65, w: 9 }, { k: "duct", x: 0, z: 1.8, y: 2.7, w: 9 },
    { k: "duct", x: 0, z: 0, y: 2.85, w: 8, ry: H },
    { k: "hangcables", x: -3.9, z: -1.2, y: 1.8 }, { k: "hangcables", x: 3.9, z: 1.2, y: 1.8 },
    { k: "jbox", x: 2.0, z: 2.4, y: 2.95 }, { k: "jbox", x: -2.0, z: -2.4, y: 2.95 },
  ],
};

const tecnico: LayoutDef = {
  width: 12, depth: 10, height: 3.2, doorWall: "north",
  bg: "#10161c", wall: "#7d868d", skirt: "#2c353c",
  floor: { kind: "noise", c1: "#6c7072", c2: "#5a5e60", tile: 2 },
  ceil: { c1: "#6a7076", c2: "#4a5056", tile: 1.25 },
  amb: ["#9fb2c4", 0.62], hemi: ["#8fa8be", "#202830", 0.35], dir: ["#b8d0ee", 0.4],
  fog: [4, 30],
  fixtures: { pos: [], size: [1, 1], color: COLD, housing: "#222" },
  pal: { wood: "#6a6a62", top: "#7a7e80", fabric: "#3a4650", metal: "#6e767e", accent: "#5ad8e8" },
  site: {
    walls: {
      north: { style: "drywall", holes: [2, 8] },
      west: { style: "drywall", holes: [4, 5] },
      east: { style: "drywall", holes: [0, 1] },
      south: { style: "studs" },
    },
    floor: "screed", sheet: ["#868f96", "#aab2b8"], slab: "#4a4e52",
    panels: [[-3, 3.4, 6, 3.2], [4.5, -3.5, 3, 3]], dust: 110,
  },
  items: [
    { k: "toolbox", x: -5.5, z: -4.5 }, { k: "bucket", x: -4.9, z: -4.6 }, { k: "bucket", x: -5.5, z: -3.9, c: "#9aa0a0" },
    { k: "sacks", x: 5.3, z: -4.4, ry: 0.2 }, { k: "boards", x: 3.9, z: -4.88 },
    { k: "floodlight", x: -5.4, z: 4.3, ry: 0.7, c: COLD }, { k: "sawhorse", x: -4.3, z: 4.5 },
    { k: "scaffold", x: 5.0, z: 4.5 },
    { k: "covered", x: -3.8, z: -1.0, w: 1.2, d: 1.0, h: 1.0 }, { k: "covered", x: 3.8, z: 1.4, w: 1.2, d: 1.0, h: 1.0 },
    { k: "sign", x: 2.4, z: -4.97, y: 1.8 }, { k: "sign", x: -2.4, z: -4.97, y: 1.8 },
    { k: "sign", x: 5.97, z: -1.5, y: 1.8, ry: -H }, { k: "sign", x: -5.97, z: 2.0, y: 1.8, ry: H },
    { k: "vduct", x: -5.94, z: -2.5 }, { k: "vduct", x: -5.94, z: -1.9 }, { k: "vduct", x: 5.94, z: -3.0 }, { k: "vduct", x: 5.94, z: 2.5 },
    { k: "duct", x: -5.85, z: 0, y: 2.3, w: 8, d: 0.25, ry: H }, { k: "duct", x: 5.85, z: -1, y: 2.3, w: 6, d: 0.25, ry: H },
    { k: "duct", x: 0, z: -4.85, y: 2.55, w: 9, d: 0.25 },
    { k: "lamp", x: 0, z: -2.5, y: 2.4, c: COLD }, { k: "lamp", x: -3, z: 1.5, y: 2.4, c: COLD }, { k: "lamp", x: 3, z: 1.5, y: 2.4, c: COLD },
    { k: "duct", x: -1.8, z: 0, y: 2.7, w: 10, ry: H }, { k: "duct", x: 1.8, z: 0, y: 2.7, w: 10, ry: H },
    { k: "duct", x: 0, z: -2, y: 2.55, w: 11 }, { k: "duct", x: 0, z: 1.2, y: 2.55, w: 11 },
    { k: "hangcables", x: -3, z: -3.5, y: 1.5 }, { k: "hangcables", x: 3.2, z: -0.6, y: 1.6 },
    { k: "hangcables", x: -2.4, z: 2.2, y: 1.9 }, { k: "hangcables", x: 4.8, z: 0, y: 1.5 },
    { k: "jbox", x: -1.8, z: -2.0, y: 3.15 }, { k: "jbox", x: 1.8, z: 1.2, y: 3.15 },
  ],
};

const direzione: LayoutDef = {
  width: 10, depth: 10, height: 3.2, doorWall: "north",
  bg: "#8e8678", wall: "#cdb88e", skirt: "#3a2616",
  floor: { kind: "stripes", c1: "#8a6a44", c2: "#77593a", tile: 1.0 },
  ceil: { c1: "#e0d6c0", c2: "#c4b89c", tile: 1.25 },
  amb: ["#f4dcb4", 0.85], hemi: ["#f4e0bc", "#5a4026", 0.4], dir: ["#f4d8aa", 0.6],
  fog: [8, 44],
  fixtures: { pos: [], size: [1, 1], color: WARM, housing: "#444" },
  pal: { wood: "#5a3a20", top: "#7a5030", fabric: "#6a2a2a", metal: "#a88a4a", accent: "#d8b060" },
  site: {
    walls: {
      north: { style: "painted", paint: "#cdb88e", paintH: 1.7 },
      west: { style: "painted", paint: "#cdb88e", paintH: 3.2 },
      east: { style: "painted", paint: "#cdb88e", paintH: 1.4 },
      south: { style: "painted", paint: "#cdb88e", paintH: 3.2 },
    },
    floor: "parquet", sheet: ["#d2ccbc", "#eeeadc"], slab: "#74726c",
    panels: [[0, 2.5, 10, 5], [-2.5, -2.5, 5, 5]], dust: 60,
  },
  items: [
    { k: "cardboard", x: -3.0, z: -1.2, w: 3.0, d: 2.4 }, { k: "cardboard", x: 3.2, z: 0.6, w: 3.0, d: 2.4, ry: 0.05 },
    { k: "cardboard", x: -3.2, z: 2.4, w: 2.4, d: 2.0 }, { k: "cardboard", x: -3.4, z: -3.6, w: 2.4, d: 1.6 },
    { k: "cardboard", x: 3.4, z: -3.2, w: 2.4, d: 2.0 },
    { k: "covered", x: 3.2, z: -4.1, w: 2.4, d: 1.1, h: 0.85 },
    { k: "bucket", x: -4.4, z: -4.4 }, { k: "bucket", x: -3.8, z: -4.5, c: "#b9a888" }, { k: "sawhorse", x: -4.3, z: -3.3 },
    { k: "covered", x: -4.3, z: 3.9, w: 0.9, d: 0.9, h: 0.9 },
    { k: "covered", x: -4.6, z: 1.2, w: 2.2, d: 0.6, h: 1.9, ry: H },
    { k: "toolbox", x: 4.5, z: 4.5 }, { k: "bucket", x: 3.8, z: 4.6 },
    { k: "tape", x: 2.4, z: -2.6, w: 2.2 },
    { k: "sign", x: -2.5, z: 4.97, y: 1.8, ry: P },
    { k: "lamp", x: 3.2, z: -2.4, y: 2.3 },
    { k: "panellight", x: -2.4, z: 0.8, y: 3.17 }, { k: "panellight", x: 2.4, z: 2.4, y: 3.17 },
    { k: "duct", x: 1.6, z: -2.5, y: 2.9, w: 5, ry: H }, { k: "duct", x: 2.5, z: -1.2, y: 2.75, w: 5 },
    { k: "jbox", x: 3.0, z: -1.0, y: 3.15 },
    { k: "hangcables", x: 2.0, z: -3.0, y: 1.9 }, { k: "hangcables", x: 4.2, z: -1.8, y: 2.0 },
  ],
};

export const CANTIERE_DEFS: Record<string, LayoutDef> = {
  "cantiere-ingresso": ingresso,
  "cantiere-openspace": openspace,
  "cantiere-riunioni": riunioni,
  "cantiere-locale-tecnico": tecnico,
  "cantiere-direzione": direzione,
};
