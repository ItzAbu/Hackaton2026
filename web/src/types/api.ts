// Tipi dal contratto docs/api-contract.md e docs/room-schema.md (lato candidato).
// Qui non esistono `solution`, `hints` né punteggi: il client non li riceve mai.

export type ApiErrorCode =
  | "validation_error"
  | "unauthorized"
  | "forbidden"
  | "consent_required"
  | "not_found"
  | "conflict"
  | "invite_expired" | "company_closed"
  | "session_closed"
  | "room_closed"
  | "room_locked"
  | "too_many_events"
  | "rate_limited"
  | "network_error";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ApiErrorCode,
    message: string,
    public retryAfterSec?: number,
  ) {
    super(message);
  }
}

export type CandidateStatus = "invited" | "consented" | "playing" | "finished" | "expired";

export type RoomStatus = "locked" | "available" | "playing" | "solved" | "timeout";

export interface RoomSummary {
  id: string;
  level: number;
  title: string;
  layout: LayoutId;
  timeLimitSec: number;
  puzzleCount: number;
  status: RoomStatus;
}

export type LanguageId =
  | "python" | "javascript" | "typescript" | "java" | "csharp" | "cpp" | "c" | "go"
  | "rust" | "php" | "kotlin" | "swift" | "ruby" | "dart" | "scala";

export interface Language {
  id: LanguageId;
  name: string;
}

/** Ruolo del gioco (proposta "gioco per ELETTRICISTA e più ruoli" in docs/log/decisioni.md). */
export interface RoleInfo {
  id: string;
  title: string;
  /** false: `languages` è vuoto e `start` non richiede `language` */
  usesLanguages: boolean;
}

// Proposta multi-stanza e scelta del linguaggio (docs/log/decisioni.md), da allineare al contratto quando il backend conferma.
export interface PlayInfo {
  role: RoleInfo;
  candidateName: string;
  companyName: string;
  status: CandidateStatus;
  rooms: RoomSummary[];
  languages: Language[];
  /** en: traduzione della stessa versione, solo se il gioco ha l'inglese */
  consent: { version: string; text: string; en?: string };
  /** testi inglesi: nelle demo e, se il server li accende, nei giochi completi */
  en?: { roleTitle: string; rooms: Record<string, string> };
  session?: { sessionId: string; currentRoomId: string; language?: LanguageId };
}

export interface StartResult {
  sessionId: string;
  startedAt: string;
  currentRoomId: string;
}

export type Vec3 = [number, number, number];

export type PropType = "terminal" | "door" | (string & {});

export interface RoomProp {
  id: string;
  type: PropType;
  position: Vec3;
  rotationY?: number;
  puzzleId?: string;
  locked?: boolean;
  label?: string;
}

export interface Option {
  id: string;
  text: string;
}

export type PuzzleType = "choice" | "code-fix" | "sequence" | "numeric" | "match" | "network" | "priority";

/**
 * Suggerimento di presentazione (ruoli non informatici), il formato di `answer` NON cambia:
 * wiring = match con fili e morsetti, panel = choice su un quadro, multimeter = numeric su un multimetro, procedure = sequence con cartellini,
 * ledger = match su una pagina di registro, documents = choice tra fogli affiancati, calculator = numeric su una calcolatrice da tavolo.
 */
export type PuzzleView = "wiring" | "panel" | "multimeter" | "procedure" | "ledger" | "documents" | "calculator";

/** language: linguaggio del codice mostrato (assente se il codice vale per tutti, es. SQL o log) */
export interface ChoiceData { code?: string[]; language?: LanguageId; options: Option[]; view?: PuzzleView }
export interface CodeFixData { code: string[]; language?: LanguageId; expects: "line" | "line+text" | "code" }
export interface SequenceData { items: Option[]; view?: PuzzleView }
export interface NumericData { code?: string[]; language?: LanguageId; unit?: string; view?: PuzzleView }
export interface MatchData { left: Option[]; right: Option[]; view?: PuzzleView }

/* Impianto da costruire (docs/proposte/impianti.md): componenti e materiali, mai la rete giusta. */
/** lan: rete informatica (docs/proposte/rete-informatica.md) */
export type NetworkSystem = "electric" | "water" | "lan";
/** x, y: metri dal centro del componente */
export interface NetworkTerminal { id: string; label: string; x: number; y: number }
/** x: da sinistra (-) a destra (+) della parete; y: altezza dal pavimento; w, h: misure. In metri. */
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
/** size: diametro disegnato, in metri; color2: seconda riga (giallo-verde) */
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

interface PuzzleBase {
  id: string;
  level: number;
  skill: string;
  title: string;
  prompt: string;
  hintsAvailable: number;
  hintsUsed: number;
  solved: boolean;
  attempts: number;
}

export type Puzzle =
  | (PuzzleBase & { type: "choice"; data: ChoiceData })
  | (PuzzleBase & { type: "code-fix"; data: CodeFixData })
  | (PuzzleBase & { type: "sequence"; data: SequenceData })
  | (PuzzleBase & { type: "numeric"; data: NumericData })
  | (PuzzleBase & { type: "match"; data: MatchData })
  | (PuzzleBase & { type: "network"; data: NetworkData })
  | (PuzzleBase & { type: "priority"; data: Record<string, unknown> });

