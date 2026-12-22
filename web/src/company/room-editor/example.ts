// Solo per i test e la prova nel browser, mai importato dall'app.
// Ambienti copiati da server/src/rooms/custom/environments.ts; la bozza è inventata.
import type { ActivityKind, RoomDraft, RoomEnvironment, RoomPoint } from "./types";

const W = Math.PI / 2;
const E = -W;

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
  plant: { name: "Pianta", kinds: [] },
  ladder: { name: "Scala", kinds: [] },
  "work-light": { name: "Faro da cantiere", kinds: [] },
} satisfies Record<string, { name: string; kinds: ActivityKind[] }>;
type PropType = keyof typeof PROPS;

const point = (id: string, label: string, x: number, z: number, rotationY: number, types: PropType[]): RoomPoint => ({
  id, label, x, z, rotationY, props: types.map((type) => ({ type, ...PROPS[type] })),
});

const ON_WALL: PropType[] = ["electrical-panel", "junction-box"];
const SHALLOW: PropType[] = ["whiteboard", "ledger-shelf"];
const SITE: PropType[] = ["workbench", "blueprint-table", "desk", "cable-reel", "cabinet", "ladder", "work-light"];
/** Bassi: stanno anche sotto i ripiani appesi alla parete. */
const LOW: PropType[] = ["calculator-desk", "desk", "terminal", "filing-cabinet", "safe", "cabinet", "plant"];
const TALL: PropType[] = ["log-monitor", "server-rack"];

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
      point("sinistra-fondo", LEFT_FAR, -6.85, -1.5, W, ON_WALL),
      point("sinistra-vicino", LEFT_NEAR, -6.85, 1.8, W, ON_WALL),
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
      point("sinistra-fondo", LEFT_FAR, -5.54, -2, W, [...LOW, ...TALL]),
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
];

export const EMPTY_DRAFT: RoomDraft = { title: "", environment: "", timeLimitMin: 10, items: [] };

export const DRAFT: RoomDraft = {
  title: "Quadro del nuovo locale", environment: "cantiere", timeLimitMin: 10,
  items: [
    { point: "sinistra-fondo", prop: "electrical-panel", activity: {
      kind: "panel", title: "Linea delle prese", prompt: "Devi lavorare sulle prese del bagno. Quale interruttore abbassi?", skill: "sicurezza", level: 1, hints: ["Leggi tutte le etichette prima di scegliere."],
      options: ["Q1 Luci", "Q2 Prese bagno", "Q3 Prese cucina", "Q4 Caldaia"], correct: 1 } },
    { point: "sinistra-vicino", prop: "junction-box", activity: {
      kind: "wiring", title: "Presa da collegare", prompt: "Collega ogni filo al suo morsetto.", skill: "circuiti", level: 2, hints: [],
      pairs: [{ left: "Marrone", right: "L, fase" }, { left: "Blu", right: "N, neutro" }, { left: "Giallo-verde", right: "PE, terra" }] } },
    { point: "fondo-sinistra", prop: "workbench", activity: {
      kind: "procedure", title: "Fuori tensione", prompt: "Metti in ordine i passaggi per lavorare in sicurezza sul quadro.", skill: "sicurezza", level: 2, hints: [],
      steps: ["Stacca l'alimentazione", "Blocca l'interruttore", "Controlla che non ci sia tensione"] } },
    { point: "destra-fondo", prop: "blueprint-table" },
  ],
};
