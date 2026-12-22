// Ambienti di "Crea stanza" per mestieri fuori dall'ufficio: magazzino e negozio. I punti per gli arredi stanno in
// server/src/rooms/custom/environments.ts: spostando i mobili che ingombrano va rilanciato il suo test.
import type { Item, LayoutDef } from "../layouts";
import { east, north, south, west } from "./layouts";

const P = Math.PI;
const H = P / 2;
/** Segnaletica gialla a terra. */
const marks = (x: number, z: number, w: number, d: number): Item => ({ k: "marks", x, z, y: 0, w, d });

/** Magazzino: soffitto alto, scaffali blu e arancio pieni di pacchi, portone di carico e muletto. */
const magazzino: LayoutDef = {
  width: 14, depth: 10, height: 4, doorWall: "north",
  bg: "#8b9298", wall: "#cfd3d3", skirt: "#34393e",
  low: { h: 0.5, c1: "#e9b92c", c2: "#dfae22", kind: "noise" },
  floor: { kind: "noise", c1: "#9a9c9a", c2: "#8e908f", tile: 2 },
  ceil: { c1: "#8d959b", c2: "#666e75", tile: 1.25 },
  amb: ["#eef2f6", 0.85], hemi: ["#f4f7fa", "#6d6a62", 0.45], dir: ["#fff6e4", 0.9],
  fixtures: { pos: [-4.4, 0, 4.4].flatMap((x) => [-2.6, 1.8].map((z) => [x, z] as [number, number])), size: [0.3, 2.8], color: "#f6faff", housing: "#454c52" },
  pal: { wood: "#a67c4c", top: "#e2702a", fabric: "#3f5f78", metal: "#2c5a94", accent: "#e2702a" },
  items: [
    marks(0, -0.6, 3.4, 8), marks(4.3, -0.2, 3.6, 2.2),
    { k: "aisle", x: -3.3, z: -0.2, y: 1.15, ry: H, w: 3.0 },
    { k: "forklift", x: 4.2, z: -0.2, y: 0, ry: P },
    // sopra i punti liberi scaffali alti, tra un punto e l'altro fino a terra
    west("racks", -2.6, 3.1, 14, { w: 2.4, h: 1.6 }), west("racks", 2.2, 3.1, 14, { w: 2.4, h: 1.6 }),
    west("racks", -0.2, 1.95, 14, { w: 2.2 }), west("racks", 4.2, 1.95, 14, { w: 1.4 }),
    north("racks", -3.7, 3.1, 10, { w: 2.6, h: 1.6 }), north("racks", 3.7, 3.1, 10, { w: 2.6, h: 1.6 }),
    north("racks", -6.0, 1.95, 10, { w: 1.6 }), north("racks", 6.0, 1.95, 10, { w: 1.6 }),
    north("clock", 0, 3.2, 10, { w: 0.6 }),
    east("dock", -0.2, 1.6, 14), east("notice", 4.3, 1.8, 14),
    south("racks", -4.2, 1.95, 10, { w: 4.8 }), south("racks", 4.2, 1.95, 10, { w: 4.8 }), south("notice", 0, 1.8, 10),
  ],
};

/** Negozio: tende a righe, scaffali di prodotti, isole basse al centro, vetrina alle spalle e retro a destra. */
const negozio: LayoutDef = {
  width: 12, depth: 10, height: 3.2, doorWall: "north",
  bg: "#f0dfc0", wall: "#f8efd9", skirt: "#8b5a36",
  low: { h: 0.9, c1: "#7fb59b", c2: "#77ad93", kind: "noise" },
  floor: { kind: "checker", c1: "#eedfc2", c2: "#d9b991", tile: 1.6 },
  ceil: { c1: "#f7f1e2", c2: "#ddd2ba", tile: 1.25 },
  amb: ["#fff1d8", 0.9], hemi: ["#fffaf0", "#a88a62", 0.45], dir: ["#fff0d0", 0.8],
  fixtures: { pos: [-3.4, 0, 3.4].flatMap((x) => [-2.4, 1.8].map((z) => [x, z] as [number, number])), size: [0.6, 0.6], color: "#fff3d2", housing: "#8b5a36" },
  pal: { wood: "#a9744a", top: "#f3e8d2", fabric: "#2f7a5f", metal: "#8b9490", accent: "#d2452f" },
  items: [
    { k: "rug", x: 0, z: 3.6, w: 2.2, d: 1.2, c: "#2f7a5f" },
    { k: "gondola", x: -2.5, z: -0.3, y: 0.65, ry: H }, { k: "gondola", x: 2.5, z: -0.3, y: 0.65, ry: -H },
    west("goods", -2.6, 2.4, 12, { w: 2.0, h: 0.72 }), west("goods", 1.8, 2.4, 12, { w: 2.0, h: 0.72 }),
    west("goods", -0.4, 1.35, 12, { w: 1.9, h: 2.5 }), west("goods", 3.95, 1.35, 12, { w: 1.9, h: 2.5 }),
    north("goods", -3.4, 2.4, 10, { w: 2.2, h: 0.72 }), north("goods", 3.4, 2.4, 10, { w: 2.2, h: 0.72 }),
    north("clock", 0, 2.75, 10),
    east("goods", -2.6, 2.4, 12, { w: 2.0, h: 0.72 }), east("goods", 2.4, 2.4, 12, { w: 2.0, h: 0.72 }),
    east("backroom", -0.1, 1.2, 12), east("goods", 4.2, 1.35, 12, { w: 1.4, h: 2.5 }),
    south("window", -3.0, 1.65, 10, { w: 3.4, h: 1.8 }), south("window", 3.0, 1.65, 10, { w: 3.4, h: 1.8 }),
  ],
};

export const COMMERCIO_DEFS: Record<string, LayoutDef> = { magazzino, negozio };
