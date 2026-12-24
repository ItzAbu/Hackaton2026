// Valutazione del codice libero (code-fix con expects "code") e degli impianti (network) nel server finto. Solo sviluppo.
// Niente esecuzione di codice: si confronta il testo normalizzato con le soluzioni accettate.
import { ApiError, type NetworkData, type NetworkLink, type NetworkMounted } from "../../types/api";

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

/** 400 se i collegamenti non sono al massimo 24, usano morsetti e materiali che non ci sono o, in rete, due cavi nella stessa porta */
export function validateLinks(data: NetworkData, links: unknown): asserts links is NetworkLink[] {
  const ends = new Set(data.nodes.flatMap((n) => n.terminals.map((t) => `${n.id}.${t.id}`)));
  const ok = (l: NetworkLink | null) => !!l && l.from !== l.to && ends.has(l.from) && ends.has(l.to) && data.materials.some((m) => m.id === l.material);
  if (!Array.isArray(links) || links.length > 24 || !links.every(ok) || (data.system === "lan" && new Set(links.flatMap((l) => [l.from, l.to])).size < links.length * 2)) throw new ApiError(400, "validation_error", "Collegamenti non validi.");
}

/** Punti e tipi che non esistono: 400. Con mounts mounted è obbligatorio, senza non ci deve essere. */
export function validateMounted(data: NetworkData, mounted: unknown): asserts mounted is NetworkMounted | undefined {
  const ok = data.mounts ? !!mounted && typeof mounted === "object" && Object.entries(mounted).every(([id, type]) => data.mounts?.some((m) => m.id === id) && data.stock?.some((s) => s.type === type)) : mounted === undefined;
  if (!ok) throw new ApiError(400, "validation_error", "Pezzi montati non validi.");
}

/** swaps: coppie di morsetti scambiabili (i due di un interruttore) */
export interface MockNet { nets: { materials: string[]; terminals: string[] }[]; swaps: [string, string][] }

/** Versione breve di server/src/rooms/network/check.ts: contano i gruppi di morsetti uniti, non i singoli cavi. Senza giunzioni. */
export function linksMatch(links: NetworkLink[], { nets, swaps }: MockNet): boolean {
  if (swaps.length) {
    const [[a, b], ...rest] = swaps;
    const turn = (x: string) => (x === a ? b : x === b ? a : x);
    return linksMatch(links, { nets, swaps: rest }) || linksMatch(links.map((l) => ({ ...l, from: turn(l.from), to: turn(l.to) })), { nets, swaps: rest });
  }
  const groups: Set<string>[] = [];
  for (const { from, to } of links) {
    const touched = groups.filter((g) => g.has(from) || g.has(to));
    for (const g of touched) groups.splice(groups.indexOf(g), 1);
    groups.push(new Set([from, to, ...touched.flatMap((g) => [...g])]));
  }
  return groups.length === nets.length && groups.every((g) => nets.some((n) =>
    n.terminals.length === g.size && n.terminals.every((t) => g.has(t)) && links.every((l) => !g.has(l.from) || n.materials.includes(l.material))));
}
