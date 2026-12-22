import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, type Answer } from "../../types/api";
import type { PuzzlePanelProps } from "../contracts";
import { ChoiceInput, CodeFixInput, MatchInput, NumericInput, SequenceInput } from "./types-components";
import { CalculatorInput, MultimeterInput, PanelInput, WiringInput } from "./practical";
import { FRAMES } from "./frames";
import "./puzzles.css";

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 || e.code === "rate_limited") return "Attendi un attimo";
    if (e.code === "network_error") return "Problema di rete, riprova.";
    if (e.code === "session_closed") return "La sessione è chiusa.";
    return e.message || "Si è verificato un errore.";
  }
  return "Si è verificato un errore, riprova.";
}

export function PuzzlePanel({ puzzle, submit, requestHint, onClose, track, theme, role }: PuzzlePanelProps) {
  const pid = puzzle.id;
  const openedAt = useRef(0);
  const opened = useRef(false);
  const closed = useRef(false);
  const acted = useRef(false);
  const mounted = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef(track);
  // aggiorna il riferimento dopo il render (non durante), prima degli altri effetti
  useEffect(() => { trackRef.current = track; }, [track]);

  const answerRef = useRef<Answer | null>(null);
  const changes = useRef(0);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(puzzle.attempts);
  const [solved, setSolved] = useState(puzzle.solved);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string; wrong: boolean } | null>(null);
  const [hintsUsed, setHintsUsed] = useState(puzzle.hintsUsed);
  const [hints, setHints] = useState<string[]>([]);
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

  const onAnswer = (a: Answer | null, counted = true) => {
    markAction();
    answerRef.current = a;
    setComplete(a !== null);
    if (counted) changes.current += 1;
    if (status?.kind === "err") setStatus(null);
  };
  const onPaste = (chars: number, field?: string) => {
    markAction();
    track("paste", { field: field ?? `${puzzle.type}-text`, chars }, { puzzleId: pid });
  };

  const doSubmit = async () => {
    const a = answerRef.current;
    if (!a || busy || solved) return;
    setBusy(true);
    setStatus(null);
    if (changes.current > 0) {
      track("answer_change", { changes: changes.current }, { puzzleId: pid });
      changes.current = 0;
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
        setStatus({ kind: "ok", text: "Corretto!", wrong: false });
      } else {
        setStatus({ kind: "err", text: "Non è corretto, riprova", wrong: true });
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
      setHints((h) => [...h, r.hint]);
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
  const common = { disabled, onAnswer, onPaste };
  let body: React.ReactNode;
  switch (puzzle.type) {
    case "choice": body = puzzle.data.view === "panel" ? <PanelInput data={puzzle.data} {...common} /> : <ChoiceInput data={puzzle.data} documents={puzzle.data.view === "documents"} {...common} />; break;
    case "code-fix": body = <CodeFixInput data={puzzle.data} {...common} />; break;
    case "sequence": body = <SequenceInput data={puzzle.data} tags={puzzle.data.view === "procedure"} {...common} />; break;
    case "numeric": body = puzzle.data.view === "multimeter" ? <MultimeterInput data={puzzle.data} {...common} />
      : puzzle.data.view === "calculator" ? <CalculatorInput data={puzzle.data} {...common} /> : <NumericInput data={puzzle.data} {...common} />; break;
    case "match": body = puzzle.data.view === "wiring" ? <WiringInput data={puzzle.data} {...common} /> : <MatchInput data={puzzle.data} ledger={puzzle.data.view === "ledger"} {...common} />; break;
    default: body = <p>Enigma non disponibile</p>;
  }
  const available = puzzle.type !== "priority";
  const noHintsLeft = hintsUsed >= puzzle.hintsAvailable;

  const themeName = theme ?? "default";
  const Frame = FRAMES[themeName];

  return (
    <div className="pz-overlay">
      <div ref={rootRef} tabIndex={-1} className={`pz-root pz-theme-${themeName}${role ? ` pz-role-${role}` : ""}`} role="dialog" aria-modal="true" aria-label={puzzle.title}
        onKeyDown={onKeyDown}>
        <Frame level={puzzle.level} title={puzzle.title} solvedTag={puzzle.solved} onClose={close}
          footer={<>
            {!solved && (
              <button type="button" className="pz-btn pz-secondary" onClick={doHint}
                disabled={!available || hintBusy || busy || noHintsLeft}>Chiedi aiuto</button>
            )}
            {!solved && (
              <button type="button" className="pz-btn" onClick={doSubmit} disabled={!available || !complete || busy}>Invia</button>
            )}
            {solved
              ? <button type="button" className="pz-btn pz-go" onClick={close}>Chiudi e continua</button>
              : <button type="button" className="pz-btn pz-secondary" onClick={close}>Chiudi</button>}
          </>}>
          <p className="pz-prompt">{puzzle.prompt}</p>
          {body}

          <details className="pz-hints" open={hintsUsed > 0 || undefined}>
            <summary>Aiuti (usati {hintsUsed} di {puzzle.hintsAvailable}) — ogni aiuto conta nella valutazione</summary>
            <div className="pz-hints-body">
              {hints.length === 0 && <div>Nessun aiuto richiesto. Usa "Chiedi aiuto" se sei bloccato.</div>}
              {hints.map((h, i) => <div className="pz-hint-item" key={i}><strong>Aiuto {i + 1}:</strong> {h}</div>)}
              {hintError && <div role="alert" className="pz-hint-err">{hintError}</div>}
            </div>
          </details>

          <div role="status" aria-live="polite">
            {status && (
              <div key={`${status.kind}-${attempts}-${status.text}`} className={`pz-banner ${status.kind === "ok" ? "pz-ok" : "pz-err"}`}>
                <span className="pz-icon" aria-hidden="true">{status.kind === "ok" ? "✓" : "✗"}</span>
                <span>
                  {status.text}
                  {attempts > 0 && <small>Tentativi: {attempts}</small>}
                </span>
              </div>
            )}
          </div>
        </Frame>
      </div>
    </div>
  );
}
