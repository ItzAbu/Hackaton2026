// Indice interno di stanze ed enigmi (nessuna logica di gioco: la usano catalog.ts e answer.ts).
import { DEMO_DEV_ROOMS, DEMO_ELETTRICISTA_ROOMS, DEMO_IDRAULICO_ROOMS, DEMO_SISTEMISTA_ROOMS } from "./demo/rooms.js";
import { dev1 } from "./dev-1.js";
import { NETWORK_ENABLED } from "./network/enabled.js";
import { ROLE_DEV_ROOMS } from "./role-dev/rooms.js";
import { ROLE_ASSISTENZA_ROOMS } from "./role-assistenza/rooms.js";
import { ROLE_CONTABILE_ROOMS } from "./role-contabile/rooms.js";
import { ROLE_ELETTRICISTA_ROOMS } from "./role-elettricista/rooms.js";
import { ROLE_IDRAULICO_ROOMS } from "./role-idraulico/rooms.js";
import { ROLE_PROJECT_MANAGER_ROOMS } from "./role-project-manager/rooms.js";
import { ROLE_SISTEMISTA_ROOMS } from "./role-sistemista/rooms.js";
import type { Puzzle, Room } from "./types.js";

/**
 * I giochi: per aggiungerne uno basta una voce qui (l'ordine è quello del catalogo).
 * available: false = fuori da inviti, demo e catalogo aziende; le partite già create restano giocabili.
 * Con usesLanguages: false ogni stanza estrae almeno una prova pratica (data.view) e una teorica.
 */
export const ROLE_DEFS = {
  sviluppatore: { title: "Sviluppatore", usesLanguages: true, available: true, rooms: ROLE_DEV_ROOMS },
  elettricista: { title: "Elettricista", usesLanguages: false, available: true, rooms: ROLE_ELETTRICISTA_ROOMS },
  // available: true solo quando il frontend ha le scene contabile-* e un contabile ha controllato i contenuti
  contabile: { title: "Contabile", usesLanguages: false, available: false, rooms: ROLE_CONTABILE_ROOMS },
  // available: true solo quando il frontend ha le scene assistenza-* e una persona del mestiere ha controllato i contenuti
  assistenza: { title: "Assistenza clienti", usesLanguages: false, available: false, rooms: ROLE_ASSISTENZA_ROOMS },
  // available: true solo quando il frontend ha le scene idraulica-* e un idraulico ha controllato i contenuti
  idraulico: { title: "Idraulico", usesLanguages: false, available: false, rooms: ROLE_IDRAULICO_ROOMS },
  // con gli impianti accesi si può provare; per i candidati veri solo quando un sistemista ha controllato i contenuti
  sistemista: { title: "Sistemista di rete", usesLanguages: false, available: NETWORK_ENABLED, rooms: ROLE_SISTEMISTA_ROOMS },
  // available: true solo quando una persona del mestiere ha controllato i contenuti (le scene ci sono già)
  "project-manager": { title: "Project manager", usesLanguages: false, available: false, rooms: ROLE_PROJECT_MANAGER_ROOMS },
  // giochi di sole stanze scritte dall'azienda (company-rooms.ts): nessuna stanza nostra, mai un gioco standard
  personalizzato: { title: "Personalizzato", usesLanguages: false, available: false, rooms: [] },
  // demo pubblica: stesso gioco per il candidato, stanze ed enigmi a parte; mai sceglibile (available: false)
  "demo-sviluppatore": { title: "Sviluppatore", usesLanguages: true, available: false, rooms: DEMO_DEV_ROOMS },
  "demo-elettricista": { title: "Elettricista", usesLanguages: false, available: false, rooms: DEMO_ELETTRICISTA_ROOMS },
  "demo-idraulico": { title: "Idraulico", usesLanguages: false, available: false, rooms: DEMO_IDRAULICO_ROOMS },
  "demo-sistemista": { title: "Sistemista di rete", usesLanguages: false, available: false, rooms: DEMO_SISTEMISTA_ROOMS },
} satisfies Record<string, { title: string; usesLanguages: boolean; available: boolean; rooms: Room[] }>;

/** dev-1 resta nel catalogo solo per mostrare le sessioni vecchie */
const legacyDev1: Room = { ...dev1, legacy: true };

export const ALL_ROOMS: Room[] = [...Object.values(ROLE_DEFS).flatMap((d) => d.rooms), legacyDev1];
export const ROOMS_BY_ID = new Map<string, Room>(ALL_ROOMS.map((r) => [r.id, r]));

export const PUZZLES_BY_ID = new Map<string, Puzzle>();
export const ROOM_OF_PUZZLE = new Map<string, string>();
function indexPuzzles(room: Room) {
  for (const p of room.puzzles) {
    if (PUZZLES_BY_ID.has(p.id)) throw new Error(`Id enigma duplicato nel catalogo: ${p.id}`);
    PUZZLES_BY_ID.set(p.id, p);
    ROOM_OF_PUZZLE.set(p.id, room.id);
  }
}
ALL_ROOMS.forEach(indexPuzzles);

/** Stanza pubblicata da un'azienda: si trova per id, ma resta fuori da ALL_ROOMS (e quindi dai giochi standard). */
export function addCompanyRoom(room: Room & { companyId: string }) {
  if (ROOMS_BY_ID.has(room.id)) return;
  indexPuzzles(room);
  ROOMS_BY_ID.set(room.id, room);
}

export const findPuzzle = (id: string): Puzzle | undefined => PUZZLES_BY_ID.get(id);
