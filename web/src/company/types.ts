// Tipi della dashboard aziende, dal contratto docs/api-contract.md.
import type { CandidateRequest } from "../types/api";
import type { DraftProblem, RoomDraft } from "./room-editor/types";

export type CandidateStatus = "invited" | "consented" | "playing" | "finished" | "expired";
/** Stato mostrato: una partita conclusa prima della fine è "interrotta". */
export type ShownStatus = CandidateStatus | "interrupted";

/** Versione 4. Esito scelto da una persona: il server non ne propone mai uno. */
export type DecisionOutcome = "advance" | "hold" | "stop";
export interface Decision {
  outcome: DecisionOutcome;
  reason: string;
  decidedBy: string;
  decidedAt: string;
}
/** Tempo in più dell'invito, in percentuale. Il motivo non si chiede mai. */
export type ExtraTime = 0 | 25 | 50;
export interface AccessEntry {
  actor: string;
  action: string;
  at: string;
}

/** Ruolo nel team dell'azienda. */
export type TeamRole = "owner" | "recruiter" | "viewer";
/** GET /company/members: colleghi e inviti in attesa, senza il titolare. */
export interface TeamMember {
  id: string;
  email: string;
  role: Exclude<TeamRole, "owner">;
  status: "invited" | "active";
  invitedAt: string;
  joinedAt: string | null;
  inviteExpiresAt: string | null;
}
/** Invito appena creato o rinnovato: il link si vede solo in questa risposta. */
export interface TeamInvite {
  member: TeamMember;
  inviteUrl: string;
  emailSent: boolean;
}

/** Posizione aperta: candidati della stessa selezione, tutti con lo stesso gioco. closesAt è un giorno, "2027-01-31". */
export interface Position {
  id: string;
  title: string;
  role: RoleId;
  customGameId: string | null;
  customGameName: string | null;
  closesAt: string | null;
  status: "open" | "closed";
  createdAt: string;
  counts: { invited: number; completed: number };
}
export type PositionRef = Pick<Position, "id" | "title">;

export interface Company {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  company: Company;
}

export interface CreatedCandidate {
  id: string;
  name: string;
  email: string;
  status: CandidateStatus;
  inviteUrl: string;
  expiresAt: string;
  role?: RoleId;
  customGame?: CustomGameInfo;
  /** stanze e durata massima del gioco invitato, per il messaggio */
  roomsTotal: number;
  timeSec: number;
  /** il link sostituisce quello di un invito rinnovato */
  renewed?: true;
}

/** Gioco composto usato per un invito, con le stanze copiate nell'invito. Assente nei giochi pronti. */
export interface CustomGameInfo {
  id: string | null;
  name: string;
  rooms: { id: string; title: string; timeSec: number; custom?: true }[];
}

export interface CandidateListItem {
  /** Versione 3: modalità usata più a lungo. */
  mode?: PlayMode | null;
  id: string;
  name: string;
  email: string;
  status: CandidateStatus;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationSec: number | null;
  solvedCount: number | null;
  totalPuzzles: number;
  score: { total: number; max: number } | null;
  /** Versione 2: livello più alto risolto (0 se nessuno). Assente nelle partite vecchie. */
  levelReached?: number;
  roomsSolved?: number;
  roomsTotal?: number;
  /** Conclusa dal candidato con stanze ancora da finire. */
  endedEarly?: boolean;
  role?: RoleId;
  customGame?: CustomGameInfo;
  /** Link d'invito, solo finché il candidato non ha iniziato. */
  inviteUrl?: string | null;
  inviteExpiresAt?: string | null;
  /** Versione 4: assenti se il server è precedente. */
  decision?: DecisionOutcome | null;
  requests?: CandidateRequest[];
  extraTimePct?: ExtraTime;
  /** Assente se il server non ha le posizioni. */
  position?: PositionRef | null;
}

export type RoomStatus = "locked" | "available" | "playing" | "solved" | "timeout";

export interface RoomResult {
  id: string;
  level: number;
  title: string;
  status: RoomStatus;
  startedAt: string | null;
  finishedAt: string | null;
  durationSec: number | null;
  solvedCount: number;
  totalPuzzles: number;
  score: number;
  maxScore: number;
  /** Stanza scritta dall'azienda. */
  custom?: true;
}

export type PlayMode = "desktop" | "mobile" | "vr";

export interface SessionInfo {
  /** Versione 3: modalità usata più a lungo e tutte quelle usate. */
  mode?: PlayMode | null;
  modesUsed?: PlayMode[];
  startedAt: string;
  finishedAt: string | null;
  durationSec: number | null;
  timeLimitSec: number;
  endReason: string | null;
  consentVersion: string;
  device: { class: string; screenBand: string; avgFps: number } | null;
  /** Finita prima perché il candidato non è rientrato nello schermo intero. */
  closedOutside?: boolean;
}

export interface SkillScore {
  skill: string;
  score: number;
  max: number;
}

export interface PuzzleResult {
  puzzleId: string;
  title: string;
  level: number;
  type: string;
  skill: string;
  solved: boolean;
  timeMs: number | null;
  activeMs: number | null;
  attempts: number;
  wrongAttempts: number;
  answerChanges: number;
  hintsUsed: number;
  points: number;
  maxPoints: number;
  /** Versione 2: stanza a cui appartiene l'enigma. */
  roomId?: string;
}

