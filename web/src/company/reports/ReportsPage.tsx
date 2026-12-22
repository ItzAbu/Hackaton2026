import { useEffect, useState } from "react";
import { Loader } from "../ui";
import { api } from "../api";
import { ROLE_LABEL, STATUS_LABEL, pct, skillName } from "../format";
import type { CandidateStatus, Report, RoleId } from "../types";
import { useGames } from "../useGames";
import { downloadCsv, reportTable, toCsv } from "./csv";
import "./reports.css";

type StatusFilter = "all" | CandidateStatus;

// I punteggi arrivano già in percentuale 0-100.
const score = (v: number | null): string => (v == null ? "-" : `${v}%`);

export function ReportsPage() {
  const [role, setRole] = useState<RoleId>("sviluppatore");
  const { games } = useGames();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  // Il risultato vale solo per i filtri con cui è stato chiesto: così i dati vecchi non restano a schermo.
  const [res, setRes] = useState<{ key: string; report: Report | null; error: string | null } | null>(null);

  const key = `${role}|${status}|${from}|${to}|${attempt}`;

  useEffect(() => {
    let alive = true;
    api
      .report({ role, status: status === "all" ? undefined : status, from: from || undefined, to: to || undefined })
      .then(
        (report) => { if (alive) setRes({ key, report, error: null }); },
        (e: unknown) => { if (alive) setRes({ key, report: null, error: e instanceof Error ? e.message : "Errore di caricamento." }); },
      );
    return () => { alive = false; };
  }, [key, role, status, from, to]);

  const current = res?.key === key ? res : null;
  const report = current?.report ?? null;
  const error = current?.error ?? null;
  const ranked = report ? [...report.rows].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) : [];
  const stamp = new Date().toISOString().slice(0, 10);

  const exportCsv = async () => {
    if (!report) return;
    setExportError(null);
    try {
      // Email e tempi vengono dalla lista candidati, uniti per id.
      const { candidates } = await api.listCandidates();
      downloadCsv(`risultati-${report.role}-${stamp}.csv`, toCsv(reportTable(report, candidates)));
    } catch (e: unknown) {
      setExportError(e instanceof Error ? e.message : "Impossibile preparare il CSV.");
    }
  };

  return (
    <div className="co-rep">
      <p className="co-rep-sub">
        Risultati per gioco: i candidati si confrontano solo con chi ha giocato lo stesso ruolo.
      </p>

      <div className="co-rep-card">
        <div className="co-rep-filters">
          <label className="co-rep-field">
            Gioco
            <select value={role} onChange={(e) => setRole(e.target.value as RoleId)}>
              {/* finché l'elenco non arriva resta il gioco già scelto */}
              {(games ?? [{ id: role, title: ROLE_LABEL[role] }]).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </label>
          <label className="co-rep-field">
            Stato
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
              <option value="all">Tutti</option>
              {(Object.keys(STATUS_LABEL) as CandidateStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </label>
          <label className="co-rep-field">
            Dal
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="co-rep-field">
            Al
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <div className="co-rep-actions">
          <button className="co-rep-btn" type="button" disabled={!report} onClick={exportCsv}>
            Esporta CSV
          </button>
          {exportError && <span className="co-rep-error" role="alert">{exportError}</span>}
        </div>
        {!report && !error && <Loader />}
        {error && (
          <div className="co-rep-error" role="alert">
            {error}{" "}
            <button type="button" className="co-rep-btn co-rep-btn-ghost" onClick={() => setAttempt((n) => n + 1)}>
              Riprova
            </button>
          </div>
        )}
      </div>

      {report && (
        <>
          <div className="co-rep-card">
            <p>
              {report.candidates} candidati per {ROLE_LABEL[report.role]}: {pct(report.completionRate)} hanno concluso la prova.
              Punteggio medio dei conclusi: {score(report.avgScore)}.
            </p>
          </div>

          <div className="co-rep-card">
            <h2 className="co-rep-sub">Punteggio medio per competenza</h2>
            {report.bySkill.length > 0 ? (
              <div className="co-rep-tablewrap">
                <table className="co-rep-table">
                  <thead><tr><th>Competenza</th><th>Punteggio medio</th></tr></thead>
                  <tbody>
                    {report.bySkill.map((s) => (
                      <tr key={s.skill}><td>{skillName(s.skill)}</td><td>{score(s.avg)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="co-rep-note">Nessun punteggio per competenza: nessuna partita conclusa.</p>
            )}
          </div>

          <div className="co-rep-card">
            <h2 className="co-rep-sub">Stanze</h2>
            <div className="co-rep-tablewrap">
              <table className="co-rep-table">
                <thead><tr><th>Stanza</th><th>Punteggio medio</th><th>Stanze completate</th></tr></thead>
                <tbody>
                  {report.byRoom.map((r) => (
                    <tr key={r.roomId}>
                      <td>{r.title}</td>
                      <td>{score(r.avgScore)}</td>
                      <td>{pct(r.completionRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="co-rep-card">
            <h2 className="co-rep-sub">Confronto tra candidati di {ROLE_LABEL[report.role]}</h2>
            {ranked.length > 0 ? (
              <div className="co-rep-tablewrap">
                <table className="co-rep-table">
                  <thead>
                    <tr>
                      <th>Nome</th><th>Stato</th><th>Punteggio</th>
                      {report.byRoom.map((r) => <th key={r.roomId}>{r.title}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((row) => (
                      <tr key={row.candidateId}>
                        <td>{row.name}</td>
                        <td>{STATUS_LABEL[row.status]}</td>
                        <td>{score(row.score)}</td>
                        {report.byRoom.map((r) => {
                          const x = row.rooms.find((y) => y.roomId === r.roomId);
                          return <td key={r.roomId}>{x && x.status !== "locked" ? score(x.score) : "-"}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="co-rep-note">Nessun candidato per i filtri scelti.</p>
            )}
          </div>
        </>
      )}

      <div className="co-rep-card co-rep-note">
        <p>I file contengono dati personali (nome dei candidati): conservali solo per il tempo necessario alla selezione e non condividerli fuori dall'azienda.</p>
        <p>Il punteggio è un supporto alla decisione: decide una persona.</p>
      </div>
    </div>
  );
}
