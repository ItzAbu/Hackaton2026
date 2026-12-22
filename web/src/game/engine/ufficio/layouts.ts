// Gioco del CONTABILE: cinque stanze di un ufficio amministrativo. Misure e posizioni delle prop in docs/room-schema.md.
// Gli arredi qui stanno solo a parete, a soffitto o per terra (tappeti): gli unici ingombri sono le prop.
import type { Item, LayoutDef } from "../layouts";

/** arredi dell'assistenza clienti (assistenzaCells.ts) */
export type SupportKind = "parcels" | "headsets" | "station" | "shifts" | "bubbles" | "hatch";
/** arredi di magazzino e negozio (commercioCells.ts) */
export type TradeKind = "racks" | "goods" | "gondola" | "aisle" | "dock" | "backroom" | "forklift" | "marks";
export type OfficeKind = "clock" | "mailslots" | "calendar" | "chart" | "pie" | "painting" | "binders" | "notice" | SupportKind | TradeKind;

const TRADE_SIZES: Record<TradeKind, [number, number, number]> = {
  racks: [2.4, 0.28, 3.9], goods: [2, 0.28, 2.5], gondola: [2.2, 0.8, 1.3], aisle: [3, 0.7, 2.3], dock: [2.8, 0.2, 3.2], backroom: [1.6, 0.24, 2.4], forklift: [2.9, 1.1, 2.3], marks: [3, 3, 0.012],
};
export const isTradeKind = (k: OfficeKind): k is TradeKind => k in TRADE_SIZES;

/** [larghezza, profondità, altezza]: la quota `y` è il centro dell'oggetto. */
export const OFFICE_SIZES: Record<OfficeKind, [number, number, number]> = {
  clock: [0.44, 0.06, 0.44], mailslots: [1.6, 0.24, 0.9], calendar: [1.2, 0.03, 0.9], chart: [1.4, 0.04, 0.95],
  pie: [0.95, 0.04, 0.95], painting: [1.2, 0.05, 0.8], binders: [2, 0.28, 0.42], notice: [1.2, 0.04, 0.8],
  parcels: [2.4, 0.28, 2.2], headsets: [1.4, 0.12, 0.42], station: [1.35, 0.28, 1.25], shifts: [1.8, 0.04, 1.0], bubbles: [1.7, 0.08, 0.95], hatch: [2.8, 0.28, 1.5],
  ...TRADE_SIZES,
};
export const OFFICE_KINDS = Object.keys(OFFICE_SIZES) as OfficeKind[];
/** Quelli in mezzo alla stanza: gli unici che fermano chi cammina. */
const SOLID: ReadonlySet<OfficeKind> = new Set<OfficeKind>(["gondola", "aisle", "forklift"]);
export const OFFICE_NO_COLLIDE = OFFICE_KINDS.filter((k) => !SOLID.has(k));
export const isOfficeKind = (k: string): k is OfficeKind => k in OFFICE_SIZES;

/** Ingombro [larghezza, profondità] delle prop di contabile, magazzino e negozio: il retro sta contro il muro. */
export const OFFICE_PROP_SIZE: Record<string, [number, number]> = {
  "filing-cabinet": [1.0, 0.6], "ledger-shelf": [1.6, 0.4], "calculator-desk": [1.8, 0.8], safe: [0.8, 0.7],
  "shipping-desk": [2.0, 0.9], pallet: [1.3, 0.9], checkout: [2.0, 0.9], "display-stand": [1.3, 0.65],
};

const P = Math.PI;
const H = P / 2;

/** Oggetti appesi alle quattro pareti, rivolti verso la stanza. */
export const north = (k: Item["k"], x: number, y: number, depth: number, o: Partial<Item> = {}): Item => ({ k, x, y, z: -depth / 2 + 0.03, ...o });
export const south = (k: Item["k"], x: number, y: number, depth: number, o: Partial<Item> = {}): Item => ({ k, x, y, z: depth / 2 - 0.03, ry: P, ...o });
export const west = (k: Item["k"], z: number, y: number, width: number, o: Partial<Item> = {}): Item => ({ k, z, y, x: -width / 2 + 0.03, ry: H, ...o });
export const east = (k: Item["k"], z: number, y: number, width: number, o: Partial<Item> = {}): Item => ({ k, z, y, x: width / 2 - 0.03, ry: -H, ...o });

