import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Highlighted } from "./highlight";
import {
  MAX_BYTES, MAX_LINES, applyEdit, byteLength, changedLines, enterWithIndent, indentSelection, indentUnit,
  insertTab, normalizeForSubmit, toLines,
  type Edit,
} from "./editing";
import { tr } from "../text";

export { MAX_BYTES, MAX_LINES, toLines };

/** Editor di codice fatto a mano: <textarea> trasparente sopra un <pre> evidenziato.
 *  Non registra mai i tasti premuti né il contenuto (docs/dati.md). */

const IDLE_MS = 2000;

interface Props {
  original: string[];
  /** righe da cui ripartire, se diverse dall'originale */
  initial?: string[];
  language: string | null;
  disabled: boolean;
  /** lines: null = risposta non valida o identica all'originale. counted = nuova sessione di modifica. raw = testo com'è. */
  onChange: (lines: string[] | null, counted: boolean, raw: string[]) => void;
  onPaste: (chars: number) => void;
}

export function CodeEditor({ original, initial, language, disabled, onChange, onPaste }: Props) {
  const [value, setValue] = useState(() => (initial ?? original).join("\n"));
  const [confirmReset, setConfirmReset] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<[number, number] | null>(null);
  const lastInput = useRef(0);
  const forceCount = useRef(false);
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

  /** Con la tastiera del telefono aperta limita il pannello all'area visibile (visualViewport),
   *  così il campo e i bottoni restano sopra la tastiera. Senza tastiera non cambia nulla. */
  useEffect(() => {
    const vv = window.visualViewport;
    const overlay = taRef.current?.closest<HTMLElement>(".pz-overlay");
    if (!vv || !overlay) return;
    const reset = () => {
      overlay.style.removeProperty("--pz-vh");
      overlay.style.removeProperty("top");
      overlay.style.removeProperty("height");
    };
    const fit = () => {
      const keyboardOpen = window.innerHeight - vv.height > 80;
      if (!keyboardOpen) { reset(); return; }
      overlay.style.setProperty("--pz-vh", `${vv.height}px`);
      overlay.style.top = `${vv.offsetTop}px`;
      overlay.style.height = `${vv.height}px`;
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      reset();
    };
  }, []);

  /** Unico punto in cui il contenuto cambia (digitazione, incolla, annulla, tasti speciali). */
  const update = (next: string, sel?: [number, number]) => {
    if (sel) pendingSel.current = sel;
    setValue(next);
    const now = performance.now();
    const counted = forceCount.current || now - lastInput.current > IDLE_MS;
    forceCount.current = false;
    lastInput.current = now;
    onChange(normalizeForSubmit(next, original), counted, toLines(next));
  };

  /** Applica una modifica passando dal browser (execCommand), così Ctrl+Z / Ctrl+Y restano coerenti;
   *  se non è supportato, imposta il valore direttamente. */
  const applyViaBrowser = (ta: HTMLTextAreaElement, edit: Edit) => {
    const expected = applyEdit(ta.value, edit);
    let done = false;
    if (edit.text !== "") {
      ta.focus();
      ta.setSelectionRange(edit.from, edit.to);
      try { done = document.execCommand("insertText", false, edit.text); } catch { done = false; }
      if (done && ta.value !== expected) done = false;
    }
    if (done) {
      pendingSel.current = [edit.selStart, edit.selEnd];
      ta.setSelectionRange(edit.selStart, edit.selEnd);
    } else {
      update(expected, [edit.selStart, edit.selEnd]);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey;
    // Ctrl+Invio sale fino al pannello, che invia la risposta. Il resto non deve arrivare al gioco
    // (le scorciatoie del browser come Ctrl+C/V/Z non vengono bloccate: niente preventDefault).
    if (!(e.key === "Enter" && e.ctrlKey)) e.stopPropagation();
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      ta.blur();
      // ai pulsanti in fondo: dal pannello il Tab rientrerebbe nell'editor, senza via d'uscita
      const panel = ta.closest<HTMLElement>("[role=dialog]");
      (panel?.querySelector<HTMLElement>(".gm-sheet-foot button:enabled") ?? panel)?.focus();
      return;
    }
    if (e.key === "Tab" && plain) {
      e.preventDefault(); // niente uscita dal campo
      if (disabled) return;
      const { selectionStart: a, selectionEnd: b } = ta;
      const edit = a === b && !e.shiftKey
        ? insertTab(ta.value, a, unit)
        : indentSelection(ta.value, a, b, unit, e.shiftKey);
      if (edit) applyViaBrowser(ta, edit);
      return;
    }
    if (e.key === "Enter" && plain) {
      e.preventDefault();
      if (disabled) return;
      applyViaBrowser(ta, enterWithIndent(ta.value, ta.selectionStart, ta.selectionEnd));
    }
  };

  const reset = () => {
    setConfirmReset(false);
    const ta = taRef.current;
    const orig = original.join("\n");
    forceCount.current = true;
    if (ta) {
      ta.focus();
      ta.setSelectionRange(0, ta.value.length);
      let done: boolean;
      try { done = orig !== "" && document.execCommand("insertText", false, orig); } catch { done = false; }
      if (!done || ta.value !== orig) update(orig);
      pendingSel.current = [0, 0];
      ta.setSelectionRange(0, 0);
      ta.scrollTop = 0;
    } else {
      update(orig, [0, 0]);
    }
    forceCount.current = false;
    lastInput.current = 0; // la prossima modifica apre una nuova sessione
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
              aria-label={tr("Editor del codice: modifica il codice direttamente. Tab inserisce spazi, Esc esce dall'editor, Ctrl+Invio invia.")}
              spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" wrap="off"
              rows={lines.length}
              onChange={(e) => update(e.target.value)}
              onKeyDown={onKeyDown}
              onKeyUp={(e) => e.stopPropagation()}
              // il textarea non deve scorrere per conto suo: lo scorrimento è del contenitore
              onScroll={(e) => { e.currentTarget.scrollTop = 0; e.currentTarget.scrollLeft = 0; }}
              onPaste={(e) => { if (!disabled) onPaste(e.clipboardData.getData("text").length); }} />
          </div>
        </div>
      </div>
      <div className="pz-ed-bar">
        <span className="pz-ed-info">
          {tr("{0} righe, {1} {2}", lines.length, nChanged, nChanged === 1 ? tr("modificata") : tr("modificate"))}
          <span className="pz-ed-legend" aria-hidden="true"> {tr("(segnate in blu)")}</span>
        </span>
        {confirmReset ? (
          <span className="pz-ed-confirm" role="alert">
            {tr("Perdi le tue modifiche. Sicuro?")}
            <button type="button" className="gm-btn gm-small gm-primary" onClick={reset}>{tr("Sì, ripristina")}</button>
            <button type="button" className="gm-btn gm-small" onClick={() => setConfirmReset(false)}>No</button>
          </span>
        ) : (
          <button type="button" className="gm-btn gm-small" disabled={disabled || identical}
            onClick={() => setConfirmReset(true)}>{tr("Ripristina codice originale")}</button>
        )}
      </div>
      {tooLong && (
        <div className="pz-banner pz-err" role="alert">
          <span className="pz-icon" aria-hidden="true">!</span>
          <span>{tr("Codice troppo lungo (max {0} righe e 10 KB): accorcialo per poter inviare.", MAX_LINES)}</span>
        </div>
      )}
    </div>
  );
}
