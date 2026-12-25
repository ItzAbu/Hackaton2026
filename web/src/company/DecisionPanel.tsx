// Scheda "Decisione" del dettaglio, richieste del candidato e registro degli accessi.
import { useState, type FormEvent } from "react";
import { useFetch } from "./admin/useFetch";
import { api } from "./api";
import { actionText, isOver, openRequests, OUTCOMES, OUTCOME_LABEL, REASON_MAX, REASON_MIN } from "./followUp";
import { dateTime, shortDate } from "./format";
import { useAccess } from "./team";
import type { CandidateRequest } from "../types/api";
import type { CandidateDetail, Decision, DecisionOutcome } from "./types";
import { ErrorBox, focusOnMount, Loader } from "./ui";

type Candidate = CandidateDetail["candidate"];
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Errore imprevisto.");

function DecisionForm({ id, saved, onSaved, onCancel }: { id: string; saved: Decision | null; onSaved: (d: Decision) => void; onCancel?: () => void }) {
  // senza una decisione già presa nessun esito è selezionato: lo sceglie una persona
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(saved?.outcome ?? null);
  const [reason, setReason] = useState(saved?.reason ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!outcome) return setError("Scegli un esito.");
    if (reason.trim().length < REASON_MIN) return setError("Scrivi il motivo della decisione.");
    setSaving(true);
    setError(null);
    try {
      onSaved((await api.saveDecision(id, { outcome, reason: reason.trim() })).decision);
    } catch (err) {
      setError(messageOf(err));
      setSaving(false);
    }
  }

  return (
    <form className="co-form co-noprint" onSubmit={(e) => void save(e)}>
      <fieldset className="co-choices">
        <legend tabIndex={-1} ref={saved ? focusOnMount : undefined}>Esito</legend>
        {OUTCOMES.map((o) => (
          <label key={o} className="co-choice">
            <input type="radio" name="co-outcome" required checked={outcome === o} onChange={() => setOutcome(o)} />
            {OUTCOME_LABEL[o]}
          </label>
        ))}
      </fieldset>
      <label className="co-field">
        <span>Motivo (obbligatorio, al massimo {REASON_MAX} caratteri)</span>
        <textarea rows={4} required maxLength={REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby="co-reason-help" />
      </label>
      <p className="co-caption" id="co-reason-help">Scrivi solo fatti che riguardano il lavoro. Non scrivere nulla sulla salute, nemmeno se è il motivo del tempo in più.</p>
      <div className="co-actions">
        <button type="submit" className="co-btn co-btn-primary" disabled={saving}>{saving ? "Salvo..." : "Salva la decisione"}</button>
        {onCancel && <button type="button" className="co-btn co-btn-secondary" disabled={saving} onClick={onCancel}>Annulla</button>}
      </div>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
    </form>
  );
}

