// Giochi composti dall'azienda: nome, chiave di confronto e testi. Le regole stanno sul server.
import { roleName } from "./format";
import type { CustomGame, CustomGameInfo, RoleId } from "./types";

interface Played { role?: RoleId; customGame?: CustomGameInfo }

/** Due candidati sono confrontabili solo con la stessa chiave: stesso gioco e stesso elenco di stanze. */
export const gameKey = (c: Played): string =>
  c.customGame ? `${c.customGame.id}:${c.customGame.rooms.map((r) => r.id).join(",")}` : (c.role ?? "sviluppatore");

export const gameName = (c: Played): string => c.customGame?.name ?? roleName(c.role);

/** Giochi presenti tra i candidati, per filtri e gruppi. Nomi uguali (gioco modificato): si aggiungono le stanze. */
export function gameOptions(list: Played[]): { key: string; label: string }[] {
  const byKey = new Map(list.map((c) => [gameKey(c), c]));
  const names = [...byKey.values()].map(gameName);
  return [...byKey].map(([key, c]) => {
    const name = gameName(c);
    const repeated = names.filter((n) => n === name).length > 1;
    return { key, label: repeated && c.customGame ? `${name} (${c.customGame.rooms.map((r) => r.title).join(", ")})` : name };
  });
}

/** Attività interattive (GameRoom.views). */
const VIEW_LABEL: Record<string, string> = {
  wiring: "collegare i fili",
  panel: "quadro con interruttori",
  multimeter: "multimetro",
  procedure: "ordinare le fasi",
  ledger: "registro da compilare",
  documents: "confronto di documenti",
  calculator: "calcolatrice",
};
export const viewsText = (views: string[], none = "enigmi sullo schermo"): string => views.map((v) => VIEW_LABEL[v] ?? v).join(", ") || none;

/** Ruolo dei giochi fatti solo di stanze dell'azienda. */
export const OWN_ROLE: RoleId = "personalizzato";
export const MAX_ROOMS = 5;

export const OWN_ROOMS_NOTE = "Attività scritte dalla tua azienda, non verificate da SkillEscape";
/** Avviso per i risultati; con stanze miste dice quali sono dell'azienda. null se non ce ne sono. */
export function ownRoomsNote(rooms: { title: string; custom?: true }[]): string | null {
  const own = rooms.filter((r) => r.custom);
  if (own.length === 0) return null;
  return own.length === rooms.length ? `${OWN_ROOMS_NOTE}.` : `${OWN_ROOMS_NOTE}: ${[...new Set(own.map((r) => r.title))].join(", ")}.`;
}

export type PlayableRoom = CustomGame["rooms"][number];

/** Le versioni vecchie diventano quelle pubblicate ora, allo stesso posto. */
export const withLatest = (roomIds: string[], rooms: PlayableRoom[]): string[] =>
  roomIds.map((id) => rooms.find((r) => r.id === id)?.latestId ?? id);

export const activitiesCount = (n: number): string => `${n} attività`;
export const puzzlesCount = (n: number): string => `${n} ${n === 1 ? "enigma" : "enigmi"}`;
export const roomsCount = (n: number): string => `${n} ${n === 1 ? "stanza" : "stanze"}`;
