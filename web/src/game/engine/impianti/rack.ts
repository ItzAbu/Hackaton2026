// Aspetto delle reti informatiche (sistema "lan"): armadio rack, apparati, porte, connettori e spie. Coordinate come in parts.ts.
import type { NetworkLink, NetworkMaterial, NetworkNode, NetworkTerminal } from "../../../types/api";
import { at, box, disc, ring, rodX, rodY, type Shape } from "./shapes";
import { LAN_FACE as F, LAN_PORT, REEL_Y, WALL } from "./wall";

const BLACK = "#15181c", DARK = "#2b3138", STEEL = "#c3cace", WHITE = "#eef1f2", HOLE = "#0b0d0f", OFF = "#0d1012", GREEN = "#3ddc74", BLUE = "#3fb6ff";

/** Colore della scocca; gli apparati senza scocca propria stanno su un ripiano grigio. */
const CASE: Record<string, string> = { internet: "#dfe3e2", router: "#262c33", firewall: "#8c2f28", switch: "#2f5f8a" };
const SHELF = "#7b8791";

/** Alette da rack con le viti. */
const ears = (h: number, c: string): Shape[] => [-0.312, 0.312].flatMap((x) => [box(x, 0, 0, 0.036, h, 0.014, c), ...[-1, 1].map((s) => disc(x, s * (h / 2 - 0.03), 0.014, 0.008, 0.004, STEEL))]);
const slots = (y: number, n: number, c: string): Shape[] => Array.from({ length: n }, (_, i) => box((i - (n - 1) / 2) * 0.036, y, F, 0.022, 0.034, 0.002, c));
const bricks = Array.from({ length: 3 }, (_, r) => r).flatMap((r) => Array.from({ length: r % 2 ? 5 : 6 }, (_, i) => box((i - (r % 2 ? 2 : 2.5)) * 0.088, 0.052 + r * 0.023, F, 0.08, 0.017, 0.008, "#d0695b")));
const bays = [0.125, 0.062, -0.001, -0.064];