/** Accettazione: luce calda, casellario della posta, orologio. */
const ingresso: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#d8c39a", wall: "#efe2c0", skirt: "#6f4a2c",
  low: { h: 1.0, c1: "#a87b4c", c2: "#98693c", kind: "stripes" },
  floor: { kind: "tiles", c1: "#b9835c", c2: "#8f5f40", tile: 0.8 },
  ceil: { c1: "#efe6cf", c2: "#d2c6a8", tile: 1.25 },
  amb: ["#ffe6bc", 0.9], hemi: ["#fff0d0", "#8a6444", 0.45], dir: ["#ffe4b4", 0.75],
  fixtures: { pos: [[-2.4, -1.8], [2.4, -1.8], [-2.4, 1.6], [2.4, 1.6]], size: [0.7, 0.7], color: "#ffe3a6", housing: "#7a5433" },
  pal: { wood: "#8a5a34", top: "#c99a62", fabric: "#2f5d50", metal: "#5a5148", accent: "#c08a2e" },
  items: [
    { k: "rug", x: 0, z: 0.7, w: 3, d: 2.2, c: "#2f5d50" },
    north("mailslots", -3.1, 1.5, 8),
    north("clock", 1.25, 2.15, 8),
    north("notice", 3.7, 1.7, 8, { w: 1.3 }),
    west("calendar", 0.4, 1.7, 10, { w: 0.8 }),
    east("painting", -2.2, 2.05, 10, { w: 1.3, c: "#6d8f7a" }),
    east("notice", 2.6, 1.7, 10),
    south("window", -2.6, 1.75, 8, { w: 2.2 }),
    south("window", 2.6, 1.75, 8, { w: 2.2 }),
  ],
};

/** Archivio: corsie di faldoni fino al soffitto, neon freddi. */
const archivio: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#9fb0b4", wall: "#cdd6d4", skirt: "#4d5a5e",
  low: { h: 0.9, c1: "#7f9694", c2: "#768c8a", kind: "noise" },
  floor: { kind: "checker", c1: "#8d9a98", c2: "#7e8b8a", tile: 1.6 },
  ceil: { c1: "#d8dedc", c2: "#aab4b4", tile: 1.25 },
  amb: ["#dcebf2", 0.78], hemi: ["#e6f2f8", "#5c6a6c", 0.4], dir: ["#e4f2ff", 0.8],
  fixtures: { pos: [-3.6, 0, 3.6].flatMap((x) => [-2.4, 2].map((z) => [x, z] as [number, number])), size: [0.22, 2.4], color: "#eaf7ff", housing: "#7c878b" },
  pal: { wood: "#7c8488", top: "#b9c0c2", fabric: "#3c5a70", metal: "#757e82", accent: "#c25a3a" },
  items: [
    west("binders", -2.7, 1.95, 12, { w: 2.5 }), west("binders", -2.7, 2.5, 12, { w: 2.5 }),
    west("binders", 3.6, 1.5, 12, { w: 2.2 }), west("binders", 3.6, 2.05, 12, { w: 2.2 }),
    east("binders", -3.6, 1.5, 12, { w: 2.2 }), east("binders", -3.6, 2.05, 12, { w: 2.2 }),
    south("binders", -3.4, 1.35, 10, { w: 3.6 }), south("binders", -3.4, 1.9, 10, { w: 3.6 }), south("binders", -3.4, 2.45, 10, { w: 3.6 }),
    south("binders", 3.4, 1.35, 10, { w: 3.6 }), south("binders", 3.4, 1.9, 10, { w: 3.6 }), south("binders", 3.4, 2.45, 10, { w: 3.6 }),
    north("binders", 3, 1.95, 10, { w: 1.8 }), north("binders", 3, 2.5, 10, { w: 1.8 }),
    north("clock", -1.4, 2.2, 10),
    north("notice", 5.0, 1.7, 10, { w: 1.1 }),
    east("calendar", -1.0, 1.95, 12, { w: 0.9 }),
  ],
};

/** Ufficio operativo: finestre a sud, grande calendario delle scadenze. */
const ufficio: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#c9d6dc", wall: "#ece9dd", skirt: "#56626a",
  floor: { kind: "noise", c1: "#4f6a74", c2: "#456069", tile: 1.5 },
  ceil: { c1: "#eceae2", c2: "#cbc9be", tile: 1.25 },
  amb: ["#f6f2e6", 0.85], hemi: ["#f4f6f4", "#5f7078", 0.4], dir: ["#fff4de", 0.85],
  fixtures: { pos: [-3.4, 0, 3.4].flatMap((x) => [-2.2, 1.8].map((z) => [x, z] as [number, number])), size: [1.2, 0.6], color: "#fffaf0", housing: "#a4a9a8" },
  pal: { wood: "#b08a5c", top: "#d9c7a4", fabric: "#3f7480", metal: "#7d868a", accent: "#c0633c" },
  items: [
    south("window", -3.8, 1.85, 10, { w: 2.6 }), south("window", -0.4, 1.85, 10, { w: 2.6 }),
    north("calendar", 1.75, 1.75, 10, { w: 1.5 }),
    north("chart", -3.0, 2.05, 10, { w: 1.5 }),
    north("clock", -1.35, 2.2, 10),
    north("notice", 4.9, 1.7, 10, { w: 1.3 }),
    west("binders", 1.0, 1.95, 12, { w: 1.5 }),
    west("notice", -2.0, 1.95, 12, { w: 1.4 }),
    west("painting", 3.2, 1.75, 12, { w: 1.3, c: "#5f87a0" }),
    east("pie", -0.5, 1.75, 12, { w: 0.9 }),
    east("binders", 3.9, 1.6, 12, { w: 1.6 }), east("binders", 3.9, 2.15, 12, { w: 1.6 }),
  ],
};

