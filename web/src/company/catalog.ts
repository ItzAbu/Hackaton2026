// DATI PROVVISORI: catalogo statico dei giochi, da docs/prodotto.md e docs/room-schema.md.
// Verrà sostituito quando il server avrà un endpoint del catalogo. Nessuna soluzione né testo degli enigmi.

import { DEV_TOTAL_MIN, DEV_TOTAL_PUZZLES, type RoomInfo } from "./rooms";

// DATI PROVVISORI: tempi e numero di enigmi per stanza sono stime, da allineare al server.
export const ELEC_ROOMS: RoomInfo[] = [
  { id: "apprendista", level: 1, title: "Apprendista", environment: "Cantiere: ingresso", timeMin: 6, puzzles: 3 },
  { id: "aiuto-elettricista", level: 2, title: "Aiuto elettricista", environment: "Ufficio in costruzione: open space", timeMin: 8, puzzles: 3 },
  { id: "elettricista-qualificato", level: 3, title: "Elettricista qualificato", environment: "Ufficio in costruzione: sala riunioni", timeMin: 10, puzzles: 4 },
  { id: "elettricista-specializzato", level: 4, title: "Elettricista specializzato", environment: "Ufficio in costruzione: quadri e sala tecnica", timeMin: 12, puzzles: 4 },
  { id: "responsabile-tecnico", level: 5, title: "Responsabile tecnico", environment: "Ufficio in costruzione: direzione lavori", timeMin: 14, puzzles: 4 },
];

export interface CatalogGame {
  id: string;
  title: string;
  role: string;
  status: "active" | "soon";
  description: string;
  /** Numero di stanze (se il gioco ne ha più d'una). */
  roomCount?: number;
  /** Enigmi per partita (estratti a caso). */
  puzzleCount: number;
  /** Durata massima totale in minuti. */
  timeLimitMin: number;
  skills: string[];
  /** Stanze del gioco (se assente, quelle dello sviluppatore). */
  rooms?: RoomInfo[];
  /** Riferimenti normativi, se il gioco ne ha. */
  references?: string;
}

export const PUZZLE_TYPE_LABEL: Record<string, string> = {
  choice: "scelta multipla",
  "code-fix": "correggi il codice",
  sequence: "ordina i passi",
  numeric: "risposta numerica",
  match: "collega le coppie",
  priority: "ordina per priorità",
};

export { SKILL_LABEL } from "./format";

export const GAMES: CatalogGame[] = [
  {
    id: "dev",
    title: "Sviluppatore",
    role: "Sviluppatore software",
    status: "active",
    description:
      "Cinque stanze di difficoltà crescente, dallo Stagista al Tech Lead: in ognuna il candidato risolve enigmi di codice e di logica per aprire la porta della stanza successiva.",
    roomCount: 5,
    puzzleCount: DEV_TOTAL_PUZZLES,
    timeLimitMin: DEV_TOTAL_MIN,
    skills: ["lettura-codice", "debug", "logica"],
  },
  {
    id: "elec",
    title: "Elettricista",
    role: "Elettricista",
    status: "active",
    description:
      "Cinque stanze di difficoltà crescente, da Apprendista a Responsabile tecnico, in uffici in costruzione: prove pratiche e teoriche su sicurezza, circuiti, normativa (CEI 64-8, DM 37/08), diagnosi e calcolo.",
    roomCount: 5,
    puzzleCount: 18,
    timeLimitMin: 50,
    rooms: ELEC_ROOMS,
    references: "CEI 64-8 e DM 37/08",
    skills: ["sicurezza", "circuiti", "normativa", "diagnosi", "calcolo", "logica"],
  },
  {
    id: "acc-1",
    title: "Archivio",
    role: "Contabile",
    status: "soon",
    description: "Quadrare un bilancio, trovare la fattura duplicata.",
    puzzleCount: 5,
    timeLimitMin: 20,
    skills: [],
  },
  {
    id: "cs-1",
    title: "Sala chiamate",
    role: "Assistenza clienti",
    status: "soon",
    description: "Scegliere la risposta giusta al cliente, ordinare i ticket per priorità.",
    puzzleCount: 5,
    timeLimitMin: 20,
    skills: [],
  },
  {
    id: "pm-1",
    title: "Sala riunioni",
    role: "Project manager",
    status: "soon",
    description: "Pianificare con risorse limitate, risolvere un conflitto.",
    puzzleCount: 5,
    timeLimitMin: 20,
    skills: [],
  },
];

// Cosa viene misurato (docs/dati.md).
export const MEASURED = [
  "Precisione delle risposte",
  "Velocità rispetto al tempo previsto",
  "Tentativi medi",
  "Uso degli aiuti",
  "Costanza",
  "Ordine seguito nelle stanze",
  "Esplorazione",
  "Anomalie (uscite dalla finestra, incolla)",
];