const BODY: Record<string, Shape[]> = {
  // la linea dell'operatore entra da sopra, in un tubo
  internet: [rodY(0.1, 0.24, 0.02, 0.14, 0.032, BLACK), box(0, 0.045, F, 0.26, 0.07, 0.012, "#b8c2c6"), ring(-0.07, 0.045, F + 0.016, 0.026, 0.008, "#e07b28"), ...[0, 0.04, 0.08].map((x) => box(x, 0.045, F + 0.012, 0.016, 0.016, 0.004, OFF))],
  router: [...ears(0.3, "#3a424a"), ...[-0.2, 0.2].flatMap((x) => [rodY(x, 0.235, 0.02, 0.13, 0.022, BLACK), rodY(x, 0.19, 0.02, 0.03, 0.034, "#3a424a")]), box(0, 0.075, F, 0.54, 0.05, 0.003, "#2e363e"), ...slots(0.075, 9, HOLE).map((s) => ({ ...s, p: [s.p[0] - 0.08, s.p[1], s.p[2] + 0.002] as Shape["p"] })), box(0.19, 0.075, F, 0.11, 0.036, 0.006, OFF)],
  firewall: [...ears(0.3, "#6e241f"), ...bricks],
  switch: [...ears(0.38, "#20394f"), ...slots(0.125, 14, "#16283a")],
  pc: [
    box(0, 0.065, F, 0.31, 0.2, 0.028, BLACK), box(0, 0.068, F + 0.028, 0.28, 0.168, 0.002, "#2a343d"), box(0, -0.048, F, 0.04, 0.03, 0.018, BLACK), box(0, -0.066, F, 0.13, 0.01, 0.034, BLACK),
    box(0, -0.103, F, 0.32, 0.046, 0.014, "#d3d9dc"), ...[-0.117, -0.103, -0.089].flatMap((y) => Array.from({ length: 10 }, (_, i) => box((i - 4.5) * 0.03, y, F + 0.014, 0.023, 0.009, 0.003, "#4a535b"))),
  ],
  stampante: [
    box(0, 0.13, F, 0.2, 0.08, 0.012, "#ffffff"), box(0, 0.085, F, 0.25, 0.03, 0.03, "#8d979e"), box(0, 0.02, F, 0.36, 0.11, 0.045, WHITE), box(0, 0.001, F + 0.045, 0.25, 0.024, 0.002, HOLE),
    box(0, -0.028, F, 0.21, 0.052, 0.062, "#ffffff"), ...[-0.018, -0.03].map((y) => box(-0.02, y, F + 0.062, 0.13, 0.005, 0.001, "#7b858c")), box(0, -0.075, F, 0.3, 0.04, 0.04, "#8d979e"), box(0.13, 0.05, F + 0.045, 0.06, 0.026, 0.003, OFF),
  ],
  telecamera: [
    box(0, -0.06, F, 0.05, 0.06, 0.022, STEEL), box(0, -0.09, F, 0.13, 0.02, 0.012, STEEL), box(0, 0.15, F, 0.18, 0.014, 0.075, "#b8c2c6"),
    disc(0, 0.05, F, 0.09, 0.045, WHITE), disc(0, 0.05, F + 0.045, 0.074, 0.006, BLACK), disc(0, 0.05, F + 0.051, 0.036, 0.012, "#39444e"), disc(0, 0.05, F + 0.063, 0.024, 0.002, "#5d9bd0"), box(-0.008, 0.06, F + 0.065, 0.008, 0.008, 0.001, "#ffffff"),
    ...Array.from({ length: 8 }, (_, i) => disc(0.056 * Math.cos((i * Math.PI) / 4), 0.05 + 0.056 * Math.sin((i * Math.PI) / 4), F + 0.051, 0.006, 0.003, "#7a2a2a")),
  ],
  "access-point": [disc(0, 0.03, F, 0.13, 0.018, WHITE), disc(0, 0.03, F + 0.018, 0.108, 0.01, "#ffffff"), ring(0, 0.03, F + 0.029, 0.066, 0.006, "#8d979e"), disc(0, 0.03, F + 0.028, 0.012, 0.002, "#8d979e")],
  server: [
    box(0, 0.03, F, 0.39, 0.265, 0.016, BLACK),
    ...bays.flatMap((y) => [box(0, y, F + 0.016, 0.365, 0.052, 0.012, "#434c55"), box(-0.16, y, F + 0.028, 0.018, 0.036, 0.008, STEEL), ...Array.from({ length: 7 }, (_, i) => box(-0.115 + i * 0.031, y, F + 0.028, 0.02, 0.032, 0.001, HOLE)), ...[0.125, 0.153].map((x) => box(x, y, F + 0.028, 0.014, 0.014, 0.002, OFF))]),
  ],
};

/** Rete finita: schermi e spie accesi, sopra gli stessi pezzi spenti. */
export const LAN_ON: Record<string, Shape[]> = {
  internet: [0, 0.04, 0.08].map((x) => box(x, 0.045, F + 0.016, 0.016, 0.016, 0.002, GREEN)),
  router: [box(0.19, 0.075, F + 0.006, 0.104, 0.03, 0.001, "#0e4a6e"), ...[0.012, 0.022, 0.016, 0.026, 0.02].map((h, i) => box(0.15 + i * 0.02, 0.062 + h / 2, F + 0.007, 0.012, h, 0.001, BLUE))],
  pc: [
    box(0, 0.068, F + 0.03, 0.28, 0.168, 0.001, "#2675bd"), box(-0.035, 0.083, F + 0.031, 0.16, 0.1, 0.001, WHITE), box(-0.035, 0.126, F + 0.032, 0.16, 0.014, 0.001, "#0b1f4d"),
    ...[0.105, 0.085, 0.065].map((y, i) => box(-0.055 - i * 0.008, y, F + 0.032, 0.1 - i * 0.016, 0.008, 0.001, "#7f9bb3")), box(0.092, 0.105, F + 0.031, 0.06, 0.056, 0.001, GREEN), box(0, -0.009, F + 0.031, 0.28, 0.014, 0.001, "#0b1f4d"),
  ],
  stampante: [box(0.13, 0.05, F + 0.048, 0.056, 0.022, 0.001, BLUE)],
  telecamera: [disc(0.125, 0.12, F, 0.012, 0.008, "#ff4d3d")],
  "access-point": [ring(0, 0.03, F + 0.03, 0.067, 0.008, BLUE), disc(0, 0.03, F + 0.03, 0.013, 0.001, BLUE)],
  server: bays.flatMap((y) => [box(0.125, y, F + 0.03, 0.014, 0.014, 0.001, GREEN), box(0.153, y, F + 0.03, 0.014, 0.014, 0.001, BLUE)]),
};

