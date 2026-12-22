// CSV dell'elenco candidati: le righe che l'azienda sta vedendo, senza link d'invito.
import { STATUS_LABEL, roleName } from "./format";
import { formatDate, type CsvTable } from "./reports/csv";
import { levelLabel } from "./rooms";
import type { CandidateListItem } from "./types";

export function listTable(rows: CandidateListItem[]): CsvTable {
  return {
    headers: ["Nome", "Email", "Gioco", "Stato", "Invitato il", "Concluso il", "Durata (min)", "Enigmi risolti", "Enigmi totali", "Punteggio (%)", "Livello raggiunto"],
    rows: rows.map((c) => [
      c.name,
      c.email,
      roleName(c.role),
      STATUS_LABEL[c.status],
      formatDate(c.createdAt),
      formatDate(c.finishedAt),
      c.durationSec == null ? null : Math.round(c.durationSec / 6) / 10,
      c.solvedCount,
      c.totalPuzzles,
      c.score && c.score.max > 0 ? Math.round((c.score.total / c.score.max) * 100) : null,
      c.levelReached == null ? null : levelLabel(c.levelReached, c.role),
    ]),
  };
}
