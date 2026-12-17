// Costruzione e download di CSV per Excel in italiano: separatore ";", BOM UTF-8, virgola decimale.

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