/** La fibra entra solo nell'arrivo e nella porta WAN: attacco tondo e verde; le altre porte sono RJ45, quadrate. */
const isFibre = (type: string, t: NetworkTerminal) => type === "internet" || t.id === "wan";
/** spia, a destra della porta */
const led = (depth: number, base: number, c: string) => box(0.051, 0.02, base, 0.024, 0.022, depth, c);

const port = (fibre: boolean): Shape[] => [
  ...(fibre
    ? [disc(0, 0, F, 0.036, LAN_PORT - F, "#17a68c"), disc(0, 0, LAN_PORT, 0.023, 0.001, HOLE), disc(0, 0, LAN_PORT + 0.001, 0.009, 0.002, WHITE)]
    : [box(0, 0, F, 0.066, 0.062, LAN_PORT - F, "#b4bcc2"), box(0, 0.005, LAN_PORT, 0.05, 0.036, 0.001, HOLE), box(0, -0.018, LAN_PORT, 0.024, 0.014, 0.001, HOLE), box(0, 0.018, LAN_PORT + 0.001, 0.036, 0.007, 0.001, "#d9ac3c")]),
  led(0.004, F, OFF),
];

/** Scocca, corpo e porte di un apparato. */
export const deviceShapes = (n: Pick<NetworkNode, "type" | "w" | "h" | "terminals">, base: (color: string) => Shape[]): Shape[] => [
  ...base(Object.hasOwn(CASE, n.type) ? CASE[n.type] : SHELF),
  ...(Object.hasOwn(BODY, n.type) ? BODY[n.type] : [box(0, 0, F, n.w * 0.5, n.h * 0.3, 0.03, STEEL)]),
  ...n.terminals.flatMap((t) => at(t.x, t.y, port(isFibre(n.type, t)))),
];

/** Connettori infilati (anche quello del cavo ancora in mano) e spie accese: dicono solo che nella porta c'è un cavo, non che è giusto. */
export function pluggedShapes(nodes: NetworkNode[], links: NetworkLink[], materials: NetworkMaterial[], held?: { from: string | null; material: string } | null): { plugs: Shape[]; leds: Shape[] } {
  const spots = new Map(nodes.flatMap((n) => n.terminals.map((t) => [`${n.id}.${t.id}`, [n.x + t.x, n.y + t.y] as const])));
  const plug = (ref: string, id: string): Shape[] => {
    const p = spots.get(ref), color = materials.find((m) => m.id === id)?.color ?? STEEL;
    if (!p) return [];
    return at(...p, id === "fibra"
      ? [box(0, 0, LAN_PORT, 0.032, 0.032, 0.014, "#3f8fe0"), disc(0, 0, LAN_PORT + 0.014, 0.011, 0.014, color)]
      : [box(0, 0.002, LAN_PORT, 0.042, 0.034, 0.013, "#dfe7eb"), box(0, 0.002, LAN_PORT + 0.013, 0.028, 0.026, 0.014, color)]);
  };
  const ends = links.flatMap((l) => [l.from, l.to].map((ref) => ({ ref, material: l.material })));
  return {
    plugs: [...ends, ...(held?.from ? [{ ref: held.from, material: held.material }] : [])].flatMap((e) => plug(e.ref, e.material)),
    leds: ends.flatMap(({ ref }) => { const p = spots.get(ref); return p ? at(...p, [led(0.003, F + 0.004, "#ffffff")]) : []; }),
  };
}