export interface Metrics {
  /** Versione 3: null = dato non raccolto. */
  process?: { avgFirstActionMs: number | null; reopenedPuzzles: number | null; avgRecoveryMs: number | null; solvedAfterHint: number | null };
  techIssues?: { lowFps: number; network: number; xrExit: number } | null;
  accuracy: number | null;
  speedVsExpected: number | null;
  avgAttempts: number | null;
  hintsUsed: number;
  hintsAvailable: number;
  consistency: number | null;
  puzzleOrder: string[];
  exploration: { objectsInteracted: number; objectsTotal: number; areaCoverage: number };
  anomalies: { focusLostCount: number; focusLostMs: number; pasteCount: number; pasteChars: number; fullscreenExitCount?: number | null; fullscreenAwayMs?: number | null };
}

export interface TimelineEntry {
  t: number;
  type: string;
  roomId?: string;
  puzzleId?: string;
  correct?: boolean;
  attempt?: number;
  hintNumber?: number;
  durationMs?: number;
  chars?: number;
  reason?: string;
}

export interface CandidateDetail {
  candidate: {
    id: string; name: string; email: string; status: CandidateStatus; createdAt: string; role?: RoleId; customGame?: CustomGameInfo; inviteUrl?: string | null;
    /** Versione 4: assenti se il server è precedente. */
    decision?: Decision | null;
    requests?: CandidateRequest[];
    extraTimePct?: ExtraTime;
    position?: PositionRef | null;
  };
  session: SessionInfo | null;
  score: { total: number; max: number; bySkill: SkillScore[] } | null;
  puzzles: PuzzleResult[] | null;
  metrics: Metrics | null;
  timeline: TimelineEntry[] | null;
  /** Versione 2 (tutti facoltativi: le partite vecchie non li hanno). */
  language?: string | null;
  pauses?: { count: number; totalSec: number };
  rooms?: RoomResult[];
  levelReached?: number;
  inviteExpiresAt?: string | null;
}

// Giochi e report aggregati (GET /api/company/games e /api/company/reports).
/** "personalizzato": solo giochi composti da stanze dell'azienda. */
export type RoleId = "sviluppatore" | "elettricista" | "contabile" | "assistenza" | "sistemista" | "project-manager" | "personalizzato";

export interface GameRoom {
  id: string;
  title: string;
  timeSec: number;
  puzzleCount: number;
  skills: string[];
  /** Solo giochi senza linguaggio: tipi di prova presenti nella stanza. */
  kinds?: ("pratica" | "teorica")[];
  /** Attività interattive che possono uscire nella stanza. */
  views: string[];
}

/** Gioco composto dall'azienda (GET /api/company/custom-games). */
export type PlanResource = "invites" | "games" | "rooms" | "aiCreations";

/** Abbonamento e consumo dell'azienda (GET /company/plan). Le date sono giorni, "2027-01-01". */
export interface PlanView {
  plan: "starter" | "pro" | "enterprise";
  planStatus: "active" | "suspended";
  planRenewsAt: string | null;
  planRequested: PlanView["plan"] | null;
  aiEnabled: boolean;
  /** Ha chiesto la nostra IA e aspetta l'amministratore */
  aiRequested: boolean;
  resetsOn: string;
  usage: Record<PlanResource, { used: number; max: number | null }>;
}

/** La nostra IA, vista dall'azienda (GET /company/ai). problem: perché adesso non si può usare. */
export interface OurAi {
  problem: { error: string; message: string } | null;
  /** creazioni che restano questo mese */
  left: number;
  resetsOn: string;
}

export interface CustomGame {
  id: string;
  name: string;
  role: RoleId;
  roomIds: string[];
  /** Le stanze di roomIds, nello stesso ordine. latestId: c'è una versione pubblicata più recente. */
  rooms: { id: string; title: string; timeSec: number; custom?: true; archived?: true; latestId?: string }[];
  /** Inviti creati con questo gioco. */
  candidates: number;
  createdAt: string;
}

/** Stanza scritta dall'azienda (GET /api/company/custom-rooms): ultima versione e, in `published`, quella usabile nei giochi. */
export interface CustomRoom {
  id: string;
  rootId: string;
  version: number;
  title: string;
  status: "draft" | "published";
  publishedAt: string | null;
  createdAt: string;
}
export interface CustomRoomItem extends CustomRoom { published: (GameRoom & { version: number }) | null }
export interface CustomRoomDetail extends CustomRoom { draft: RoomDraft; problems: DraftProblem[] }

export interface Game {
  id: RoleId;
  title: string;
  usesLanguages: boolean;
  totalSec: number;
  rooms: GameRoom[];
  skills: string[];
  playedCount: number;
}

export interface ReportRoom {
  roomId: string;
  title: string;
  avgScore: number | null;
  /** 0..1 */
  completionRate: number;
  custom?: true;
}

export interface ReportRow {
  candidateId: string;
  name: string;
  status: CandidateStatus;
  endedEarly?: boolean;
  /** Percentuale 0-100, null se la partita non è conclusa. */
  score: number | null;
  rooms: { roomId: string; score: number; status: RoomStatus }[];
}

export interface Report {
  role: RoleId;
  /** Solo giochi composti: inviti fatti con un elenco di stanze precedente, esclusi dal report. */
  otherVersions?: number;
  candidates: number;
  /** 0..1 */
  completionRate: number;
  avgScore: number | null;
  bySkill: { skill: string; avg: number | null }[];
  byRoom: ReportRoom[];
  /** Solo prove concluse. Con meno di 5 che hanno aperto la stanza, solved e medianSec sono null. Assente se il server è precedente. */
  rooms?: { roomId: string; level: number; title: string; opened: number; solved: number | null; medianSec: number | null }[];
  rows: ReportRow[];
}
