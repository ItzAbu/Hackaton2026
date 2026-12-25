// CSV dell'elenco candidati: le righe che l'azienda sta vedendo, senza link d'invito.
import { gameName } from "./customGames";
import { OUTCOME_LABEL, openRequestsText } from "./followUp";
import { LIST_STATUS_LABEL, listStatus } from "./format";
import { formatDate, type CsvTable } from "./reports/csv";
import type { CandidateListItem } from "./types";

/** Invitato o solo consenso: la partita non è iniziata, niente conteggi. */
export const notStarted = (c: { status: string }): boolean => c.status === "invited" || c.status === "consented";

export function listTable(rows: CandidateListItem[]): CsvTable {
  // un server senza posizioni non manda il campo: niente colonna
  const withPosition = rows.some((c) => c.position !== undefined);
  return {
    headers: ["Nome", "Email", "Gioco", "Stato", "Invitato il", "Concluso il", "Durata (min)", "Enigmi risolti", "Enigmi totali", "Punteggio (%)", "Tempo in più (%)", "Stanze risolte", "Stanze totali", "Decisione", "Richieste aperte", ...(withPosition ? ["Posizione"] : [])],
    rows: rows.map((c) => [
      c.name,
      c.email,
      gameName(c),
      LIST_STATUS_LABEL[listStatus(c)],
      formatDate(c.createdAt),
      formatDate(c.finishedAt),
      c.durationSec == null ? null : Math.round(c.durationSec / 6) / 10,
      notStarted(c) ? "–" : c.solvedCount,
      c.totalPuzzles,
      c.score && c.score.max > 0 ? Math.round((c.score.total / c.score.max) * 100) : null,
      c.extraTimePct,
      notStarted(c) ? "–" : c.roomsSolved,
      c.roomsTotal,
      c.decision ? OUTCOME_LABEL[c.decision] : null,
      openRequestsText(c),
      ...(withPosition ? [c.position?.title ?? null] : []),
    ]),
  };
}
