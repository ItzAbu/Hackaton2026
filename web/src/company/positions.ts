// Posizioni aperte: stato mostrato, giorni e lettura dal server.
import { useFetch } from "./admin/useFetch";
import { api } from "./api";
import { roleName } from "./format";
import { useAccess } from "./team";
import type { Position } from "./types";

export const POSITIONS_PATH = "/company/positions";

/** Il giorno di oggi in Italia, "2027-01-31": come lo conta il server. */
export const romeToday = (now = new Date()): string =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export type PositionState = "open" | "closed" | "expired";
export const POSITION_STATE: Record<PositionState, string> = { open: "aperta", closed: "chiusa", expired: "scaduta" };
/** Scaduta: aperta, ma l'ultimo giorno per gli inviti è passato. */
export const positionState = (p: Pick<Position, "status" | "closesAt">, today = romeToday()): PositionState =>
  p.status === "closed" ? "closed" : p.closesAt && p.closesAt < today ? "expired" : "open";

export const positionGame = (p: Pick<Position, "role" | "customGameName">): string => p.customGameName ?? roleName(p.role);

/** Vuoto finché non si sa se il server le ha, e per sempre con un server precedente. */
export function usePositions(): { positions: Position[]; loaded: boolean; error?: string; reload: () => void } {
  const { hasTeam } = useAccess();
  const { data, error, reload } = useFetch(`positions-${!!hasTeam}`, async () => (hasTeam ? (await api.positions()).positions : []));
  return { positions: data ?? [], loaded: !!hasTeam && !!data, error, reload };
}
