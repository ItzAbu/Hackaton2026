import { useEffect, useState } from "react";
import { api } from "./api";
import { AttemptsChart, SkillBars, TimeChart } from "./charts";
import { STATUS_LABEL, dateTime, describeEvent, mmss, mmssMs, num, pct } from "./format";
import { Link, navigate } from "./router";
import type { CandidateDetail } from "./types";

export function DetailPage({ id }: { id: string }) {
  const [data, setData] = useState<CandidateDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getCandidate(id)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Errore imprevisto."));
    return () => {
      alive = false;
    };
  }, [id]);

  async function remove() {
    if (!window.confirm("Cancellare definitivamente tutti i dati del candidato? L'operazione non si può annullare.")) return;
    try {
      await api.deleteCandidate(id);
      navigate("/company");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    }
  }

  if (error && !data) {
    return (
      <main className="co-page">
        <p className="co-error" role="alert">{error}</p>
        <Link to="/company">Torna all'elenco</Link>
      </main>
    );
  }
  if (!data) return <main className="co-page"><p className="co-muted">Caricamento...</p></main>;

  const { candidate, session, score, puzzles, metrics, timeline } = data;
  const anomalies = metrics?.anomalies;

  return (
    <main className="co-page">
      <nav><Link to="/company">&larr; Torna all'elenco</Link></nav>
      <header className="co-header">
        <h1>{candidate.name}</h1>
        <span className="co-badge">{STATUS_LABEL[candidate.status] ?? candidate.status}</span>
      </header>

      <p className="co-notice" role="note">
        Il punteggio è un supporto alla decisione: decide una persona. Le anomalie (uscite dalla finestra, incolla) vanno chiarite con il candidato e non escludono nessuno.
      </p>
      {error && <p className="co-error" role="alert">{error}</p>}

      <section className="panel">
        <h2>Dati</h2>
        <dl className="co-dl">
          <dt>Email</dt><dd>{candidate.email}</dd>
          <dt>Invitato il</dt><dd>{dateTime(candidate.createdAt)}</dd>
          {session && (
            <>
              <dt>Inizio</dt><dd>{dateTime(session.startedAt)}</dd>
              <dt>Fine</dt><dd>{dateTime(session.finishedAt)}</dd>
              <dt>Durata</dt><dd>{mmss(session.durationSec)} (limite {mmss(session.timeLimitSec)})</dd>
              <dt>Motivo di chiusura</dt><dd>{session.endReason ?? "in corso"}</dd>
              <dt>Versione consenso</dt><dd>{session.consentVersion}</dd>
              <dt>Dispositivo</dt>
              <dd>
                {session.device
                  ? `${session.device.class}, schermo ${session.device.screenBand}, ${session.device.avgFps} fps medi`
                  : "non rilevato"}
              </dd>
            </>
          )}
        </dl>
        {!session && <p className="co-muted">La partita non è ancora iniziata.</p>}
      </section>

      {session && !score && <p className="co-muted">Partita in corso: il punteggio sarà disponibile alla chiusura.</p>}

      {score && (
        <section className="panel">
          <h2>Punteggio</h2>
          <p className="co-total">{score.total} <span>/ {score.max}</span></p>
          <SkillBars skills={score.bySkill} />
        </section>
      )}

      {puzzles && puzzles.length > 0 && (
        <section className="panel">
          <h2>Enigmi</h2>
          <div className="co-scroll">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Livello</th><th>Titolo</th><th>Competenza</th><th>Risolto</th><th>Tempo</th>
                  <th>Tempo attivo</th><th>Tentativi</th><th>Errori</th><th>Modifiche</th><th>Aiuti</th><th>Punti</th>
                </tr>
              </thead>
              <tbody>
                {puzzles.map((p) => (
                  <tr key={p.puzzleId}>
                    <td>{p.level}</td>
                    <td>{p.title}</td>
                    <td>{p.skill}</td>
                    <td>{p.solved ? "sì" : "no"}</td>
                    <td>{mmssMs(p.timeMs)}</td>
                    <td>{mmssMs(p.activeMs)}</td>
                    <td>{p.attempts}</td>
                    <td>{p.wrongAttempts}</td>
                    <td>{p.answerChanges}</td>
                    <td>{p.hintsUsed}</td>
                    <td>{p.points}/{p.maxPoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="co-charts">
            <TimeChart puzzles={puzzles} />
            <AttemptsChart puzzles={puzzles} />
          </div>
        </section>
      )}

      {metrics && (
        <section className="panel">
          <h2>Metriche</h2>
          <p className="co-muted">Descrivono come si è svolto il compito, non la persona.</p>
          <dl className="co-metrics">
            <div><dt>Precisione: {pct(metrics.accuracy)}</dt><dd>Risposte corrette / risposte inviate.</dd></div>
            <div><dt>Velocità rispetto al previsto: {num(metrics.speedVsExpected)}</dt><dd>Tempo attivo totale / tempo previsto degli enigmi risolti (1 = in linea, meno di 1 = più veloce).</dd></div>
            <div><dt>Tentativi medi: {num(metrics.avgAttempts)}</dt><dd>Tentativi medi per enigma aperto.</dd></div>
            <div><dt>Aiuti: {metrics.hintsUsed}/{metrics.hintsAvailable}</dt><dd>Aiuti chiesti sul totale disponibile.</dd></div>
            <div><dt>Regolarità: {num(metrics.consistency)}</dt><dd>Da 0 a 1: quanto il tempo per enigma è regolare rispetto al previsto (1 = costante).</dd></div>
            <div><dt>Ordine degli enigmi: {metrics.puzzleOrder.join(", ") || "-"}</dt><dd>Ordine di prima apertura.</dd></div>
            <div>
              <dt>Esplorazione: {metrics.exploration.objectsInteracted}/{metrics.exploration.objectsTotal} oggetti, {pct(metrics.exploration.areaCoverage)} della stanza</dt>
              <dd>Oggetti toccati e quota della stanza percorsa.</dd>
            </div>
            <div>
              <dt>
                Anomalie: {anomalies?.focusLostCount ?? 0} uscite dalla finestra ({Math.round((anomalies?.focusLostMs ?? 0) / 1000)} s), {anomalies?.pasteCount ?? 0} incolla ({anomalies?.pasteChars ?? 0} caratteri)
              </dt>
              <dd>Da verificare con il candidato: non escludono nessuno.</dd>
            </div>
          </dl>
        </section>
      )}

      {timeline && (
        <section className="panel">
          <h2>Timeline</h2>
          {timeline.length === 0 ? (
            <p className="co-muted">Nessuna tappa registrata.</p>
          ) : (
            <ol className="co-timeline">
              {timeline.map((e, i) => (
                <li key={i}><time>{mmssMs(e.t)}</time> {describeEvent(e)}</li>
              ))}
            </ol>
          )}
        </section>
      )}

      <section className="panel">
        <h2>Dati del candidato</h2>
        <button type="button" className="co-danger" onClick={() => void remove()}>
          Cancella tutti i dati del candidato
        </button>
      </section>
    </main>
  );
}
