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
/** lan: rete informatica (docs/proposte/rete-informatica.md) */
export type NetworkSystem = "electric" | "water" | "lan";
export interface NetworkTerminal { id: string; label: string; x: number; y: number }
/** Posto nella stanza. Pareti: x dal centro, da sinistra a destra guardandole da dentro, y altezza. Soffitto: x e y sono la x e la z della stanza. */
export interface NetworkPlace { surface: "north" | "south" | "east" | "west" | "ceiling"; x: number; y: number }
/** place assente: sulla parete di montaggio */
export interface NetworkNode { id: string; type: string; label: string; x: number; y: number; w: number; h: number; terminals: NetworkTerminal[]; place?: NetworkPlace; fields?: NetworkField[] }
/** Campo da configurare su un apparato di rete. vlan: 1-4094 oppure "trunk"; locked: già configurato */
export interface NetworkField { id: string; label: string; kind: "ip" | "prefix" | "vlan" | "choice"; options?: { id: string; label: string }[]; value: string; locked?: true }
/** Richiesta della prova: da un nodo a un altro il ping deve (ok) o non deve rispondere */
export interface NetworkTest { id: string; label: string; from: string; to: string; ok: boolean }
/** nodo -> campo -> valore, solo i campi cambiati */
export type NetworkConfig = Record<string, Record<string, string>>;
export interface NetworkMaterial { id: string; label: string; color: string; color2?: string; size: number }
/** Punto di fissaggio vuoto: label dice dove si trova, mai che cosa ci va */
export interface NetworkMount { id: string; label: string; x: number; y: number; place?: NetworkPlace }
/** Pezzo offerto, quante volte si vuole. Montato diventa un nodo con l'id del suo punto */
export interface NetworkPiece { type: string; label: string; w: number; h: number; terminals: NetworkTerminal[] }
/** punto -> tipo del pezzo montato */
export type NetworkMounted = Record<string, string>;
/** mounts e stock ci sono insieme o mancano insieme: assenti, i componenti sono già tutti montati */
export interface NetworkData { system: NetworkSystem; nodes: NetworkNode[]; materials: NetworkMaterial[]; tests?: NetworkTest[]; mounts?: NetworkMount[]; stock?: NetworkPiece[] }
/** from, to: "<nodo>.<morsetto>" */
export interface NetworkLink { from: string; to: string; material: string }
/** nets: gruppi di morsetti uniti e materiali ammessi in ognuno; groups: morsetti intercambiabili dello stesso componente; mounted: tipi ammessi per punto (vuoto = resta libero) */
export interface NetworkSolution { nets: { materials: string[]; terminals: string[] }[]; groups: string[][]; mounted?: Record<string, string[]> }
/** Richieste in più per una rete informatica, sempre scritte nel testo. material: vale per ogni cavo tra i due tipi di apparato */
export type NetworkRule = { kind: "static"; node: string } | { kind: "material"; from: string; to: string; material: string } | { kind: "links"; max: number };
/** example: una rete giusta tra le tante, per il controllo del catalogo e i test; non esce mai dal server */
export interface LanSolution { rules: NetworkRule[]; example: { links: NetworkLink[]; config: NetworkConfig } }

export type Solution =
  | { optionId: string }
  | { line: number; text?: string }
  | { code: string[] }
  | { order: string[] }
  | { value: number; tolerance: number }
  | { pairs: [string, string][] }
  | NetworkSolution
  | LanSolution;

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
  /** posti su pareti e soffitto, per tipo di componente già montato o per id del punto di fissaggio; al client arrivano solo come `place` */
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

/** Testi inglesi accanto a quelli italiani, solo nella demo pubblica (rooms/demo/en.ts). Forme uguali in web/src/types/api.ts. */
export interface PlayEn { consentText: string; roleTitle: string; rooms: Record<string, string> }
export interface RoomEn {
  title: string;
  /** id dell'oggetto -> nome */
  props: Record<string, string>;
  /** data: stessa forma, stessi id e stesso ordine di quella italiana */
  puzzles: Record<string, { title: string; prompt: string; data: Record<string, unknown> }>;
}
