// CSV dell'elenco candidati: le righe che l'azienda sta vedendo, senza link d'invito.
import { gameName } from "./customGames";
import { STATUS_LABEL, shownStatus } from "./format";
import { formatDate, type CsvTable } from "./reports/csv";
import { levelLabel } from "./rooms";
import type { CandidateListItem } from "./types";

/** Invitato o solo consenso: la partita non è iniziata, niente conteggi. */
export const notStarted = (c: { status: string }): boolean => c.status === "invited" || c.status === "consented";

export function listTable(rows: CandidateListItem[]): CsvTable {
  return {
    headers: ["Nome", "Email", "Gioco", "Stato", "Invitato il", "Concluso il", "Durata (min)", "Enigmi risolti", "Enigmi totali", "Punteggio (%)", "Livello raggiunto"],
    rows: rows.map((c) => [
      c.name,
      c.email,
      gameName(c),
      STATUS_LABEL[shownStatus(c)],
      formatDate(c.createdAt),
      formatDate(c.finishedAt),
      c.durationSec == null ? null : Math.round(c.durationSec / 6) / 10,
      notStarted(c) ? "–" : c.solvedCount,
      c.totalPuzzles,
      c.score && c.score.max > 0 ? Math.round((c.score.total / c.score.max) * 100) : null,
      notStarted(c) ? "–" : c.levelReached == null ? null : levelLabel(c.levelReached, c.role, c.customGame),
    ]),
  };
}
