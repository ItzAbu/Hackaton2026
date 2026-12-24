// Componenti e fili elettrici delle lezioni: copia essenziale di server/src/rooms/network/parts.ts, in due lingue.
// Che misure, morsetti e nomi restino uguali lo controlla electric.test.ts. Misure in metri.
import type { Lang } from "../lang";
import type { NetworkMaterial, NetworkMount, NetworkNode, NetworkPiece, NetworkPlace } from "../types/api";

type Text = [it: string, en: string];
type Terminal = [id: string, x: number, y: number, label?: Text];
interface Part { label: Text; w: number; h: number; terminals: Terminal[] }

const twoPoles: Terminal[] = [
  ["in-L", -0.08, 0.2, ["Ingresso L", "Input L"]], ["in-N", 0.08, 0.2, ["Ingresso N", "Input N"]],
  ["out-L", -0.08, -0.2, ["Uscita L", "Output L"]], ["out-N", 0.08, -0.2, ["Uscita N", "Output N"]],
];
const lnpe = (y: number): Terminal[] => [["L", -0.15, y], ["N", 0, y], ["PE", 0.15, y]];
const contact: Terminal[] = [["1", -0.08, -0.13], ["2", 0.08, -0.13]];

export const PARTS: Record<string, Part> = {
  quadro: { label: ["Quadro", "Distribution board"], w: 0.5, h: 0.6, terminals: lnpe(-0.22) },
  magnetotermico: { label: ["Magnetotermico", "Circuit breaker"], w: 0.36, h: 0.56, terminals: twoPoles },
  differenziale: { label: ["Differenziale", "RCD"], w: 0.36, h: 0.56, terminals: twoPoles },
  interruttore: { label: ["Interruttore", "Switch"], w: 0.34, h: 0.4, terminals: contact },
  pulsante: { label: ["Pulsante", "Push button"], w: 0.34, h: 0.4, terminals: contact },
  deviatore: { label: ["Deviatore", "Two-way switch"], w: 0.34, h: 0.44, terminals: [["C", 0, 0.15, ["Comune", "Common"]], ["1", -0.08, -0.15], ["2", 0.08, -0.15]] },
  invertitore: { label: ["Invertitore", "Intermediate switch"], w: 0.34, h: 0.44, terminals: [["1", -0.08, 0.15], ["2", 0.08, 0.15], ["3", -0.08, -0.15], ["4", 0.08, -0.15]] },
  rele: {
    label: ["Relè", "Relay"], w: 0.36, h: 0.56,
    terminals: [
      ["A1", -0.08, 0.2, ["Bobina A1", "Coil A1"]], ["A2", 0.08, 0.2, ["Bobina A2", "Coil A2"]],
      ["1", -0.08, -0.2, ["Contatto 1", "Contact 1"]], ["2", 0.08, -0.2, ["Contatto 2", "Contact 2"]],
    ],
  },
  lampada: { label: ["Lampada", "Lamp"], w: 0.44, h: 0.44, terminals: lnpe(0.13) },
  presa: { label: ["Presa", "Socket"], w: 0.44, h: 0.4, terminals: lnpe(-0.13) },
  scatola: { label: ["Scatola di derivazione", "Junction box"], w: 0.46, h: 0.32, terminals: lnpe(0) },
};

const WIRES: [id: string, name: Text, color: string, color2?: string][] = [
  ["marrone", ["marrone", "Brown"], "#7a4522"], ["nero", ["nero", "Black"], "#1f1f22"], ["grigio", ["grigio", "Grey"], "#8d9297"],
  ["blu", ["blu", "Blue"], "#2b6fd4"], ["giallo-verde", ["giallo-verde", "Green-and-yellow"], "#e6cf1c", "#2f9e44"],
];
/** Posti della parete: 0-3 in alto, 4-7 in basso, da sinistra. */
export const CELLS = [1.75, 0.95].flatMap((y) => [-1.15, -0.38, 0.38, 1.15].map((x) => ({ x, y })));

const say = (lang: Lang, [it, en]: Text) => (lang === "it" ? it : en);

/** Pezzo del banco. */
export function piece(lang: Lang, type: string, label?: string): NetworkPiece {
  const { label: name, w, h, terminals } = PARTS[type];
  return { type, label: label ?? say(lang, name), w, h, terminals: terminals.map(([id, x, y, text]) => ({ id, label: text ? say(lang, text) : id, x, y })) };
}
/** Componente già montato: senza place sta sulla parete di montaggio. */
export const node = (lang: Lang, id: string, type: string, cell: number, label?: string, place?: NetworkPlace): NetworkNode =>
  ({ id, ...piece(lang, type, label), ...CELLS[cell], ...(place && { place }) });
/** Punto di fissaggio vuoto. */
export const mount = (id: string, label: string, cell: number, place: NetworkPlace): NetworkMount => ({ id, label, ...CELLS[cell], place });

const thick = (id: string) => id.endsWith("-2.5");
/** Sezione in mm²: i fili da 2,5 finiscono con "-2.5". */
export const sectionOf = (material: string): number => (thick(material) ? 2.5 : 1.5);
export const colorOf = (material: string): string => material.replace("-2.5", "");
export const wires = (lang: Lang, ids: string[]): NetworkMaterial[] => ids.map((id) => {
  const [, name, color, color2] = WIRES.find(([w]) => w === colorOf(id))!;
  const label = lang === "it" ? `Filo ${name[0]} da ${thick(id) ? "2,5" : "1,5"} mm²` : `${name[1]} wire, ${sectionOf(id)} mm²`;
  return { id, label, color, ...(color2 && { color2 }), size: thick(id) ? 0.028 : 0.018 };
});