/** Matassa di cavo di rete appesa all'asta, con i due connettori che pendono. */
export const hank = ({ color }: NetworkMaterial): Shape[] => [
  ...[[0, 0, 0.128], [0.006, -0.004, 0.12], [-0.006, 0.002, 0.13], [0.003, -0.008, 0.112], [-0.003, 0.004, 0.122], [0.005, -0.003, 0.13], [0, 0, 0.116]].map(([x, y, r], i) => ring(x, y - 0.01, 0.052 + i * 0.013, r, 0.017, color)),
  ...[-1, 1].map((s) => box(s * 0.118, -0.01, 0.04, 0.034, 0.03, 0.1, BLACK)),
  ...[[-0.03, -0.075], [0.035, -0.06]].flatMap(([x, y]) => [rodY(x, y + 0.045, 0.145, 0.09, 0.014, color), box(x, y - 0.012, 0.136, 0.022, 0.03, 0.02, "#dfe7eb"), box(x, y + 0.012, 0.137, 0.018, 0.02, 0.017, color)]),
];

const RAIL = "#626d77", POSTS = [-1.53, -0.765, 0, 0.765, 1.53];
/** passacavi tra le due file: i cavi orizzontali stanno tra i denti, quelli verticali passano davanti */
const GUIDE_Y = 1.3525, TEETH = Array.from({ length: 30 }, (_, i) => -1.4 + (i * 2.8) / 29).filter((x) => POSTS.every((p) => Math.abs(p - x) > 0.05));

/** Armadio rack aperto: telaio scuro, montanti forati, passacavi e ripiano per le matasse. */
export function rackFrame(): Shape[] {
  const top = WALL.h, bottom = 0.56, h = top - 0.05 - bottom, y = bottom + h / 2, METAL = "#343c44";
  return [
    ...POSTS.map((x) => box(x, top / 2, -0.1, 0.06, top, 0.08, METAL)),
    ...[0.02, bottom - 0.02, top - 0.02].map((v) => box(0, v, -0.1, WALL.w, 0.04, 0.1, METAL)),
    box(0, y, -0.02, 3.17, h, 0.02, "#4a555f"), ...[-1.585, 1.585].map((x) => box(x, y, 0, 0.025, h, 0.1, METAL)),
    ...POSTS.flatMap((x) => [box(x, y, 0, 0.06, h, 0.006, RAIL), ...Array.from({ length: 23 }, (_, i) => box(x, 0.63 + i * 0.07, 0.006, 0.022, 0.022, 0.0008, HOLE))]),
    box(0, GUIDE_Y, 0, 3.1, 0.17, 0.008, "#6b7680"), box(0, GUIDE_Y, 0.008, 3.02, 0.105, 0.001, DARK),
    ...TEETH.flatMap((x) => [-0.07, 0.07].map((dy) => box(x, GUIDE_Y + dy, 0.008, 0.034, 0.012, 0.048, "#a3adb5"))),
    // il fondo chiude la parte bassa: il mirino passa nel buco di una matassa e deve trovare qualcosa
    box(0, 0.38, -0.02, 3.17, 0.33, 0.02, DARK), box(0, 0.205, 0, 3.12, 0.02, 0.19, METAL), rodX(0, REEL_Y + 0.105, 0.09, 3.12, 0.018, STEEL), ...[-1.56, 1.56].map((x) => box(x, REEL_Y - 0.03, 0, 0.02, 0.26, 0.19, METAL)),
    ...[-0.5, 0.5].map((x) => box(x, top + 0.02, -0.06, 0.03, 0.03, 0.26, BLACK)), box(0, top + 0.02, 0.17, 1.3, 0.05, 0.06, BLACK),
  ];
}