export function DecisionPanel({ candidate, onChange }: { candidate: Candidate; onChange: (d: Decision | null) => void }) {
  const { id, decision } = candidate;
  const { edit } = useAccess();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** ultimo cambiamento fatto qui: il fuoco va sul risultato, non in cima alla pagina */
  const [status, setStatus] = useState("");

  async function remove() {
    if (!window.confirm("Togliere la decisione? Esito e motivo si cancellano.")) return;
    setRemoving(true);
    setError(null);
    try {
      await api.deleteDecision(id);
      setStatus("Decisione tolta.");
      onChange(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="co-card" aria-labelledby="co-h-decision">
      <h2 className="co-h2" id="co-h-decision">Decisione dell'azienda</h2>
      <p className="co-notice" role="note">Il punteggio è solo un supporto: decide una persona. Il sistema non propone nessun esito e il candidato non vede questa scheda.</p>
      <div className="co-top">
        {status && <p role="status" key={status + (decision?.decidedAt ?? "")} tabIndex={-1} ref={focusOnMount} className="co-noprint co-saved">{status}</p>}
        {decision && !editing ? (
          <>
            <dl className="co-dl">
              <dt>Esito</dt><dd><strong>{OUTCOME_LABEL[decision.outcome]}</strong></dd>
              <dt>Motivo</dt><dd className="co-reason">{decision.reason}</dd>
              <dt>Deciso da</dt><dd>{decision.decidedBy}, {dateTime(decision.decidedAt)}</dd>
            </dl>
            {edit && <div className="co-actions co-noprint">
              <button type="button" className="co-btn co-btn-secondary" disabled={removing} onClick={() => { setStatus(""); setError(null); setEditing(true); }}>Modifica</button>
              <button type="button" className="co-btn co-btn-secondary" disabled={removing} onClick={() => void remove()}>{removing ? "Tolgo..." : "Togli la decisione"}</button>
            </div>}
          </>
        ) : !edit ? (
          <p className="co-muted">Nessuna decisione registrata. La registra chi, nel team, può farlo.</p>
        ) : isOver(candidate) ? (
          <>
            <p className="co-print-only">{decision ? `${OUTCOME_LABEL[decision.outcome]}: ${decision.reason}` : "Nessuna decisione registrata."}</p>
            <DecisionForm
              key={decision?.decidedAt ?? "new"}
              id={id}
              saved={decision ?? null}
              onSaved={(d) => { setStatus("Decisione salvata."); setEditing(false); onChange(d); }}
              onCancel={decision ? () => setEditing(false) : undefined}
            />
          </>
        ) : (
          <p className="co-muted">Si registra quando la prova è conclusa.</p>
        )}
        {error && <p className="co-alert co-alert-err co-top" role="alert">{error}</p>}
      </div>
    </section>
  );
}

/** Richieste del candidato, in evidenza sopra le schede. `onDelete`: lo stesso "Cancella tutti i dati" in alto, con la sua conferma. */
export function RequestsCard({ candidate, deleting, onDelete, onClosed }: {
  candidate: Candidate; deleting: boolean; onDelete: () => void; onClosed: (r: CandidateRequest) => void;
}) {
  const { edit, own } = useAccess();
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requests = candidate.requests ?? [];
  if (requests.length === 0) return null;
  const open = openRequests(candidate);

  async function close() {
    if (!window.confirm(`Segnare come fatta la revisione chiesta da ${candidate.name}? Il candidato lo vedrà e la richiesta non si potrà riaprire.`)) return;
    setClosing(true);
    setError(null);
    try {
      const { request } = await api.closeReview(candidate.id);
      setClosed(true);
      onClosed(request);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setClosing(false);
    }
  }

  return (
    <section className="co-card" aria-labelledby="co-h-requests">
      <h2 className="co-h2" id="co-h-requests">Richieste del candidato</h2>
      <ul className="co-list">
        {open.map((r) => (
          <li key={r.kind} className="co-list-row">
            <span className="co-request">
              <strong>{r.kind === "review" ? "Chiede una revisione" : "Chiede la cancellazione dei dati"}</strong>, dal {shortDate(r.createdAt)}
              <span className="co-caption co-block co-noprint">
                {r.kind === "review"
                  ? "Una persona rilegge la prova e risponde al candidato, poi segna la richiesta come fatta."
                  : own ? "La fa una persona con «Cancella tutti i dati», lo stesso pulsante che c'è in alto. Non si torna indietro." : "La fa il titolare dell'azienda: avvisalo."}
              </span>
            </span>
            {r.kind === "review" ? edit && (
              <button type="button" className="co-btn co-btn-secondary" disabled={closing} onClick={() => void close()}>{closing ? "Salvo..." : "Segna come fatta"}</button>
            ) : own && (
              <button type="button" className="co-btn co-btn-danger" disabled={deleting} onClick={onDelete}>Cancella tutti i dati<span className="co-sr"> di {candidate.name}</span></button>
            )}
          </li>
        ))}
        {requests.filter((r) => r.status === "done").map((r) => (
          <li key={r.kind + r.createdAt} className="co-list-row">
            <span className="co-muted">{r.kind === "review" ? "Revisione" : "Cancellazione"} chiesta il {shortDate(r.createdAt)}, fatta il {shortDate(r.closedAt)}</span>
          </li>
        ))}
      </ul>
      {closed && <p role="status" className="co-noprint" tabIndex={-1} ref={focusOnMount}>Revisione segnata come fatta.</p>}
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
    </section>
  );
}

function AccessEntries({ id }: { id: string }) {
  const { data, error, reload } = useFetch(id, () => api.accessLog(id));
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loader label="Caricamento del registro" />;
  if (data.entries.length === 0) return <p className="co-muted">Nessun accesso registrato.</p>;
  return (
    <>
      <ul className="co-list">
        {data.entries.map((e, i) => (
          <li key={i} className="co-list-row">
            <span className="co-request"><strong>{e.actor}</strong> {actionText(e.action)}</span>
            <time dateTime={e.at} className="co-muted">{dateTime(e.at)}</time>
          </li>
        ))}
      </ul>
      <p className="co-caption">Le aperture di una stessa persona si segnano al massimo una volta all'ora. Si vedono le ultime 200 righe, tenute per 180 giorni.</p>
    </>
  );
}

/** Si carica solo quando si apre, e di nuovo a ogni apertura. */
export function AccessLog({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="co-bulk co-noprint" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Chi ha visto questi dati</summary>
      {open && <AccessEntries id={id} />}
    </details>
  );
}
