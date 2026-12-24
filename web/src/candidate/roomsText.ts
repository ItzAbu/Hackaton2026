import type { RoomSummary } from "../types/api";
import { tr } from "../game/text";

export const puzzlesText = (n: number): string => `${n} ${n === 1 ? tr("enigma") : tr("enigmi")}`;

/** "5 stanze di difficoltà crescente", "2 stanze" se l'azienda ha scelto un altro ordine, "1 stanza". */
export function roomsText(rooms: RoomSummary[]): string {
  if (rooms.length === 1) return tr("1 stanza");
  const rising = rooms.every((r, i) => i === 0 || r.level > rooms[i - 1].level);
  return tr("{0} stanze{1}", rooms.length, rising ? tr(" di difficoltà crescente") : "");
}

/** Minuti di gioco e tetto dall'avvio: il server concede 5 minuti oltre le stanze (PAUSE_BUDGET_SEC). */
export function gameMinutes(rooms: { timeLimitSec: number }[]): { play: number; max: number } {
  const play = Math.round(rooms.reduce((n, r) => n + r.timeLimitSec, 0) / 60);
  return { play, max: play + 5 };
}
