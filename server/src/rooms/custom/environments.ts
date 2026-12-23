// Ambienti di "Crea stanza": layout già disegnati dal motore, con punti fissi dove mettere gli arredi.
// environments.test.ts prova ogni arredo in ogni punto: cambiando posizioni o elenchi va rilanciato.
import { E, W } from "../build.js";
import { NETWORK_ENABLED } from "../network/enabled.js";

export const ACTIVITY_KINDS = ["wiring", "ledger", "panel", "documents", "choice", "multimeter", "calculator", "procedure", "network"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface EnvironmentProp { type: string; name: string; kinds: ActivityKind[] }
export interface EnvironmentPoint { id: string; label: string; x: number; z: number; rotationY: number; props: EnvironmentProp[] }
export interface RoomEnvironment {
  id: string; name: string; description: string; layout: string; width: number; depth: number; points: EnvironmentPoint[];
}

/** Arredi disegnati dal motore (PropView.tsx) e attività adatte; elenco vuoto = solo decorativo. */
const PROPS = {
  "electrical-panel": { name: "Quadro elettrico", kinds: ["panel", "wiring", "choice"] },
  "junction-box": { name: "Scatola di derivazione", kinds: ["wiring", "choice"] },
  workbench: { name: "Banco da lavoro", kinds: ["multimeter", "wiring", "procedure", "choice"] },
  "blueprint-table": { name: "Tavolo dei progetti", kinds: ["documents", "procedure", "ledger", "choice"] },
  "cable-reel": { name: "Bobina di cavo", kinds: ["wiring", "choice"] },
  whiteboard: { name: "Lavagna", kinds: ["procedure", "ledger", "choice"] },
  terminal: { name: "Postazione con computer", kinds: ["documents", "procedure", "ledger", "choice"] },
  "log-monitor": { name: "Monitor di controllo", kinds: ["documents", "ledger", "choice"] },
  "server-rack": { name: "Armadio di rete", kinds: ["wiring", "panel", "procedure", "choice"] },
  desk: { name: "Scrivania", kinds: ["documents", "calculator", "procedure", "ledger", "choice"] },
  "calculator-desk": { name: "Scrivania con calcolatrice", kinds: ["calculator", "documents", "ledger", "choice"] },
  "filing-cabinet": { name: "Schedario", kinds: ["documents", "ledger", "choice"] },
  "ledger-shelf": { name: "Scaffale dei registri", kinds: ["ledger", "documents", "choice"] },
  cabinet: { name: "Armadio", kinds: ["documents", "choice"] },
  safe: { name: "Cassaforte", kinds: ["calculator", "procedure", "choice"] },
  "shipping-desk": { name: "Banco spedizioni", kinds: ["documents", "procedure", "ledger", "calculator", "choice"] },
  pallet: { name: "Bancale", kinds: ["ledger", "documents", "procedure", "choice"] },
  checkout: { name: "Banco cassa", kinds: ["calculator", "documents", "procedure", "choice"] },
  "display-stand": { name: "Espositore", kinds: ["ledger", "documents", "choice"] },
  "install-wall": { name: "Parete per impianti", kinds: ["network"] },
  plant: { name: "Pianta", kinds: [] },
  ladder: { name: "Scala", kinds: [] },
  "work-light": { name: "Faro da cantiere", kinds: [] },
} satisfies Record<string, { name: string; kinds: ActivityKind[] }>;
type PropType = keyof typeof PROPS;

const point = (id: string, label: string, x: number, z: number, rotationY: number, types: PropType[]): EnvironmentPoint => ({
  id, label, x, z, rotationY, props: types.map((type) => ({ type, ...PROPS[type] })),
});

// Distanza del punto dal muro: 0,15 m per ciò che è appeso, 0,25 m per lavagne e scaffali, 0,46 m per tavoli e armadi.
const ON_WALL: PropType[] = ["electrical-panel", "junction-box"];
/** Larga 3,2 m e alta 2,3: solo nei punti dove non copre finestre, scaffali o porte. */
const WALL: PropType[] = NETWORK_ENABLED ? ["install-wall"] : [];
const SHALLOW: PropType[] = ["whiteboard", "ledger-shelf"];
const SITE: PropType[] = ["workbench", "blueprint-table", "desk", "cable-reel", "cabinet", "ladder", "work-light"];
/** Bassi: stanno anche sotto i ripiani appesi alla parete. */
const LOW: PropType[] = ["calculator-desk", "desk", "terminal", "filing-cabinet", "safe", "cabinet", "plant"];
const STOCK: PropType[] = ["shipping-desk", "pallet", "terminal", "desk", "filing-cabinet", "cabinet"];
const SHOP: PropType[] = ["checkout", "display-stand", "calculator-desk", "terminal", "filing-cabinet", "safe", "plant"];
const TALL: PropType[] = ["log-monitor", "server-rack"];

// La porta è in fondo (nord) e si parte dal lato opposto: ovest = sinistra, est = destra.
const LEFT_FAR = "A sinistra, verso la porta";
const LEFT_NEAR = "A sinistra, verso la partenza";
const RIGHT_FAR = "A destra, verso la porta";
const RIGHT_NEAR = "A destra, verso la partenza";
const FRONT_LEFT = "In fondo, a sinistra della porta";
const FRONT_RIGHT = "In fondo, a destra della porta";

export const ENVIRONMENTS: RoomEnvironment[] = [
  {
    id: "cantiere", name: "Cantiere", description: "Un ufficio in costruzione, con quadri elettrici e banchi da lavoro.",
    layout: "cantiere-openspace", width: 14, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -6.85, -1.5, W, [...ON_WALL, ...WALL]),
      point("sinistra-vicino", LEFT_NEAR, -6.85, 1.8, W, [...ON_WALL, ...WALL]),
      point("fondo-sinistra", FRONT_LEFT, -3.75, -4.54, 0, [...SITE, "whiteboard"]),
      point("fondo-destra", FRONT_RIGHT, 2.6, -4.54, 0, SITE),
      point("destra-fondo", RIGHT_FAR, 6.54, -2, E, SITE),
      point("destra-vicino", RIGHT_NEAR, 6.54, 1.6, E, SITE),
    ],
  },
  {
    id: "ufficio", name: "Ufficio", description: "Un ufficio luminoso con scrivanie, lavagne e finestre.",
    layout: "contabile-ufficio", width: 12, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -5.54, -2, W, [...LOW, ...TALL, ...WALL]),
      point("sinistra-vicino", LEFT_NEAR, -5.54, 1.4, W, LOW),
      point("fondo-sinistra", FRONT_LEFT, -3, -4.54, 0, [...LOW, ...TALL]),
      point("fondo-destra", FRONT_RIGHT, 3.2, -4.54, 0, [...LOW, ...TALL]),
      point("destra-fondo", RIGHT_FAR, 5.75, -2.4, E, SHALLOW),
      point("destra-vicino", RIGHT_NEAR, 5.75, 1.5, E, SHALLOW),
    ],
  },
  {
    id: "archivio", name: "Archivio", description: "Un archivio con faldoni fino al soffitto, schedari e registri.",
    layout: "contabile-archivio", width: 12, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -5.54, -2.4, W, LOW),
      point("sinistra-vicino", LEFT_NEAR, -5.75, 1, W, SHALLOW),
      point("fondo-sinistra", FRONT_LEFT, -3, -4.75, 0, SHALLOW),
      point("fondo-destra", FRONT_RIGHT, 3, -4.54, 0, LOW),
      point("destra-fondo", RIGHT_FAR, 5.54, -1.2, E, LOW),
      point("destra-vicino", RIGHT_NEAR, 5.75, 2, E, SHALLOW),
    ],
  },
  {
    id: "assistenza", name: "Assistenza clienti", description: "Un centralino con postazioni, cuffie e monitor delle chiamate.",
    layout: "assistenza-centralino", width: 12, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -5.54, -2.2, W, [...LOW, ...TALL]),
      point("sinistra-vicino", LEFT_NEAR, -5.54, 0.6, W, LOW),
      point("fondo-sinistra", FRONT_LEFT, -3, -4.54, 0, LOW),
      point("fondo-destra", FRONT_RIGHT, 3, -4.54, 0, LOW),
      point("destra-fondo", RIGHT_FAR, 5.75, -2, E, SHALLOW),
      point("destra-vicino", RIGHT_NEAR, 5.54, 1.4, E, [...LOW, ...TALL]),
    ],
  },
  {
    id: "magazzino", name: "Magazzino", description: "Un magazzino con scaffali di pacchi, portone di carico e muletto.",
    layout: "magazzino", width: 14, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -6.54, -2.6, W, STOCK),
      point("sinistra-vicino", LEFT_NEAR, -6.54, 2.2, W, STOCK),
      point("fondo-sinistra", FRONT_LEFT, -3.7, -4.54, 0, [...STOCK, "whiteboard", ...WALL]),
      point("fondo-destra", FRONT_RIGHT, 3.7, -4.54, 0, [...STOCK, ...WALL]),
      point("destra-fondo", RIGHT_FAR, 6.54, -2.8, E, STOCK),
      point("destra-vicino", RIGHT_NEAR, 6.54, 2.6, E, [...STOCK, "whiteboard"]),
    ],
  },
  {
    id: "negozio", name: "Negozio", description: "Un negozio con banco cassa, espositori, scaffali di prodotti e retro.",
    layout: "negozio", width: 12, depth: 10,
    points: [
      point("sinistra-fondo", LEFT_FAR, -5.54, -2.6, W, SHOP),
      point("sinistra-vicino", LEFT_NEAR, -5.54, 1.8, W, SHOP),
      point("fondo-sinistra", FRONT_LEFT, -3.4, -4.54, 0, SHOP),
      point("fondo-destra", FRONT_RIGHT, 3.4, -4.54, 0, SHOP),
      point("destra-fondo", RIGHT_FAR, 5.54, -2.6, E, SHOP),
      point("destra-vicino", RIGHT_NEAR, 5.54, 2.4, E, SHOP),
    ],
  },
];

/** Posizione di un arredo nel punto. La parete per impianti è appesa: va sempre a filo del muro, anche nei punti pensati per i tavoli. */
export function propPosition(env: RoomEnvironment, point: EnvironmentPoint, type: string): [number, number, number] {
  if (type !== "install-wall") return [point.x, 0, point.z];
  return point.rotationY === 0 ? [point.x, 0, 0.15 - env.depth / 2] : [Math.sign(point.x) * (env.width / 2 - 0.15), 0, point.z];
}

export const findEnvironment = (id: string): RoomEnvironment | undefined => ENVIRONMENTS.find((e) => e.id === id);
