import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, type Answer } from "../../types/api";
import type { PuzzlePanelProps } from "../contracts";
import { ChoiceInput, CodeFixInput, MatchInput, NumericInput, SequenceInput } from "./types-components";

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 || e.code === "rate_limited") return "Attendi un attimo";
    if (e.code === "network_error") return "Problema di rete, riprova.";
    if (e.code === "session_closed") return "La sessione è chiusa.";
    return e.message || "Si è verificato un errore.";
  }
  return "Si è verificato un errore, riprova.";
}

export function PuzzlePanel({ puzzle, submit, requestHint, onClose, track }: PuzzlePanelProps) {
  const pid = puzzle.id;
  const openedAt = useRef(0);
  const opened = useRef(false);
  const closed = useRef(false);
  const mounted = useRef(false);
  const trackRef = useRef(track);
  trackRef.current = track;

  const answerRef = useRef<Answer | null>(null);
  const changes = useRef(0);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(puzzle.attempts);
  const [solved, setSolved] = useState(puzzle.solved);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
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

  const onAnswer = (a: Answer | null, counted = true) => {
    answerRef.current = a;
    setComplete(a !== null);
    if (counted) changes.current += 1;
    if (status?.kind === "err") setStatus(null);
  };
  const onPaste = (chars: number) =>
    track("paste", { field: `${puzzle.type}-text`, chars }, { puzzleId: pid });

  const doSubmit = async () => {
    const a = answerRef.current;
    if (!a || busy) return;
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
        setStatus({ kind: "ok", text: "Corretto! Enigma risolto." });
      } else {
        setStatus({ kind: "err", text: "Non è corretto, riprova" });
      }
    } catch (e) {
      setStatus({ kind: "err", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const doHint = async () => {
    if (hintBusy) return;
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

  const disabled = busy || solved;
  const common = { disabled, onAnswer, onPaste };
  let body: React.ReactNode;
  switch (puzzle.type) {
    case "choice": body = <ChoiceInput data={puzzle.data} {...common} />; break;
    case "code-fix": body = <CodeFixInput data={puzzle.data} {...common} />; break;
    case "sequence": body = <SequenceInput data={puzzle.data} {...common} />; break;
    case "numeric": body = <NumericInput data={puzzle.data} {...common} />; break;
    case "match": body = <MatchInput data={puzzle.data} {...common} />; break;
    default: body = <p>Enigma non disponibile</p>;
  }
  const available = puzzle.type !== "priority";
  const noHintsLeft = hintsUsed >= puzzle.hintsAvailable;

  return (
    <div style={{
      position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
      background: "rgba(0,0,0,.5)", zIndex: 50, padding: 12,
    }}>
      <div role="dialog" aria-modal="true" aria-label={puzzle.title} style={{
        background: "var(--panel)", color: "var(--text)", borderRadius: "var(--radius)", padding: 24,
        width: "100%", maxWidth: 720, maxHeight: "90vh", overflowY: "auto", display: "grid", gap: 14,
      }}>
        <header>
          <div style={{ color: "var(--muted)", fontSize: 13 }}>Livello {puzzle.level}/5</div>
          <h2 style={{ margin: "2px 0 0" }}>{puzzle.title}</h2>
        </header>
        {puzzle.solved && <div style={{ color: "var(--ok)" }}>Già risolto</div>}
        <p style={{ margin: 0 }}>{puzzle.prompt}</p>
        {body}

        <section aria-label="Aiuti" style={{ background: "var(--panel-2)", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
          <div>Aiuti: usati {hintsUsed} di {puzzle.hintsAvailable}</div>
          <div style={{ color: "var(--muted)", fontSize: 13 }}>Usare un aiuto riduce il punteggio dell'enigma.</div>
          {hints.map((h, i) => <div key={i}><strong>Aiuto {i + 1}:</strong> {h}</div>)}
          {hintError && <div role="alert" style={{ color: "var(--err)" }}>{hintError}</div>}
        </section>

        <div role="status" aria-live="polite" style={{ minHeight: 22, color: status?.kind === "ok" ? "var(--ok)" : "var(--err)" }}>
          {status?.text}
          {attempts > 0 && <span style={{ color: "var(--muted)" }}>{status ? " " : ""}(Tentativi: {attempts})</span>}
        </div>

        <footer style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button type="button" className="secondary" onClick={doHint}
            disabled={!available || hintBusy || busy || solved || noHintsLeft}>Chiedi aiuto</button>
          <button type="button" onClick={doSubmit} disabled={!available || !complete || busy || solved}>Invia</button>
          <button type="button" className="secondary" onClick={close}>Chiudi</button>
        </footer>
      </div>
    </div>
  );
}
