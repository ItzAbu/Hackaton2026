// Giochi composti dall'azienda: nome, chiave di confronto e testi. Le regole stanno sul server.
import { roleName } from "./format";
import type { CustomGameInfo, RoleId } from "./types";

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
export const viewsText = (views: string[]): string => views.map((v) => VIEW_LABEL[v] ?? v).join(", ") || "enigmi sullo schermo";

export const roomsCount = (n: number): string => `${n} ${n === 1 ? "stanza" : "stanze"}`;