export type Answer =
  | { optionId: string }
  | { line: number; text?: string }
  /** modifica libera (code-fix con expects "code"): tutto il codice, max 200 righe / 10 KB */
  | { code: string[] }
  | { order: string[] }
  | { value: number }
  | { pairs: [string, string][] }
  /** mounted: obbligatorio se l'impianto ha mounts, altrimenti assente */
  | { links: NetworkLink[]; config?: NetworkConfig; mounted?: NetworkMounted };

export type LayoutId = "reception" | "open-space" | "sala-riunioni" | "sala-server" | "ufficio-direzione"
  | "cantiere-ingresso" | "cantiere-openspace" | "cantiere-riunioni" | "cantiere-locale-tecnico" | "cantiere-direzione"
  | "contabile-ingresso" | "contabile-archivio" | "contabile-ufficio" | "contabile-riunioni" | "contabile-direzione"
  | "assistenza-accoglienza" | "assistenza-resi" | "assistenza-centralino" | "assistenza-turni" | "assistenza-direzione"
  | (string & {});

export interface Room {
  id: string;
  title: string;
  /** livello 1-5 (proposta multi-stanza in docs/log/decisioni.md) */
  level: number;
  timeLimitSec: number;
  remainingSec: number;
  /** proposta pausa (docs/log/decisioni.md): cronometro fermo mentre è true */
  paused: boolean;
  /** secondi di pausa ancora disponibili in tutta la partita */
  pauseLeftSec: number;
  /** testi inglesi, come in PlayInfo: data ha la stessa forma e gli stessi id di quella italiana */
  en?: {
    title: string;
    props: Record<string, string>;
    puzzles: Record<string, { title: string; prompt: string; data: Puzzle["data"] }>;
  };
  role?: string;
  skills?: string[];
  scene: { layout: string; props: RoomProp[] };
  puzzles: Puzzle[];
}

export interface AnswerResult {
  correct: boolean;
  attempts: number;
  puzzleSolved: boolean;
  solvedCount: number;
  totalPuzzles: number;
  roomSolved: boolean;
  /** stanza successiva (proposta multi-stanza), null all'ultima */
  nextRoomId: string | null;
}

export interface PauseResult {
  remainingSec: number;
  pauseLeftSec: number;
}

export interface HintResult {
  hint: string;
  hintNumber: number;
  hintsLeft: number;
  /** aiuto in inglese, come in PlayInfo */
  en?: string;
}

// ---- Eventi di gioco (docs/dati.md, sezione "Eventi" del contratto) ----
export interface EventDataMap {
  room_enter: Record<string, never>;
  room_exit: { reason: "solved" | "timeout" | "exit" };
  object_interact: { objectId: string; durationMs: number };
  puzzle_open: Record<string, never>;
  puzzle_close: Record<string, never>;
  answer_submit: { attempt: number; msSinceOpen: number; correct: boolean };
  answer_change: { changes: number };
  hint_request: { hintNumber: number };
  position_sample: { x: number; z: number };
  focus_lost: Record<string, never>;
  focus_gained: { msAway: number };
  paste: { field: string; chars: number };
  session_meta: {
    device: "desktop" | "mobile";
    screenBand: "<768" | "768-1279" | "1280-1919" | ">=1920";
    avgFps: number;
  };
  mode_change: { mode: "desktop" | "mobile" | "vr" };
  first_action: { msSinceOpen: number };
  fullscreen_exit: Record<string, never>;
  fullscreen_enter: { msAway: number };
  tech_issue: { kind: "low_fps" | "network" | "xr_exit" };
}

/** Questionario finale facoltativo: voti interi da 1 a 5. */
export interface Feedback {
  clarity: number;
  difficulty: number;
  controls: number;
}

/** Richiesta del candidato all'azienda (versione 4): revisione da parte di una persona o cancellazione dei dati. */
export type RequestKind = "review" | "deletion";
export interface CandidateRequest {
  kind: RequestKind;
  status: "open" | "done";
  createdAt: string;
  closedAt: string | null;
}

/** Che cosa vedrebbe l'azienda: solo a fine demo, per ogni altro invito il server risponde 404. */
export interface PlayReport {
  role: string;
  timeLimitSec: number;
  durationSec: number | null;
  rooms: {
    id: string; level: number; title: string; status: RoomStatus;
    startedAt: string | null; finishedAt: string | null; durationSec: number | null;
    solvedCount: number; totalPuzzles: number; score: number; maxScore: number;
  }[];
  puzzles: { puzzleId: string; roomId: string; solvedAt: string | null; points: number; maxPoints: number }[];
  score: { total: number; max: number; bySkill: { skill: string; score: number; max: number }[] };
}

export type GameEventType = keyof EventDataMap;

export interface GameEvent<T extends GameEventType = GameEventType> {
  id: string;
  t: number;
  type: T;
  roomId?: string;
  puzzleId?: string;
  data?: EventDataMap[T];
}

export interface EventsResult {
  accepted: number;
  duplicates: number;
  discarded: number;
}

export interface FinishResult {
  roomsSolved: number;
  roomsTotal: number;
  solvedCount: number;
  totalPuzzles: number;
  durationSec: number;
  message: string;
}
