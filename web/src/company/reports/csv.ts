// Costruzione e download di CSV per Excel in italiano: separatore ";", BOM UTF-8, virgola decimale.
import { ROLE_LABEL, STATUS_LABEL, shownStatus } from "../format";
import { ROOM_STATUS_LABEL, neverOpened } from "../rooms";
import type { CandidateListItem, Report } from "../types";

export type Cell = string | number | boolean | null | undefined;

export interface CsvTable {
  headers: string[];
  rows: Cell[][];
}

const SEPARATOR = ";";
const BOM = "﻿";

/** Converte una cella in testo CSV (con protezione da CSV injection ed escape). */
export function formatCell(value: Cell): string {
  if (value == null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return String(Number(value.toFixed(4))).replace(".", ",");
  }
  if (typeof value === "boolean") return value ? "sì" : "no";
  let s = value;
  // CSV injection: le formule iniziano con = + - @ tab o CR.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[";\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(table: CsvTable): string {
  const lines = [table.headers, ...table.rows].map((r) => r.map(formatCell).join(SEPARATOR));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** Scarica il testo come file tramite Blob e link temporaneo. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Data e ora locali in formato italiano (gg/mm/aaaa hh:mm); vuoto se manca o non è valida. */
export function formatDate(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Un candidato per riga: ruolo, esito, dati di contatto e tempi (dalla lista candidati, uniti per id) e, per ogni stanza, punteggio (%) e stato. Con un gioco composto c'è anche il suo nome. */
export function reportTable(report: Report, candidates: CandidateListItem[] = [], customName?: string): CsvTable {
  const roomHeaders = report.byRoom.flatMap((r) => {
    const title = r.custom ? `${r.title} (scritta dall'azienda)` : r.title;
    return [`${title} - punteggio (%)`, `${title} - stato`];
  });
  const byId = new Map(candidates.map((c) => [c.id, c]));
  return {
    headers: [
      "Ruolo", ...(customName ? ["Gioco"] : []), "Nome", "Email", "Stato", "Invitato il", "Concluso il", "Durata (min)",
      "Punteggio (%)", "Stanze superate", ...roomHeaders,
    ],
    rows: report.rows.map((row) => {
      const c = byId.get(row.candidateId);
      return [
        ROLE_LABEL[report.role],
        ...(customName ? [customName] : []),
        row.name,
        c?.email,
        STATUS_LABEL[shownStatus(row)],
        formatDate(c?.createdAt),
        formatDate(c?.finishedAt),
        c?.durationSec == null ? undefined : Math.round(c.durationSec / 6) / 10,
        row.score,
        row.rooms.filter((x) => x.status === "solved").length,
        ...report.byRoom.flatMap((r) => {
          const x = row.rooms.find((y) => y.roomId === r.roomId);
          // a partita chiusa una stanza "in corso" è stata lasciata a metà
          const left = x?.status === "playing" && (row.status === "finished" || row.status === "expired");
          return [x && !neverOpened(x.status) ? x.score : undefined, x ? (left ? "interrotta" : ROOM_STATUS_LABEL[x.status]) : undefined];
        }),
      ];
    }),
  };
}
