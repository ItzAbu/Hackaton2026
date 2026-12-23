// Righe incollate da un foglio di calcolo: che cosa entra nell'attività e che cosa no, con il motivo.
import { KINDS } from "./draft";
import type { Activity } from "./types";

export interface Pasted {
  /** attività con le righe entrate */
  next: Activity;
  /** at: posto preso nell'elenco */
  added: { cells: string[]; at: number }[];
  dropped: { text: string; reason: string }[];
}

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const same = (a: string, b: string) => tidy(a).toLowerCase() === tidy(b).toLowerCase();
/** Il foglio di calcolo mette tra virgolette le caselle che ne contengono. shortcut: una casella con un a capo dentro diventa due righe, si vede nell'anteprima. */
const cell = (s: string) => tidy(/^\s*"((?:[^"]|"")*)"\s*$/.exec(s)?.[1].replaceAll('""', '"') ?? s);

/** Prima si riempiono le righe vuote, poi se ne aggiungono: quelle già scritte, e la voce giusta, restano al loro posto. */
export function pasteRows(a: Activity, text: string): Pasted {
  const { max, chars } = KINDS[a.kind];
  const two = "pairs" in a;
  const rows = two ? a.pairs.map((p) => [p.left, p.right]) : ("options" in a ? a.options : "steps" in a ? a.steps : []).map((r) => [r]);
  const added: Pasted["added"] = [];
  const dropped: Pasted["dropped"] = [];
  for (const line of text.split(/\r\n|\r|\n/)) {
    const cells = line.split(two && !line.includes("\t") ? ";" : "\t").map(cell);
    while (cells.length > 1 && !cells[cells.length - 1]) cells.pop();
    if (cells.every((c) => !c)) continue;
    const free = rows.findIndex((r) => r.every((c) => !c.trim()));
    const reason =
      cells.length > (two ? 2 : 1) ? (two ? "Ha più di due colonne" : "Ha più di una colonna")
      : two && (cells.length < 2 || !cells[0]) ? "Manca una delle due colonne"
      : cells.some((c) => c.length > chars) ? `Supera i ${chars} caratteri`
      : cells.some((c, i) => rows.some((r) => same(r[i], c))) ? "C'è già un testo uguale"
      : free < 0 && rows.length >= max ? `L'elenco è pieno: al massimo ${max} righe`
      : "";
    if (reason) { dropped.push({ text: cells.join(" | "), reason }); continue; }
    const at = free < 0 ? rows.length : free;
    rows[at] = cells;
    added.push({ cells, at });
  }
  const next: Activity =
    "pairs" in a ? { ...a, pairs: rows.map(([left, right]) => ({ left, right })) }
    : "options" in a ? { ...a, options: rows.map(([r]) => r) }
    : "steps" in a ? { ...a, steps: rows.map(([r]) => r) }
    : a;
  return { next, added, dropped };
}
