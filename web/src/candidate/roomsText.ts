import type { RoomSummary } from "../types/api";

/** "5 stanze di difficoltà crescente", "2 stanze" se l'azienda ha scelto un altro ordine, "1 stanza". */
export function roomsText(rooms: RoomSummary[]): string {
  if (rooms.length === 1) return "1 stanza";
  const rising = rooms.every((r, i) => i === 0 || r.level > rooms[i - 1].level);
  return `${rooms.length} stanze${rising ? " di difficoltà crescente" : ""}`;
}
