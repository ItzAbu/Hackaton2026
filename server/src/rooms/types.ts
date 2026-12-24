// Tipi del catalogo lato server (contengono le soluzioni: non escono mai da qui).
export type PuzzleType = "choice" | "code-fix" | "sequence" | "numeric" | "match" | "network";

export type LanguageId =
  | "python" | "javascript" | "typescript" | "java" | "csharp" | "cpp" | "c" | "go"
  | "rust" | "php" | "kotlin" | "swift" | "ruby" | "dart" | "scala";

/** Vista pratica 3D di una prova (data.view); senza view la prova è teorica. */
export type PuzzleView = "wiring" | "panel" | "multimeter" | "procedure" | "ledger" | "documents" | "calculator";

export interface Language {
  id: LanguageId;
  name: string;
}

/* Impianto da costruire (docs/proposte/impianti.md). Le forme pubbliche sono le stesse di web/src/types/api.ts. */
export type NetworkSystem = "electric" | "water";
export interface NetworkTerminal { id: string; label: string; x: number; y: number }
/** Posto nella stanza. Pareti: x dal centro, da sinistra a destra guardandole da dentro, y altezza. Soffitto: x e y sono la x e la z della stanza. */
export interface NetworkPlace { surface: "north" | "south" | "east" | "west" | "ceiling"; x: number; y: number }
/** place assente: sulla parete di montaggio */
export interface NetworkNode { id: string; type: string; label: string; x: number; y: number; w: number; h: number; terminals: NetworkTerminal[]; place?: NetworkPlace }
export interface NetworkMaterial { id: string; label: string; color: string; color2?: string; size: number }
export interface NetworkData { system: NetworkSystem; nodes: NetworkNode[]; materials: NetworkMaterial[] }
/** from, to: "<nodo>.<morsetto>" */
export interface NetworkLink { from: string; to: string; material: string }
/** nets: gruppi di morsetti uniti e materiali ammessi in ognuno; groups: morsetti intercambiabili dello stesso componente */
export interface NetworkSolution { nets: { materials: string[]; terminals: string[] }[]; groups: string[][] }

export type Solution =
  | { optionId: string }
  | { line: number; text?: string }
  | { code: string[] }
  | { order: string[] }
  | { value: number; tolerance: number }
  | { pairs: [string, string][] }
  | NetworkSolution;

/** Variante di un enigma per un linguaggio (codice diverso, stessa domanda). */
export interface Variant {
  data: Record<string, unknown>;
  solution: Solution;
  /** solo code-fix a modifica libera: versioni accettate, la prima è quella corretta */
  accepted?: string[][];
  /** vecchio formato { line, text }: riga da correggere e regex sul testo normalizzato */
  lineCheck?: { line: number; accept: RegExp };
}

export interface Puzzle {
  id: string;
  level: number;
  type: PuzzleType;
  skill: string;
  title: string;
  prompt: string;
  /** dati pubblici; con `variants` è solo il valore di riserva (variante python) */
  data: Record<string, unknown>;
  hints: string[];
  /** soluzione di riserva; con `variants` vale la soluzione della variante */
  solution: Solution;
  expectedSec: number;
  points: number;
  /** una variante per ognuno dei 15 linguaggi (enigmi con codice) */
  variants?: Record<LanguageId, Variant>;
}

export interface SceneProp {
  id: string;
  type: string;
  position: [number, number, number];
  rotationY?: number;
  label?: string;
  puzzleId?: string;
  locked?: boolean;
  /** prop che riceve a turno un enigma estratto (assegnato da toPublicRoom) */
  slot?: boolean;
}

export interface Room {
  id: string;
  role: string;
  /** solo stanze demo: gioco a cui appartengono (es. "demo-sviluppatore"); `role` resta quello vero */
  game?: string;
  title: string;
  timeLimitSec: number;
  skills: string[];
  scene: { layout: string; props: SceneProp[] };
  /** posti su pareti e soffitto per i componenti degli impianti, per tipo; al client arrivano solo come `place` dei nodi */
  places?: Record<string, NetworkPlace[]>;
  /** per le stanze del ruolo è l'intero pool; per dev-1 sono gli enigmi fissi */
  puzzles: Puzzle[];
  /** livello 1-5 (assente in dev-1) */
  level?: number;
  /** quanti enigmi si estraggono dal pool (assente in dev-1: tutti) */
  pick?: number;
  /** solo stanze scritte dalle aziende: proprietaria (aggiunta al caricamento, mai inviata al client) */
  companyId?: string;
  /** stanza vecchia: solo per mostrare le sessioni già fatte, mai per nuove partite */
  legacy?: boolean;
}
