// Stanze del ruolo "sviluppatore" e linguaggi (docs/api-contract.md, versione 2).
// Nessun testo di enigma né soluzione: solo dati pubblici del contratto.
import type { RoomStatus } from "./types";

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

export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
  locked: "bloccata",
  available: "non iniziata",
  playing: "in corso",
  solved: "risolta",
  timeout: "tempo scaduto",
};

export const roomTitle = (level: number): string => DEV_ROOMS.find((r) => r.level === level)?.title ?? `Livello ${level}`;

/** "3/5 · Mid Developer"; stringa vuota se il dato manca (partite vecchie). */
export function levelLabel(level: number | null | undefined): string {
  if (level == null) return "-";
  if (level <= 0) return `0/${DEV_ROOMS.length} · nessuna`;
  return `${level}/${DEV_ROOMS.length} · ${roomTitle(level)}`;
}
