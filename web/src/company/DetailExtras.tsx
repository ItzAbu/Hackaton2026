import { useMemo, useState } from "react";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { clearNotes, loadNotes, saveNotes } from "./localstore";
import { Icon, type IconName } from "./icons";
import { DEV_ROOMS, ROOM_STATUS_LABEL, languageName, roomTitle } from "./rooms";
import { mmss } from "./format";
import type { CandidateDetail, RoomStatus } from "./types";

const ROOM_ICON: Record<RoomStatus, IconName> = {
  locked: "lock",
  available: "cube",
  playing: "arrow",
  solved: "shield",
  timeout: "clock",
};

// Percorso nelle stanze (versione 2): nascosto se la partita è vecchia (nessun campo nuovo).
export function RoomsPath({ data }: { data: CandidateDetail }) {
  const { rooms, language, pauses, levelReached } = data;
  if (!rooms && !language && !pauses && levelReached == null) return null;
  // Le 5 tappe: se il server manda meno stanze, le mancanti risultano "bloccata".
  const steps = rooms
    ? DEV_ROOMS.map((r) => rooms.find((x) => x.level === r.level) ?? null).map((x, i) => ({
        level: DEV_ROOMS[i].level,
        title: x?.title ?? DEV_ROOMS[i].title,
        room: x,
      }))
    : [];
  const lang = languageName(language);
  return (
    <section className="co-card" aria-labelledby="co-h-path">
      <h3 className="co-h2" id="co-h-path">Percorso nelle stanze</h3>
      {levelReached != null && (
        <p className="co-lead co-level-reached">
          Livello raggiunto: <strong>{levelReached > 0 ? `${levelReached}/${DEV_ROOMS.length} · ${roomTitle(levelReached)}` : "nessuna stanza risolta"}</strong>
        </p>
      )}
      {steps.length > 0 && (
        <ol className="co-rooms">
          {steps.map(({ level, title, room }) => {
            const st: RoomStatus = room?.status ?? "locked";
            return (
              <li key={level} className={`co-room co-room-${st}`}>
                <span className="co-caption">Livello {level}</span>
                <strong>{title}</strong>
                <span className="co-room-status"><Icon name={ROOM_ICON[st]} size={16} /> {ROOM_STATUS_LABEL[st]}</span>
                {room ? (
                  <>
                    <span>{room.score}/{room.maxScore} punti</span>
                    <span className="co-caption">{room.solvedCount}/{room.totalPuzzles} enigmi · {room.durationSec == null ? "-" : mmss(room.durationSec)}</span>
                  </>
                ) : (
                  <span className="co-caption">non raggiunta</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <ul className="co-meta co-top">
        {lang && <li>Linguaggio scelto: {lang}</li>}
        {pauses && (
          <li>
            Pause: {pauses.count} {pauses.count === 1 ? "volta" : "volte"}, {Math.round(pauses.totalSec / 60 * 10) / 10} min in totale
          </li>
        )}
      </ul>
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