/** Sala riunioni della chiusura annuale: schermo a sud, grafici alle pareti. */
const riunioni: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#5d6b7a", wall: "#d5dade", skirt: "#2e3a48",
  low: { h: 1.0, c1: "#3d5068", c2: "#384a61", kind: "noise" },
  floor: { kind: "stripes", c1: "#94714d", c2: "#876543", tile: 1.1 },
  ceil: { c1: "#e6e8ea", c2: "#c2c7cc", tile: 1.25 },
  amb: ["#eef0f4", 0.8], hemi: ["#f2f4f8", "#5a5048", 0.4], dir: ["#fff2dc", 0.75],
  fixtures: { pos: [[-1.7, 0], [1.7, 0]], size: [0.3, 3.6], color: "#fdf8ea", housing: "#3a4654" },
  pal: { wood: "#7a5a3c", top: "#b08a5e", fabric: "#2f4a6a", metal: "#5e6974", accent: "#d08a34" },
  items: [
    { k: "rug", x: 0, z: 0.2, w: 4.2, d: 2.8, c: "#33475e" },
    { k: "screen", x: 0, z: 3.95, y: 1.75, ry: P, w: 2.6 },
    south("chart", -3.2, 1.75, 8, { w: 1.5 }), south("pie", 3.0, 1.75, 8),
    north("chart", -2.9, 2.0, 8, { w: 1.7 }),
    north("clock", 1.25, 2.2, 8),
    north("pie", 3.7, 1.75, 8, { w: 1.0 }),
    east("chart", -1.5, 2.0, 10, { w: 1.6 }),
    east("calendar", 2.75, 1.75, 10, { w: 1.3 }),
    east("binders", 1.2, 1.95, 10, { w: 1.2 }),
    west("painting", -3.1, 1.8, 10, { w: 1.1, c: "#7a8ea2" }),
  ],
};

/** Direzione amministrativa: legno scuro, tappeto, quadri. */
const direzione: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#33261b", wall: "#aab394", skirt: "#3a2314",
  low: { h: 1.15, c1: "#8a5c3a", c2: "#7d5131", kind: "stripes" },
  floor: { kind: "stripes", c1: "#8a6040", c2: "#7c5335", tile: 1.0 },
  ceil: { c1: "#e6dabd", c2: "#c9ba96", tile: 1.25 },
  amb: ["#ffe0b2", 0.85], hemi: ["#ffeccb", "#5e4028", 0.45], dir: ["#ffdfae", 0.7],
  fixtures: { pos: [[-3.4, -2.2], [3.4, -2.2], [0, 0.8], [-3.4, 3], [3.4, 3]], size: [0.5, 0.5], color: "#ffd596", housing: "#a8823c" },
  pal: { wood: "#5a3820", top: "#7a4e2e", fabric: "#5e2226", metal: "#a88a4a", accent: "#c9a14e" },
  items: [
    { k: "rug", x: 0, z: 0.6, w: 4.6, d: 3.2, c: "#6a2529" },
    north("painting", -3.0, 2.1, 10, { w: 1.7, c: "#6b8a6a" }),
    north("clock", -1.35, 2.2, 10),
    north("painting", 1.6, 1.95, 10, { w: 1.0, c: "#a8794a" }),
    north("painting", 4.9, 1.95, 10, { w: 1.2, c: "#5d7890" }),
    west("painting", -2.5, 1.95, 12, { w: 1.2, c: "#a86a4a" }),
    west("painting", 3.0, 1.95, 12, { w: 1.3, c: "#5d7890" }),
    west("painting", -0.8, 1.95, 12, { w: 1.0, c: "#7d8a5a" }),
    east("painting", -2.0, 2.1, 12, { w: 1.3, c: "#7a8f9c" }),
    east("painting", 3.8, 1.95, 12, { w: 1.2, c: "#8a7a4a" }),
    south("window", -3.4, 1.95, 10, { w: 2.2 }), south("window", 3.4, 1.95, 10, { w: 2.2 }),
    south("painting", 0, 2.0, 10, { w: 1.9, c: "#6d8f7a" }),
  ],
};

export const UFFICIO_DEFS: Record<string, LayoutDef> = {
  "contabile-ingresso": ingresso,
  "contabile-archivio": archivio,
  "contabile-ufficio": ufficio,
  "contabile-riunioni": riunioni,
  "contabile-direzione": direzione,
};
