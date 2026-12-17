// Valutazione del codice libero (code-fix con expects "code"). Niente esecuzione di codice:
// si confronta il testo normalizzato con le versioni accettate.
import type { LanguageId } from "./types.js";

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

/** righe normalizzate, senza righe vuote (l'indentazione è persa: vedi normalizeWithDepth) */
export function normalizeCode(lines: string[]): string[] {
  return lines.flatMap((l) => l.split("\n")).map(normalizeLine).filter((l) => l !== "");
}

/**
 * Per Python l'indentazione conta: ogni riga diventa `profondità|testo`, con la profondità calcolata
 * come fa l'interprete (pila delle larghezze di rientro; tab = 4 spazi). Così 2 o 4 spazi per livello
 * valgono uguale, ma una riga rientrata male dà una profondità diversa o -1 (dedent incoerente).
 */
export function normalizeWithDepth(lines: string[]): string[] {
  const out: string[] = [];
  const stack = [0];
  for (const raw of lines.flatMap((l) => l.split("\n"))) {
    const text = normalizeLine(raw);
    if (text === "") continue;
    const width = (/^[ \t]*/.exec(raw)![0]).replace(/\t/g, "    ").length;
    let depth: number;
    if (width > stack[stack.length - 1]) {
      stack.push(width);
      depth = stack.length - 1;
    } else {
      while (stack.length > 1 && width < stack[stack.length - 1]) stack.pop();
      depth = width === stack[stack.length - 1] ? stack.length - 1 : -1;
    }
    out.push(`${depth}|${text}`);
  }
  return out;
}

export function codeMatches(code: string[], accepted: string[][], language: LanguageId): boolean {
  const norm = language === "python" ? normalizeWithDepth : normalizeCode;
  const given = norm(code).join("\n");
  return accepted.some((a) => norm(a).join("\n") === given);
}
