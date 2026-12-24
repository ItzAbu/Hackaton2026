import { useMemo, useState, type CSSProperties } from "react";
import { buildFacts, roomStatusText, solvedRooms } from "./detail-facts";
import { puzzlesCount } from "./customGames";
import { buildInsights } from "./insights";
import { buildInterviewQuestions } from "./interview";
import { clearNotes, loadNotes, saveNotes } from "./localstore";
import { buildLine } from "./line";
import { neverOpened } from "./rooms";
import { mmss, mmssMs, shortDate } from "./format";
import { MIN_PUZZLES, skillAreas } from "./scoreReasons";
import type { CandidateDetail } from "./types";
import type { Lang } from "../lang";
import { Progress } from "./ui";

const cssVars = (v: Record<string, string | number>) => v as CSSProperties;

const STATUS_EN: Record<string, string> = { solved: "solved", timeout: "time ran out" }; // gli stati dell'esempio

// Percorso nelle stanze: la linea della partita. Nascosto se la risposta non ha stanze. L'inglese serve solo all'esempio della home.
export function RoomsPath({ data, lang = "it" }: { data: CandidateDetail; lang?: Lang }) {
  const t = (it: string, en: string) => (lang === "en" ? en : it);
  const { session } = data;
  const line = useMemo(() => buildLine(data), [data]);
  const n = line.rooms.length;
  if (n === 0) return null;
  const dots = line.rooms.flatMap((r) => r.dots);
  return (
    <section className="co-card co-match" aria-labelledby="co-h-path">
      <header>
        <h2 className="co-h2" id="co-h-path">{t("Percorso nelle stanze", "Path through the rooms")}</h2>
        {session?.durationSec != null && (
          <p className="co-muted">{lang === "en" ? "" : `${shortDate(session.startedAt)}, `}{mmss(session.durationSec)} {t("su", "of")} {mmss(session.timeLimitSec)}</p>
        )}
      </header>
      <p className="co-muted">{t("Stanze risolte", "Rooms solved")}: {solvedRooms(data)} {t("su", "of")} {n}</p>
      <ol className="co-line" style={cssVars({ "--levels": line.lanes, "--rooms": n })}>
        {line.rooms.map(({ room, share, run, dots: marks }) => {
          const off = neverOpened(room.status);
          return (
            <li key={room.id} className={`co-seg co-seg-${off ? "off" : room.status}`} style={cssVars({ "--share": share })}>
              <i className="co-run" style={cssVars({ "--run": `${run * 100}%` })} aria-hidden="true" />
              {marks.map((m) => (
                <i
                  key={m.puzzleId}
                  className={`co-dot${m.solved ? "" : " co-dot-open"}`}
                  style={cssVars({ "--p": `${m.pos * 100}%`, "--lv": m.lane })}
                  title={`${m.title}: ${m.solved ? t("risolto", "solved") : t("aperto e non risolto", "opened, not solved")}, ${mmssMs(m.t)}`}
                  aria-hidden="true"
                />
              ))}
              <strong>{room.title}</strong>
              {!off && (
                <>
                  <span>{room.score}/{room.maxScore} {t("punti", "points")}</span>
                  <span>{room.solvedCount}/{room.totalPuzzles} {t("enigmi", "puzzles")}</span>
                  <span>{room.durationSec == null ? "durata non disponibile" : mmss(room.durationSec)}</span>
                </>
              )}
              <span>{t(roomStatusText(room.status, !!session?.finishedAt), STATUS_EN[room.status])}</span>
              {marks.length > 0 && (
                <span className="co-sr">
                  {marks.map((m) => `${m.title}: ${m.solved ? t("risolto", "solved") : t("aperto e non risolto", "opened, not solved")} ${t("al minuto", "at")} ${mmssMs(m.t)}`).join("; ")}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="co-key">
        {dots.some((m) => m.solved) && <span><i className="co-dot" aria-hidden="true" />{t("enigma risolto, nel momento in cui è successo", "puzzle solved, at the moment it happened")}</span>}
        {dots.some((m) => !m.solved) && <span><i className="co-dot co-dot-open" aria-hidden="true" />{t("enigma non risolto, nel momento in cui è stato aperto", "puzzle not solved, at the moment it was opened")}</span>}
        {line.limits && <span>{t("Ogni tratto è lungo quanto il tempo massimo della stanza.", "Each stretch is as long as the room's time limit.")}</span>}
      </p>
    </section>
  );
}

/** Punti per competenza, con il numero di enigmi. `english`: nomi tradotti, solo per l'esempio della home. */
export function SkillBars({ data, english }: { data: CandidateDetail; english?: Record<string, string> }) {
  return (
    <div className="co-skillbars">
      {skillAreas(data).map(({ skill, score, max, puzzles }) => (
        <div key={skill} className="co-skillrow">
          <span>
            {english?.[skill] ?? skill}
            <span className="co-caption co-block">{english ? `${puzzles.length} puzzles` : puzzlesCount(puzzles.length)}</span>
          </span>
          <Progress value={score} max={max} label={`${english ? "Skill" : "Competenza"} ${english?.[skill] ?? skill}`} />
          <span>{score}/{max}</span>
        </div>
      ))}
    </div>
  );
}

export interface Indicator { label: string; value: string; tip?: string }

// Come si è svolta la prova: fatti registrati, da chiarire con il candidato.
export function FactsCard({ data, indicators }: { data: CandidateDetail; indicators: Indicator[] }) {
  return (
    <section aria-labelledby="co-h-facts">
      <h2 className="co-h2" id="co-h-facts">Come si è svolta la prova</h2>
      <dl className="co-facts">
        {indicators.map((k) => (
          <div key={k.label} title={k.tip}><dt>{k.label}</dt><dd>{k.value}</dd></div>
        ))}
        {buildFacts(data).map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
            {f.details.length > 0 && (
              <dd className="co-facts-more"><ul>{f.details.map((t, i) => <li key={i}>{t}</li>)}</ul></dd>
            )}
          </div>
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
    <section className="co-insights" aria-labelledby="co-h-insights">
      <h2 className="co-h2" id="co-h-insights">Sintesi della prova</h2>
      <div className="co-grid-cards">
        <div>
          <h3 className="co-caption">Punti forti</h3>
          {strengths.length === 0 ? (
            <p className="co-muted">Nessuna competenza sopra il 70% dei punti in questa prova.</p>
          ) : (
            <ul className="co-bullets">{strengths.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </div>
        <div>
          <h3 className="co-caption">Da approfondire</h3>
          {toExplore.length === 0 ? (
            <p className="co-muted">Nessun elemento da approfondire emerso dai risultati.</p>
          ) : (
            <ul className="co-bullets">{toExplore.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </div>
      </div>
      <p className="co-caption co-top">Riassunto automatico, da verificare nel colloquio. Le competenze con meno di {MIN_PUZZLES} enigmi non compaiono: la base è troppo piccola.</p>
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
    return <p className="co-muted">La guida sarà disponibile quando la partita sarà conclusa.</p>;
  }
  return (
    <>
      <section aria-labelledby="co-h-q">
        <h2 className="co-h2" id="co-h-q">Domande suggerite</h2>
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
        <h2 className="co-h2" id="co-h-notes">Note del colloquio</h2>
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
    </>
  );
}
