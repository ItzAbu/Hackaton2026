// Indice interno di stanze ed enigmi (nessuna logica di gioco: la usano catalog.ts e answer.ts).
import { dev1 } from "./dev-1.js";
import { ROLE_DEV_ROOMS } from "./role-dev/rooms.js";
import { ROLE_ELETTRICISTA_ROOMS } from "./role-elettricista/rooms.js";
import type { Puzzle, Room } from "./types.js";

/** dev-1 resta nel catalogo solo per mostrare le sessioni vecchie */
const legacyDev1: Room = { ...dev1, legacy: true };

export const ALL_ROOMS: Room[] = [...ROLE_DEV_ROOMS, ...ROLE_ELETTRICISTA_ROOMS, legacyDev1];
export const ROOMS_BY_ID = new Map<string, Room>(ALL_ROOMS.map((r) => [r.id, r]));

export const PUZZLES_BY_ID = new Map<string, Puzzle>();
export const ROOM_OF_PUZZLE = new Map<string, string>();
for (const room of ALL_ROOMS) {
  for (const p of room.puzzles) {
    if (PUZZLES_BY_ID.has(p.id)) throw new Error(`Id enigma duplicato nel catalogo: ${p.id}`);
    PUZZLES_BY_ID.set(p.id, p);
    ROOM_OF_PUZZLE.set(p.id, room.id);
  }
}

export const findPuzzle = (id: string): Puzzle | undefined => PUZZLES_BY_ID.get(id);
