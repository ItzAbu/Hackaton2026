// Gioco ASSISTENZA CLIENTI: cinque stanze del servizio clienti. Misure e posizioni delle prop in docs/room-schema.md.
// Come per il contabile, gli arredi stanno solo a parete o per terra (tappeti): gli unici ingombri sono le prop.
import type { LayoutDef } from "../layouts";
import { east, north, south, west } from "./layouts";

const P = Math.PI;

/** Accoglienza: verde acqua e corallo, sportello con serranda, insegna a fumetti sopra il banco. */
const accoglienza: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#bcd9d4", wall: "#f3ecdc", skirt: "#2c5e5c",
  low: { h: 1.0, c1: "#93cfc5", c2: "#88c5bb", kind: "noise" },
  floor: { kind: "stripes", c1: "#d3b184", c2: "#c5a274", tile: 1.0 },
  ceil: { c1: "#f2eee2", c2: "#d3cfc0", tile: 1.25 },
  amb: ["#fff0da", 0.9], hemi: ["#f6fbf6", "#8a7050", 0.45], dir: ["#fff0d2", 0.8],
  fixtures: { pos: [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.8], [2.4, 1.8]], size: [0.9, 0.9], color: "#fff4d8", housing: "#5f8f8a" },
  pal: { wood: "#8a6038", top: "#e0c494", fabric: "#2f7f7a", metal: "#6d7a7a", accent: "#e2694a" },
  items: [
    { k: "rug", x: 0, z: 0.7, w: 3.2, d: 2.4, c: "#4fa39b" },
    west("bubbles", 1.6, 2.08, 10), west("headsets", -1.2, 2.0, 10, { w: 1.4 }),
    west("notice", -3.0, 1.7, 10, { w: 1.1 }), west("painting", 3.3, 1.75, 10, { w: 1.0, c: "#e2905a" }),
    north("hatch", 3.25, 1.6, 8), north("clock", 1.2, 2.25, 8), north("calendar", -3.8, 1.75, 8, { w: 1.2 }),
    east("notice", -3.1, 1.7, 10, { w: 1.1 }), east("painting", 3.15, 1.75, 10, { w: 1.1, c: "#5a9a8a" }),
    south("window", -2.7, 1.75, 8, { w: 2.4 }), south("window", 2.7, 1.75, 8, { w: 2.4 }),
  ],
};

/** Resi: magazzino con scaffali di pacchi fino al soffitto, cemento e arancio. */
const resi: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#8d8578", wall: "#dcd4c2", skirt: "#3e4144",
  low: { h: 0.6, c1: "#d98a2e", c2: "#cc7f27", kind: "noise" },
  floor: { kind: "noise", c1: "#96948c", c2: "#8a8881", tile: 1.8 },
  ceil: { c1: "#c9c6bc", c2: "#9d9a90", tile: 1.25 },
  amb: ["#fff0d8", 0.8], hemi: ["#fff6e6", "#6a645a", 0.4], dir: ["#ffeccc", 0.85],
  fixtures: { pos: [-3.4, 3.4].flatMap((x) => [-2.8, 0, 2.8].map((z) => [x, z] as [number, number])), size: [1.8, 0.24], color: "#fff6e0", housing: "#4c5054" },
  pal: { wood: "#8a6a44", top: "#c9a878", fabric: "#3f5f78", metal: "#46586a", accent: "#e07b28" },
  items: [
    west("parcels", -3.75, 1.3, 12, { w: 2.2 }), west("parcels", 3.5, 1.3, 12, { w: 2.7 }), west("notice", -1.5, 1.85, 12, { w: 1.5 }),
    east("parcels", -3.9, 1.3, 12, { w: 1.9 }), east("parcels", 3.4, 1.3, 12, { w: 2.8 }), east("chart", -0.3, 1.9, 12, { w: 1.2 }),
    north("parcels", -4.6, 1.3, 10, { w: 2.0 }), north("notice", -1.75, 1.75, 10, { w: 1.2 }),
    north("clock", 1.3, 2.25, 10), north("parcels", 5.0, 1.3, 10, { w: 1.6 }),
    south("parcels", -3.6, 1.3, 10, { w: 4.2 }), south("parcels", 3.6, 1.3, 10, { w: 4.2 }), south("bubbles", 0, 1.9, 10),
  ],
};

/** Centralino: blu di sera, postazioni fonoassorbenti con schermo e cuffie lungo le pareti. */
const centralino: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#39425f", wall: "#dbe2f0", skirt: "#262d48",
  low: { h: 0.75, c1: "#8b9bd0", c2: "#8292c8", kind: "noise" },
  floor: { kind: "checker", c1: "#8890b0", c2: "#7e86a6", tile: 1.5 },
  ceil: { c1: "#dfe3ec", c2: "#b3bacb", tile: 1.25 },
  amb: ["#e6ebfa", 0.8], hemi: ["#eef2ff", "#4a5070", 0.4], dir: ["#fff0d6", 0.8],
  fixtures: { pos: [-3.6, 0, 3.6].flatMap((x) => [-2.2, 2.2].map((z) => [x, z] as [number, number])), size: [0.3, 2.6], color: "#f4f6ff", housing: "#5a648a" },
  pal: { wood: "#5a628a", top: "#d8d3c4", fabric: "#5f72b8", metal: "#8f99b8", accent: "#f0ae2c" },
  items: [
    west("station", -4.1, 1.4, 12), west("headsets", 0.8, 2.05, 12, { w: 1.4 }), west("station", 2.5, 1.4, 12), west("station", 3.95, 1.4, 12),
    east("station", -4.1, 1.4, 12), east("pie", -0.2, 1.8, 12, { w: 0.9 }), east("station", 3.3, 1.4, 12),
    north("headsets", -3.0, 1.95, 10, { w: 1.4 }), north("notice", -4.8, 1.75, 10, { w: 1.3 }), north("clock", -1.35, 2.25, 10),
    north("chart", 3.0, 2.05, 10, { w: 1.7 }), north("notice", 5.0, 1.75, 10, { w: 1.3 }),
    south("station", -4.0, 1.4, 10), south("station", -2.55, 1.4, 10), south("station", 2.55, 1.4, 10), south("station", 4.0, 1.4, 10),
    { k: "screen", x: 0, z: 4.95, y: 1.85, ry: P, w: 2.4, h: 1.2 },
  ],
};

