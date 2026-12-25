import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, type Answer, type HintResult } from "../../types/api";
import type { PuzzlePanelProps } from "../contracts";
import { isTouch } from "../input/device";
import { ChoiceInput, CodeFixInput, MatchInput, NumericInput, SequenceInput } from "./types-components";
import { CalculatorInput, LanInput, MultimeterInput, NetworkInput, PanelInput, WiringInput } from "./practical";
import { pieceOf } from "./network/links";
import { ALREADY_WRONG, type Draft, type PanelMemory, type Work } from "./types";
import "./puzzles.css";
import { tr } from "../text";

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 || e.code === "rate_limited") return tr("Attendi un attimo");
    if (e.code === "network_error") return tr("Problema di rete, riprova.");
    if (e.code === "session_closed") return tr("La sessione è chiusa.");
    return e.message || tr("Si è verificato un errore.");
  }
  return tr("Si è verificato un errore, riprova.");
}

/** clock: tempo rimasto, mostrato nel pannello solo dove copre la barra di gioco (telefono in orizzontale). */
export function PuzzlePanel({ puzzle, submit, requestHint, onClose, track, clock, loadDraft, saveDraft, hints: kept }: PuzzlePanelProps & PanelMemory & { clock?: string }) {
  const pid = puzzle.id;
  const openedAt = useRef(0);
  const opened = useRef(false);
  const closed = useRef(false);
  const acted = useRef(false);
  const mounted = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const hintsRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef(track);
  // aggiorna il riferimento dopo il render (non durante), prima degli altri effetti
  useEffect(() => { trackRef.current = track; }, [track]);

  // riaprendo si riparte dalla bozza
  const [start] = useState(() => loadDraft?.());
  const draft = useRef<Draft>(start ?? { answer: null, changes: 0 });
  const keep = (d: Draft) => { draft.current = { wrong: draft.current.wrong, ...d }; saveDraft?.(draft.current); };
  const [complete, setComplete] = useState(!!start?.answer);
  const [busy, setBusy] = useState(false);
  const [lastAttempts, setAttempts] = useState(puzzle.attempts);
  const attempts = Math.max(lastAttempts, puzzle.attempts);
  const [answered, setSolved] = useState(puzzle.solved);
  // puzzle.solved può arrivare anche dopo, riletto dal server: la conferma della risposta si era persa
  const solved = answered || puzzle.solved;
  const [message, setStatus] = useState<{ kind: "ok" | "err"; text: string; wrong: boolean } | null>(null);
  const status = solved && message?.kind === "err" ? { kind: "ok" as const, text: tr("Corretto!"), wrong: false } : message;
  const [lastHint, setHintsUsed] = useState(puzzle.hintsUsed);
  const hintsUsed = Math.max(lastHint, puzzle.hintsUsed);
  const [received, setHints] = useState<HintResult[]>([]);
  const hints = kept ?? received;
  const lostHints = kept ? hintsUsed - kept.length : 0;
  const [hintBusy, setHintBusy] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);

  const emitClose = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    trackRef.current("puzzle_close", undefined, { puzzleId: pid });
  }, [pid]);

  useEffect(() => {
    mounted.current = true;
    if (!opened.current) {
      opened.current = true;
      openedAt.current = performance.now();
      trackRef.current("puzzle_open", undefined, { puzzleId: pid });
    }
    rootRef.current?.focus();
    return () => {
      mounted.current = false;
      // in StrictMode il ri-montaggio è immediato: chiudi solo se non torna montato
      setTimeout(() => { if (!mounted.current) emitClose(); }, 0);
    };
  }, [pid, emitClose]);

  // un aiuto appena arrivato deve vedersi anche se il corpo del pannello scorre
  useEffect(() => { if (hints.length) hintsRef.current?.scrollIntoView({ block: "nearest" }); }, [hints.length]);

  // durante l'invio i comandi si spengono e il browser toglie il focus: poi torna dov'era, o sul pulsante per chiudere
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const root = rootRef.current, last = lastFocus.current;
    if (busy || hintBusy || !root || !last || root.contains(document.activeElement)) return;
    // su touch niente focus nei campi: riaprirebbe la tastiera
    if (isTouch()) root.focus();
    else if (root.contains(last) && !last.matches(":disabled")) last.focus();
    else (root.querySelector<HTMLElement>(".gm-sheet-foot button:enabled") ?? root).focus();
  }, [busy, hintBusy]);

  const close = useCallback(() => { emitClose(); onClose(); }, [emitClose, onClose]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [close]);

  /** Prima azione dopo l'apertura: scelta, scrittura, incolla o aiuto. */
  const markAction = () => {
    if (acted.current || solved) return;
    acted.current = true;
    track("first_action", { msSinceOpen: Math.round(performance.now() - openedAt.current) }, { puzzleId: pid });
  };

  const onAnswer = (a: Answer | null, counted = true, work?: Work) => {
    markAction();
    keep({ ...work, answer: a, changes: draft.current.changes + (counted ? 1 : 0) });
    setComplete(a !== null);
    if (status?.kind === "err") setStatus(null);
  };
  const onPaste = (chars: number, field?: string) => {
    markAction();
    track("paste", { field: field ?? `${puzzle.type}-text`, chars }, { puzzleId: pid });
  };

  const doSubmit = async () => {
    const { answer: a, changes } = draft.current;
    if (!a || busy || solved) return;
    if ("optionId" in a && draft.current.wrong?.includes(a.optionId)) {
      setStatus({ kind: "err", text: tr(ALREADY_WRONG), wrong: false });
      return;
    }
    setBusy(true);
    setStatus(null);
    if (changes > 0) {
      track("answer_change", { changes }, { puzzleId: pid });
      keep({ ...draft.current, changes: 0 });
    }
    try {
      const r = await submit(a);
      track("answer_submit", {
        attempt: r.attempts,
        msSinceOpen: Math.round(performance.now() - openedAt.current),
        correct: r.correct,
      }, { puzzleId: pid });
      setAttempts(r.attempts);
      if (r.correct) {
        setSolved(true);
        setStatus({ kind: "ok", text: tr("Corretto!"), wrong: false });
      } else {
        if ("optionId" in a) keep({ ...draft.current, wrong: [...(draft.current.wrong ?? []), a.optionId] });
        setStatus({ kind: "err", text: tr("Non è corretto, riprova"), wrong: true });
      }
    } catch (e) {
      setStatus({ kind: "err", text: errorMessage(e), wrong: false });
    } finally {
      setBusy(false);
    }
  };

  const doHint = async () => {
    if (hintBusy) return;
    markAction();
    setHintBusy(true);
    setHintError(null);
    try {
      const r = await requestHint();
      setHints((h) => [...h, r]);
      setHintsUsed(r.hintNumber);
      track("hint_request", { hintNumber: r.hintNumber }, { puzzleId: pid });
    } catch (e) {
      setHintError(errorMessage(e));
    } finally {
      setHintBusy(false);
    }
  };

  // Invio invia la risposta, tranne quando il focus è su un pulsante, un menu o un riepilogo
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      void doSubmit();
      return;
    }
    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "BUTTON" || tag === "SELECT" || tag === "SUMMARY" || tag === "TEXTAREA") return;
    e.preventDefault();
    void doSubmit();
  };

  const disabled = busy || solved;
  const common = { disabled, onAnswer, onPaste, work: start };
  let body: React.ReactNode;
  switch (puzzle.type) {
    case "choice": body = puzzle.data.view === "panel" ? <PanelInput data={puzzle.data} {...common} /> : <ChoiceInput data={puzzle.data} documents={puzzle.data.view === "documents"} {...common} />; break;
    case "code-fix": body = <CodeFixInput data={puzzle.data} {...common} />; break;
    case "sequence": body = <SequenceInput data={puzzle.data} {...common} />; break;
    case "numeric": body = puzzle.data.view === "multimeter" ? <MultimeterInput data={puzzle.data} {...common} />
      : puzzle.data.view === "calculator" ? <CalculatorInput data={puzzle.data} {...common} /> : <NumericInput data={puzzle.data} {...common} />; break;
    case "match": body = puzzle.data.view === "wiring" ? <WiringInput data={puzzle.data} {...common} /> : <MatchInput data={puzzle.data} ledger={puzzle.data.view === "ledger"} {...common} />; break;
    case "network": body = puzzle.data.system === "lan" ? <LanInput data={puzzle.data} {...common} /> : <NetworkInput data={puzzle.data} {...common} />; break;
    default: body = <p>{tr("Enigma non disponibile")}</p>;
  }
  const available = puzzle.type !== "priority";
  const noHintsLeft = hintsUsed >= puzzle.hintsAvailable;

  return (
    <div className="gm-dock pz-overlay">
      <div ref={rootRef} tabIndex={-1} className={`gm-sheet pz-root${puzzle.prompt.length > 255 ? " pz-long" : ""}`} role="dialog" aria-modal="true" aria-label={puzzle.title}
        onKeyDown={onKeyDown} onFocus={(e) => { lastFocus.current = e.target; }}>
        <header className="pz-head">
          <h2>{puzzle.title}</h2>
          {puzzle.solved && <span className="pz-tag">{tr("Già risolto")}</span>}
          {clock && <span className="pz-clock gm-num" aria-label={tr("Tempo rimasto nella stanza")}>{clock}</span>}
        </header>
        <div className="gm-sheet-body pz-body">
          <p className="pz-prompt">{puzzle.prompt}</p>
          {body}
          <div className="pz-hints" ref={hintsRef}>
            <p>{tr("Aiuti usati: {0} di {1}. Ogni aiuto conta nella valutazione.", hintsUsed, puzzle.hintsAvailable)}</p>
            <div role="status">
              {hints.map((h) => <p className="pz-hint-item" key={h.hintNumber}><strong>{tr("Aiuto {0}:", h.hintNumber)}</strong> {h.hint}</p>)}
              {lostHints > 0 && <p>{lostHints === 1 ? tr("Il testo di un aiuto già usato non è più disponibile.") : tr("Il testo di {0} aiuti già usati non è più disponibile.", lostHints)}</p>}
            </div>
            {hintError && !solved && <p role="alert" className="gm-err">{hintError}</p>}
          </div>
        </div>

        <footer className="gm-sheet-foot">
          <div className="pz-status" role="status" aria-live="polite">
            {status && (
              <div key={`${status.kind}-${attempts}-${status.text}`} className={`pz-banner ${status.kind === "ok" ? "pz-ok" : "pz-err"}`}>
                <span className="pz-icon" aria-hidden="true">{status.kind === "ok" ? "✓" : "!"}</span>
                <span>{status.text}</span>
                {attempts > 0 && <small>{tr("Tentativi: {0}", attempts)}</small>}
              </div>
            )}
          </div>
          {solved
            ? <button type="button" className="gm-btn gm-primary" onClick={close}>{tr("Chiudi e continua")}</button>
            : (
              <>
                <button type="button" className="gm-btn gm-primary" onClick={doSubmit} disabled={!available || !complete || busy}>{puzzle.type === "network" ? pieceOf(puzzle.data.system).send : tr("Invia")}</button>
                <button type="button" className="gm-btn" onClick={doHint}
                  disabled={!available || hintBusy || busy || noHintsLeft}>{tr("Chiedi aiuto")}</button>
                <button type="button" className="gm-btn" onClick={close}>{tr("Chiudi")}</button>
              </>
            )}
        </footer>
      </div>
    </div>
  );
}
