/** Funzioni pure dell'editor di codice (nessun DOM): testabili da sole. */

export const MAX_LINES = 200;
export const MAX_BYTES = 10 * 1024;

/** Sostituzione di value.slice(from, to) con `text`, e selezione risultante. */
export interface Edit {
  from: number;
  to: number;
  text: string;
  selStart: number;
  selEnd: number;
}

export function toLines(value: string): string[] {
  return value.split("\n").map((l) => l.replace(/\r/g, ""));
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Unità di indentazione dedotta dal codice originale: 2 o 4 spazi (default 4). */
export function indentUnit(code: string[]): number {
  let min = 0;
  for (const l of code) {
    const n = /^ */.exec(l)?.[0].length ?? 0;
    if (n > 0 && l.trim() !== "" && (min === 0 || n < min)) min = n;
  }
  return min === 2 ? 2 : 4;
}

/** Inizio della riga che contiene la posizione `pos`.
 *  Attenzione: lastIndexOf con indice negativo guarda comunque l'indice 0. */
export function lineStart(value: string, pos: number): number {
  return pos <= 0 ? 0 : value.lastIndexOf("\n", pos - 1) + 1;
}

/** Righe di `cur` non presenti nella sottosequenza comune più lunga con `orig`.
 *  Oltre MAX_LINES (codice comunque non inviabile) non calcola: tutte segnate. */
export function changedLines(orig: string[], cur: string[]): boolean[] {
  const n = orig.length, m = cur.length;
  if (m > MAX_LINES || n > MAX_LINES) return new Array<boolean>(m).fill(true);
  const t: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      t[i][j] = orig[i] === cur[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = new Array<boolean>(m).fill(true);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (orig[i] === cur[j]) { out[j] = false; i++; j++; }
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return out;
}

/** Righe da inviare, oppure null se troppo lunghe o identiche all'originale. */
export function normalizeForSubmit(value: string, original: string[]): string[] | null {
  const ls = toLines(value);
  if (ls.length > MAX_LINES || byteLength(value) > MAX_BYTES) return null;
  if (ls.length === original.length && ls.every((l, i) => l === original[i])) return null;
  return ls;
}

/** Tab con cursore senza selezione: spazi fino alla prossima colonna multipla di `unit`. */
export function insertTab(value: string, pos: number, unit: number): Edit {
  const col = pos - lineStart(value, pos);
  const add = " ".repeat(unit - (col % unit));
  return { from: pos, to: pos, text: add, selStart: pos + add.length, selEnd: pos + add.length };
}

/** Tab / Shift+Tab su una o più righe. Le righe vuote non vengono indentate.
 *  Una selezione che finisce a inizio riga non include quella riga.
 *  Ritorna null se non cambia nulla. */
export function indentSelection(value: string, a: number, b: number, unit: number, outdent: boolean): Edit | null {
  const from = lineStart(value, a);
  let endBlock = value.indexOf("\n", b > a && value[b - 1] === "\n" ? b - 1 : b);
  if (endBlock === -1) endBlock = value.length;
  const block = value.slice(from, endBlock).split("\n");
  const pad = " ".repeat(unit);

  // delta di ogni riga: spazi aggiunti (>0) o tolti (<0) a inizio riga
  const deltas = block.map((l) => {
    if (outdent) {
      if (l.startsWith("\t")) return -1;
      return -Math.min(unit, /^ */.exec(l)?.[0].length ?? 0);
    }
    return l.length === 0 ? 0 : unit;
  });
  if (deltas.every((d) => d === 0)) return null;

  const out = block.map((l, i) => (deltas[i] > 0 ? pad + l : l.slice(-deltas[i])));
  const text = out.join("\n");

  // nuova posizione di un offset del vecchio testo
  const map = (p: number, isStart: boolean): number => {
    if (p > endBlock) return from + text.length + (p - endBlock); // selezione che finisce dopo l'a-capo
    let oldLine = from, newLine = from;
    for (let i = 0; i < block.length; i++) {
      const lineEnd = oldLine + block[i].length;
      if (p <= lineEnd || i === block.length - 1) {
        const col = p - oldLine;
        const d = deltas[i];
        let ncol: number;
        if (d > 0) ncol = isStart && col === 0 && b > a ? 0 : col + d; // inizio selezione a colonna 0: resta a inizio riga
        else ncol = Math.max(0, col + d);
        return newLine + ncol;
      }
      oldLine = lineEnd + 1;
      newLine += out[i].length + 1;
    }
    return p;
  };
  return { from, to: endBlock, text, selStart: map(a, true), selEnd: map(b, false) };
}

/** Invio: nuova riga con la stessa indentazione della riga corrente (fino al cursore). */
export function enterWithIndent(value: string, a: number, b: number): Edit {
  const indent = /^[ \t]*/.exec(value.slice(lineStart(value, a), a))?.[0] ?? "";
  const ins = "\n" + indent;
  return { from: a, to: b, text: ins, selStart: a + ins.length, selEnd: a + ins.length };
}

export function applyEdit(value: string, e: Edit): string {
  return value.slice(0, e.from) + e.text + value.slice(e.to);
}
