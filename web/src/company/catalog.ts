// DATI PROVVISORI: catalogo statico dei giochi, da docs/prodotto.md e docs/room-schema.md.
// Verrà sostituito quando il server avrà un endpoint del catalogo. Nessuna soluzione né testo degli enigmi.

export interface CatalogPuzzle {
  id: string;
  level: number;
  type: string;
  skill: string;
  expectedMin: number;
}

export interface CatalogGame {
  id: string;
  title: string;
  role: string;
  status: "active" | "soon";
  description: string;
  puzzleCount: number;
  timeLimitMin: number;
  skills: string[];
}

export const PUZZLE_TYPE_LABEL: Record<string, string> = {
  choice: "scelta multipla",
  "code-fix": "correggi il codice",
  sequence: "ordina i passi",
  numeric: "risposta numerica",
  match: "collega le coppie",
};

export const SKILL_LABEL: Record<string, string> = {
  "lettura-codice": "lettura del codice",
  debug: "debug",
  logica: "logica",
};

export const GAMES: CatalogGame[] = [
  {
    id: "dev-1",
    title: "Sala server",
    role: "Sviluppatore software",
    status: "active",
    description:
      "Il candidato è chiuso in una sala server e deve uscirne risolvendo 5 enigmi di difficoltà crescente, legati al lavoro di chi scrive software.",
    puzzleCount: 5,
    timeLimitMin: 20,
    skills: ["lettura-codice", "debug", "logica"],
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

// Tempo previsto per enigma: 20 minuti divisi in 5 enigmi (stima provvisoria).
export const DEV1_PUZZLES: CatalogPuzzle[] = [
  { id: "p1", level: 1, type: "choice", skill: "lettura-codice", expectedMin: 1 },
  { id: "p2", level: 2, type: "code-fix", skill: "debug", expectedMin: 2 },
  { id: "p3", level: 3, type: "sequence", skill: "logica", expectedMin: 3 },
  { id: "p4", level: 4, type: "numeric", skill: "lettura-codice", expectedMin: 4 },
  { id: "p5", level: 5, type: "match", skill: "debug", expectedMin: 5 },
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
