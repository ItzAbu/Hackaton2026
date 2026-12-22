import { Fragment, useMemo, useState } from "react";
import { buildFacts } from "./detail-facts";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { clearNotes, loadNotes, saveNotes } from "./localstore";
import { Icon, type IconName } from "./icons";
import { ROOM_STATUS_LABEL, detailRoomTitle } from "./rooms";
import { mmss } from "./format";
import type { CandidateDetail, RoomStatus } from "./types";

const ROOM_ICON: Record<RoomStatus, IconName> = {
  locked: "lock",
  available: "cube",
  playing: "arrow",
  solved: "shield",
  timeout: "clock",
};

// Percorso nelle stanze (versione 2): nascosto se la partita è vecchia (nessuna stanza nella risposta).
export function RoomsPath({ data }: { data: CandidateDetail }) {
  const { rooms, levelReached } = data;
  if (!rooms?.length) return null;
  return (
    <section className="co-card" aria-labelledby="co-h-path">
      <h3 className="co-h2" id="co-h-path">Percorso nelle stanze</h3>
      {levelReached != null && (
        <p className="co-lead co-level-reached">
          Livello raggiunto: <strong>{levelReached > 0 ? `${levelReached}/${rooms.length} · ${detailRoomTitle(data, levelReached)}` : "nessuna stanza risolta"}</strong>
        </p>
      )}
      <ol className="co-rooms">
        {rooms.map((room) => (
          <li key={room.id} className={`co-room co-room-${room.status}`}>
            <span className="co-caption">Livello {room.level}</span>
            <strong>{room.title}</strong>
            <span className="co-room-status"><Icon name={ROOM_ICON[room.status]} size={16} /> {ROOM_STATUS_LABEL[room.status]}</span>
            {room.status === "locked" ? (
              <span className="co-caption">non raggiunta</span>
            ) : (
              <>
                <span>{room.score}/{room.maxScore} punti</span>
                <span className="co-caption">{room.solvedCount}/{room.totalPuzzles} enigmi · {room.durationSec == null ? "durata non disponibile" : mmss(room.durationSec)}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

// Come si è svolta la prova: fatti registrati, da chiarire con il candidato.
export function FactsCard({ data }: { data: CandidateDetail }) {
  return (
    <section className="co-card" aria-labelledby="co-h-facts">
      <h3 className="co-h2" id="co-h-facts">Come si è svolta la prova</h3>
      <dl className="co-dl">
        {buildFacts(data).map((f) => (
          <Fragment key={f.label}>
            <dt>{f.label}</dt>
            <dd>
              {f.value}
              {f.details.length > 0 && (
                <ul className="co-bullets">{f.details.map((t, i) => <li key={i}>{t}</li>)}</ul>
              )}
            </dd>
          </Fragment>
        ))}
      </dl>
      <p className="co-caption co-top">
        Uscite dalla finestra e testi incollati possono avere molte cause, anche tecniche: sono domande da fare al candidato, non prove di scorrettezza.
      </p>
    </section>
  );
}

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
