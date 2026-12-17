// Valutazione del codice libero (code-fix con expects "code") nel server finto. Solo sviluppo.
// Niente esecuzione di codice: si confronta il testo normalizzato con le soluzioni accettate.
import { ApiError } from "../../types/api";

export const MAX_CODE_LINES = 200;
export const MAX_CODE_BYTES = 10 * 1024;

/** trim, virgolette unificate, spazi compressi e tolti attorno agli operatori, `;` finale tolto */
export function normalizeLine(line: string): string {
  return line
    .trim()
    .replace(/"/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\s*([-+*/%=<>!&|^~?:,;()[\]{}.])\s*/g, "$1")
    .replace(/;+$/, "");
}

/** righe normalizzate, senza righe vuote */
export function normalizeCode(lines: string[]): string[] {
  return lines.flatMap((l) => l.split("\n")).map(normalizeLine).filter((l) => l !== "");
}

export function codeMatches(code: string[], accepted: string[][]): boolean {
  const given = normalizeCode(code).join("\n");
  return accepted.some((a) => normalizeCode(a).join("\n") === given);
}

/** 400 se `code` non è un array di stringhe o supera i limiti */
export function validateCode(code: unknown): asserts code is string[] {
  if (!Array.isArray(code) || code.some((l) => typeof l !== "string")) {
    throw new ApiError(400, "validation_error", "Il codice deve essere un elenco di righe.");
  }
  if (code.length > MAX_CODE_LINES) throw new ApiError(400, "validation_error", `Al massimo ${MAX_CODE_LINES} righe.`);
  if (new TextEncoder().encode(code.join("\n")).length > MAX_CODE_BYTES) {
    throw new ApiError(400, "validation_error", "Il codice supera i 10 KB.");
  }
}
