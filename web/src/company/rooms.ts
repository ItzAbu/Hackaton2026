// Stanze (elenco completo dello "sviluppatore", titoli degli altri ruoli) e linguaggi (docs/api-contract.md, versione 2).
// Nessun testo di enigma né soluzione: solo dati pubblici del contratto.
import type { CandidateDetail, CustomGameInfo, RoomStatus } from "./types";

export interface RoomInfo {
  id: string;
  level: number;
  title: string;
  environment: string;
  timeMin: number;
  puzzles: number;
}

export const DEV_ROOMS: RoomInfo[] = [
  { id: "stagista", level: 1, title: "Stagista", environment: "Reception", timeMin: 6, puzzles: 3 },
  { id: "junior-dev", level: 2, title: "Junior Developer", environment: "Open space", timeMin: 8, puzzles: 3 },
  { id: "mid-dev", level: 3, title: "Mid Developer", environment: "Sala riunioni", timeMin: 10, puzzles: 4 },
  { id: "senior-dev", level: 4, title: "Senior Developer", environment: "Sala server", timeMin: 12, puzzles: 4 },
  { id: "tech-lead", level: 5, title: "Tech Lead", environment: "Ufficio di direzione", timeMin: 14, puzzles: 4 },
];

export const DEV_TOTAL_MIN = DEV_ROOMS.reduce((a, r) => a + r.timeMin, 0);
export const DEV_TOTAL_PUZZLES = DEV_ROOMS.reduce((a, r) => a + r.puzzles, 0);

export const LANGUAGES: { id: string; name: string }[] = [
  { id: "python", name: "Python" },
  { id: "javascript", name: "JavaScript" },
  { id: "typescript", name: "TypeScript" },
  { id: "java", name: "Java" },
  { id: "csharp", name: "C#" },
  { id: "cpp", name: "C++" },
  { id: "c", name: "C" },
  { id: "go", name: "Go" },
  { id: "rust", name: "Rust" },
  { id: "php", name: "PHP" },
  { id: "kotlin", name: "Kotlin" },
  { id: "swift", name: "Swift" },
  { id: "ruby", name: "Ruby" },
  { id: "dart", name: "Dart" },
  { id: "scala", name: "Scala" },
];

export const languageName = (id: string | null | undefined): string | null =>
  id ? (LANGUAGES.find((l) => l.id === id)?.name ?? id) : null;

/** Stanza mai aperta: il punteggio non c'è, non è zero. */
export const neverOpened = (status: RoomStatus): boolean => status === "locked" || status === "available";

export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
  locked: "bloccata",
  available: "non iniziata",
  playing: "in corso",
  solved: "risolta",
  timeout: "tempo scaduto",
};

// Titoli degli altri ruoli, nell'ordine dei livelli (server/src/rooms/role-*/rooms.ts).
const ROLE_TITLES: Record<string, string[]> = {
  elettricista: ["Apprendista", "Aiuto elettricista", "Elettricista qualificato", "Elettricista specializzato", "Responsabile tecnico"],
  contabile: ["Addetto amministrativo", "Contabile junior", "Contabile", "Contabile senior", "Responsabile amministrativo"],
  assistenza: ["Operatore", "Operatore esperto", "Specialista", "Referente di turno", "Responsabile assistenza"],
  sistemista: ["Apprendista", "Tecnico di rete", "Sistemista", "Sistemista specializzato", "Responsabile IT"],
};

export const roomTitle = (level: number, role?: string | null): string =>
  (ROLE_TITLES[role ?? ""] ?? DEV_ROOMS.map((r) => r.title))[level - 1] ?? `Livello ${level}`;

/** Titolo della stanza per un candidato: prima quello arrivato dal server, poi quello del ruolo. */
export const detailRoomTitle = (d: CandidateDetail, level: number): string =>
  d.rooms?.find((r) => r.level === level)?.title ?? roomTitle(level, d.candidate.role);

/** "3/5 · Mid Developer"; "-" se il dato manca (partite vecchie). Nei giochi composti le stanze non sono 5: "3 · Mid Developer".
 * Con stanze scritte dall'azienda il livello non ha un titolo: più stanze possono avere lo stesso. */
export function levelLabel(level: number | null | undefined, role?: string | null, custom?: CustomGameInfo): string {
  if (level == null) return "-";
  if (custom && level <= 0) return "nessuna";
  if (custom?.rooms.some((r) => r.custom)) return `livello ${level}`;
  if (custom) return `${level} · ${roomTitle(level, role)}`;
  if (level <= 0) return `0/${DEV_ROOMS.length} · nessuna`;
  return `${level}/${DEV_ROOMS.length} · ${roomTitle(level, role)}`;
}
