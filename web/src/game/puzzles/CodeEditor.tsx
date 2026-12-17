import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Highlighted } from "./highlight";

/** Editor di codice fatto a mano: <textarea> trasparente sopra un <pre> evidenziato.
 *  Non registra mai i tasti premuti né il contenuto (docs/dati.md). */

export const MAX_LINES = 200;
export const MAX_BYTES = 10 * 1024;
const IDLE_MS = 2000;

export function toLines(value: string): string[] {
  return value.split("\n").map((l) => l.replace(/\r/g, ""));
}

function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Unità di indentazione dedotta dal codice originale: 2 o 4 spazi (default 4). */
function indentUnit(code: string[]): number {
  let min = 0;
  for (const l of code) {
    const n = /^ */.exec(l)?.[0].length ?? 0;
    if (n > 0 && l.trim() !== "" && (min === 0 || n < min)) min = n;
  }
  return min === 2 ? 2 : 4;
}

/** Righe di `cur` non presenti nella sottosequenza comune più lunga con `orig`. */
function changedLines(orig: string[], cur: string[]): boolean[] {
  const n = orig.length, m = cur.length;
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

interface Props {
  original: string[];
  language: string | null;
  disabled: boolean;
  /** null = risposta non valida o identica all'originale. counted = nuova sessione di modifica. */
  onChange: (lines: string[] | null, counted: boolean) => void;
  onPaste: (chars: number) => void;
}

export function CodeEditor({ original, language, disabled, onChange, onPaste }: Props) {
  const [value, setValue] = useState(() => original.join("\n"));
  const [confirmReset, setConfirmReset] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<[number, number] | null>(null);
  const lastInput = useRef(0);
  const unit = useMemo(() => indentUnit(original), [original]);

  const lines = useMemo(() => toLines(value), [value]);
  const changed = useMemo(() => changedLines(original, lines), [original, lines]);
  const nChanged = changed.filter(Boolean).length;
  const bytes = useMemo(() => byteLength(value), [value]);
  const tooLong = lines.length > MAX_LINES || bytes > MAX_BYTES;
  const identical = lines.length === original.length && nChanged === 0;

  useLayoutEffect(() => {
    const s = pendingSel.current;
    if (s && taRef.current) { taRef.current.setSelectionRange(s[0], s[1]); pendingSel.current = null; }
  });

  const update = (next: string, sel?: [number, number]) => {
    if (sel) pendingSel.current = sel;
    setValue(next);
    const now = performance.now();
    const counted = now - lastInput.current > IDLE_MS;
    lastInput.current = now;
    const ls = toLines(next);
    const bad = ls.length > MAX_LINES || byteLength(next) > MAX_BYTES;
    const same = ls.length === original.length && ls.every((l, i) => l === original[i]);
    onChange(bad || same ? null : ls, counted);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      ta.blur();
      ta.closest<HTMLElement>("[role=dialog]")?.focus();
      return;
    }
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation(); // niente uscita dal campo, niente pausa
      if (disabled) return;
      const { selectionStart: a, selectionEnd: b } = ta;
      const pad = " ".repeat(unit);
      const from = value.lastIndexOf("\n", a - 1) + 1;
      if (!e.shiftKey && a === b) {
        const col = a - from;
        const add = " ".repeat(unit - (col % unit));
        update(value.slice(0, a) + add + value.slice(b), [a + add.length, a + add.length]);
        return;
      }
      let endBlock = value.indexOf("\n", b > a && value[b - 1] === "\n" ? b - 1 : b);
      if (endBlock === -1) endBlock = value.length;
      const block = value.slice(from, endBlock).split("\n");
      let firstDelta = 0, total = 0;
      const out = block.map((l, i) => {
        let nl: string;
        if (e.shiftKey) {
          const k = Math.min(unit, /^ */.exec(l)?.[0].length ?? 0);
          nl = l.slice(k);
          if (i === 0) firstDelta = -k;
          total -= k;
        } else {
          nl = pad + l;
          if (i === 0) firstDelta = unit;
          total += unit;
        }
        return nl;
      });
      const na = Math.max(from, a + firstDelta);
      update(value.slice(0, from) + out.join("\n") + value.slice(endBlock), [na, Math.max(na, b + total)]);
      return;
    }
    if (e.key === "Enter" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      const { selectionStart: a, selectionEnd: b } = ta;
      const from = value.lastIndexOf("\n", a - 1) + 1;
      const indent = /^[ \t]*/.exec(value.slice(from, a))?.[0] ?? "";
      const ins = "\n" + indent;
      update(value.slice(0, a) + ins + value.slice(b), [a + ins.length, a + ins.length]);
    }
    // Ctrl+Invio sale fino al pannello, che invia la risposta
  };

  const reset = () => {
    setConfirmReset(false);
    update(original.join("\n"), [0, 0]);
    lastInput.current = 0;
    onChange(null, true);
    taRef.current?.focus();
  };

  return (
    <div>
      <div className="pz-ed" data-disabled={disabled || undefined}>
        <div className="pz-ed-scroll">
          <div className="pz-ed-gutter" aria-hidden="true">
            {lines.map((_, i) => (
              <div key={i} className={`pz-ed-no${changed[i] ? " pz-ed-mod" : ""}`}>{i + 1}</div>
            ))}
          </div>
          <div className="pz-ed-stack">
            <pre className="pz-ed-pre" aria-hidden="true">
              {lines.map((l, i) => (
                <div key={i} className="pz-ed-line"><Highlighted text={l} language={language} /></div>
              ))}
            </pre>
            <textarea ref={taRef} className="pz-ed-ta" value={value} readOnly={disabled}
              aria-label="Editor del codice: modifica il codice direttamente. Tab inserisce spazi, Esc esce dall'editor, Ctrl+Invio invia."
              spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" wrap="off"
              rows={lines.length}
              onChange={(e) => update(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={(e) => onPaste(e.clipboardData.getData("text").length)} />
          </div>
        </div>
      </div>
      <div className="pz-ed-bar">
        <span className="pz-ed-info">
          {lines.length} righe · {nChanged} {nChanged === 1 ? "modificata" : "modificate"}
          <span className="pz-ed-legend" aria-hidden="true"> (segnate in giallo)</span>
        </span>
        {confirmReset ? (
          <span className="pz-ed-confirm" role="alert">
            Perdi le tue modifiche. Sicuro?
            <button type="button" className="pz-btn pz-small" onClick={reset}>Sì, ripristina</button>
            <button type="button" className="pz-btn pz-small pz-secondary" onClick={() => setConfirmReset(false)}>No</button>
          </span>
        ) : (
          <button type="button" className="pz-btn pz-small pz-secondary" disabled={disabled || identical}
            onClick={() => setConfirmReset(true)}>Ripristina codice originale</button>
        )}
      </div>
      {tooLong && (
        <div className="pz-banner pz-err" role="alert">
          <span className="pz-icon" aria-hidden="true">!</span>
          <span>Codice troppo lungo (max {MAX_LINES} righe e 10 KB): accorcialo per poter inviare.</span>
        </div>
      )}
    </div>
  );
}