/** Turni: verde salvia e arancio, tabelloni con le calamite dei turni. */
const turni: LayoutDef = {
  width: 10, depth: 8, height: 3, doorWall: "north",
  bg: "#a9b99a", wall: "#ece8d8", skirt: "#4a5a44",
  low: { h: 1.0, c1: "#b3c9a2", c2: "#a9c098", kind: "noise" },
  floor: { kind: "tiles", c1: "#c08a64", c2: "#9a6a4a", tile: 0.9 },
  ceil: { c1: "#eeebdf", c2: "#ccc8b8", tile: 1.25 },
  amb: ["#fbf2dc", 0.85], hemi: ["#f8f8ea", "#7a6048", 0.4], dir: ["#fff0d0", 0.8],
  fixtures: { pos: [[-2.2, -1.4], [2.2, -1.4], [-2.2, 1.8], [2.2, 1.8]], size: [1.4, 0.5], color: "#fff8e4", housing: "#6f8064" },
  pal: { wood: "#7d6040", top: "#cfb78c", fabric: "#6a9a78", metal: "#76806f", accent: "#df7a34" },
  items: [
    { k: "rug", x: 0, z: 0.4, w: 3.4, d: 2.6, c: "#7ba284" },
    north("shifts", 2.9, 2.05, 8, { w: 2.0 }), north("clock", 1.25, 2.25, 8), north("notice", -3.8, 1.75, 8, { w: 1.2 }),
    west("headsets", -3.15, 1.75, 10, { w: 1.2 }), west("calendar", 3.1, 1.75, 10, { w: 1.2 }),
    east("station", -3.2, 1.4, 10), east("chart", 1.4, 2.0, 10, { w: 1.5 }), east("station", 3.15, 1.4, 10),
    south("shifts", -2.7, 1.75, 8, { w: 2.8, h: 1.3 }), south("window", 2.7, 1.75, 8, { w: 2.4 }),
  ],
};

/** Ufficio del responsabile: prugna e oro, legno medio, insegna del servizio dietro la scrivania. */
const direzione: LayoutDef = {
  width: 12, depth: 10, height: 3, doorWall: "north",
  bg: "#4a3a4c", wall: "#e4dacd", skirt: "#33233a",
  low: { h: 1.1, c1: "#a07ca4", c2: "#94719a", kind: "stripes" },
  floor: { kind: "stripes", c1: "#a57c58", c2: "#97704d", tile: 1.1 },
  ceil: { c1: "#efe8dc", c2: "#cfc6b6", tile: 1.25 },
  amb: ["#ffeeda", 0.85], hemi: ["#fff4e6", "#6a4c4a", 0.42], dir: ["#ffeccc", 0.75],
  fixtures: { pos: [[-3.4, -2.2], [3.4, -2.2], [0, 0.8], [-3.4, 3], [3.4, 3]], size: [0.8, 0.8], color: "#ffeac4", housing: "#b08c48" },
  pal: { wood: "#6b4630", top: "#a8774e", fabric: "#83598b", metal: "#8c7a5c", accent: "#d9a13c" },
  items: [
    { k: "rug", x: 0, z: 0.6, w: 4.6, d: 3.2, c: "#8a5f92" },
    north("bubbles", -3.0, 2.08, 10, { w: 1.8 }), north("clock", -1.35, 2.25, 10), north("painting", 1.6, 1.9, 10, { w: 1.1, c: "#b88a9a" }), north("painting", 4.9, 1.9, 10, { w: 1.2, c: "#6f8f8a" }),
    west("painting", -4.0, 1.85, 12, { w: 1.3, c: "#c08a5a" }), west("shifts", 3.95, 1.8, 12, { w: 1.6 }),
    east("chart", -2.0, 2.0, 12, { w: 1.8 }), east("pie", -0.4, 1.85, 12, { w: 1.0 }), east("painting", 3.2, 1.85, 12, { w: 1.4, c: "#7a6f9a" }), east("painting", -4.05, 1.85, 12, { w: 1.2, c: "#8a9a6a" }),
    south("window", -3.4, 1.85, 10, { w: 2.4 }), south("window", 3.2, 1.85, 10, { w: 2.4 }), { k: "screen", x: 0, z: 4.95, y: 1.85, ry: P, w: 2.0, h: 1.1 },
  ],
};

export const ASSISTENZA_DEFS: Record<string, LayoutDef> = {
  "assistenza-accoglienza": accoglienza,
  "assistenza-resi": resi,
  "assistenza-centralino": centralino,
  "assistenza-turni": turni,
  "assistenza-direzione": direzione,
};
