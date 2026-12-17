import { useMemo, useState } from "react";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { clearNotes, loadNotes, saveNotes } from "./localstore";
import type { CandidateDetail } from "./types";

export function InsightsCard({ data }: { data: CandidateDetail }) {
  const { strengths, toExplore } = useMemo(() => buildInsights(data), [data]);
  return (
    <section className="co-card" aria-labelledby="co-h-insights">
      <h3 className="co-h2" id="co-h-insights">Sintesi della prova</h3>
      <div className="co-grid-cards">
        <div>
          <h4 className="co-caption">Punti forti</h4>
          {strengths.length === 0 ? (
            <p className="co-muted">Nessun elemento sopra la soglia del 70% in questa prova.</p>
          ) : (
            <ul className="co-bullets">{strengths.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </div>
        <div>
          <h4 className="co-caption">Da approfondire</h4>
          {toExplore.length === 0 ? (
            <p className="co-muted">Nessun elemento da approfondire emerso dai risultati.</p>
          ) : (
            <ul className="co-bullets">{toExplore.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </div>
      </div>
      <p className="co-caption co-top">Riassunto automatico dei risultati: da verificare nel colloquio.</p>
    </section>
  );
}

export function InterviewPanel({ data }: { data: CandidateDetail }) {
  const id = data.candidate.id;
  const questions = useMemo(() => buildInterviewQuestions(data), [data]);
  const [notes, setNotes] = useState(() => loadNotes(id));

  function change(v: string) {
    setNotes(v);
    saveNotes(id, v);
  }
  function wipe() {
    if (notes && !window.confirm("Cancellare le note del colloquio salvate su questo browser?")) return;
    clearNotes(id);
    setNotes("");
  }

  if (!data.score) {
    return <div className="co-card"><p className="co-muted co-pad">La guida sarà disponibile quando la partita sarà conclusa.</p></div>;
  }
  return (
    <div className="co-stack">
      <section className="co-card" aria-labelledby="co-h-q">
        <h3 className="co-h2" id="co-h-q">Domande suggerite</h3>
        <p className="co-muted">Spunti per una conversazione, generati dai risultati della prova. Adattali liberamente.</p>
        <ol className="co-questions">
          {questions.map((q) => (
            <li key={q.text}>
              <p>{q.text}</p>
              <p className="co-caption">Collegata a: {q.link}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="co-card" aria-labelledby="co-h-notes">
        <h3 className="co-h2" id="co-h-notes">Note del colloquio</h3>
        <label className="co-field">
          <span>Le tue note</span>
          <textarea rows={8} value={notes} onChange={(e) => change(e.target.value)} aria-describedby="co-notes-warn" />
        </label>
        <p className="co-notice co-top" id="co-notes-warn" role="note">
          Le note restano su questo browser e non vengono inviate al server.
        </p>
        <div className="co-actions co-noprint">
          <button type="button" className="co-btn co-btn-secondary" onClick={wipe} disabled={!notes}>Cancella note</button>
        </div>
      </section>
    </div>
  );
}
