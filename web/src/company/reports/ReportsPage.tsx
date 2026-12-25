import { useEffect, useState } from "react";
import { Loader, OwnRoomsNote, Progress } from "../ui";
import { api } from "../api";
import { Link } from "../router";
import { ROLE_LABEL, STATUS_LABEL, mmss, pct, shownStatus, skillName } from "../format";
import { neverOpened } from "../rooms";
import type { CandidateListItem, Report, RoleId, ShownStatus } from "../types";
import { useGames } from "../useGames";
import { downloadCsv, reportTable, toCsv } from "./csv";

type StatusFilter = "all" | ShownStatus;

// I punteggi arrivano già in percentuale 0-100.
const score = (v: number | null): string => (v == null ? "-" : `${v}%`);

/** Quanti superano ogni stanza e in quanto tempo, solo da prove concluse. */
export function RoomNumbers({ rooms }: { rooms: NonNullable<Report["rooms"]> }) {
  return (
    <div className="co-card">
      <h2 className="co-h2">Dove si fermano, stanza per stanza</h2>
      <div className="co-scroll">
        <table className="co-table">
          <thead><tr><th scope="col">Stanza</th><th scope="col">Superata, tra chi l'ha aperta</th><th scope="col">Tempo mediano</th></tr></thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.roomId}>
                <th scope="row">{r.title}</th>
                {r.solved === null ? (
                  <td colSpan={2} className="co-muted" style={{ whiteSpace: "normal" }}>Servono almeno 5 prove concluse, {r.opened === 0 ? "per ora nessuna" : `per ora ${r.opened}`}</td>
                ) : (
                  <>
                    <td>
                      <span className="co-cell-bar">
                        <Progress value={r.solved} max={r.opened} label={`Prove che hanno superato ${r.title}`} />
                        <span>{r.solved} su {r.opened}</span>
                      </span>
                    </td>
                    <td>{mmss(r.medianSec)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="co-caption co-top">Contano solo le prove concluse. Il tempo è quello di chi ha superato la stanza: metà ci ha messo meno, metà di più. Le prove con tempo in più non entrano nel tempo.</p>
    </div>
  );
}

export function ReportsPage() {
  const [choice, setChoice] = useState("sviluppatore");
  const { games, customGames, error: gamesError, reload: reloadGames } = useGames();
  const [listError, setListError] = useState<string | null>(null);
  const [listAttempt, setListAttempt] = useState(0);
  const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  // Il risultato vale solo per i filtri con cui è stato chiesto: così i dati vecchi non restano a schermo.
  const [res, setRes] = useState<{ key: string; report: Report | null; error: string | null } | null>(null);

  // I giochi archiviati non sono nell'elenco dei giochi, ma i loro risultati si devono poter leggere
  const ownGames = new Map(customGames.map((g) => [g.id, { name: g.name, role: g.role }]));
  for (const c of candidates) {
    if (c.customGame?.id && c.role && !ownGames.has(c.customGame.id)) ownGames.set(c.customGame.id, { name: `${c.customGame.name} (archiviato)`, role: c.role });
  }
  const own = ownGames.get(choice);
  const role = own?.role ?? (choice as RoleId);
  const customGameId = own && choice;
  const title = own?.name ?? ROLE_LABEL[role];

  useEffect(() => {
    let alive = true;
    api.listCandidates().then(
      (r) => { if (alive) { setCandidates(r.candidates); setListError(null); } },
      (e: unknown) => { if (alive) setListError(e instanceof Error ? e.message : "Errore di caricamento."); },
    );
    return () => { alive = false; };
  }, [listAttempt]);

  const key = `${choice}|${status}|${from}|${to}|${attempt}`;

  useEffect(() => {
    let alive = true;
    api
      .report({ role, customGameId, status: status === "all" ? undefined : status, from: from || undefined, to: to || undefined })
      .then(
        (report) => { if (alive) setRes({ key, report, error: null }); },
        (e: unknown) => { if (alive) setRes({ key, report: null, error: e instanceof Error ? e.message : "Errore di caricamento." }); },
      );
    return () => { alive = false; };
  }, [key, role, customGameId, status, from, to]);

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
      const slug = (own?.name ?? report.role).replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase();
      downloadCsv(`risultati-${slug}-${stamp}.csv`, toCsv(reportTable(report, candidates, own?.name)));
    } catch (e: unknown) {
      setExportError(e instanceof Error ? e.message : "Impossibile preparare il CSV.");
    }
  };

  return (
    <div className="co-stack">
      <p className="co-lead">
        Risultati per gioco: i candidati si confrontano solo con chi ha giocato le stesse stanze.
      </p>

      <div className="co-card">
        <div className="co-toolbar">
          <label className="co-field">
            <span>Gioco</span>
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              {/* finché l'elenco non arriva resta il gioco già scelto */}
              <optgroup label="Giochi pronti">
                {(games ?? [{ id: role, title: ROLE_LABEL[role] }]).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </optgroup>
              {ownGames.size > 0 && (
                <optgroup label="I tuoi giochi">
                  {[...ownGames].map(([id, g]) => <option key={id} value={id}>{g.name}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <label className="co-field">
            <span>Stato</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
              <option value="all">Tutti</option>
              {(Object.keys(STATUS_LABEL) as ShownStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </label>
          <label className="co-field">
            <span>Dal</span>
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="co-field">
            <span>Al</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <div className="co-actions">
          <button className="co-btn co-btn-primary" type="button" disabled={!report} onClick={exportCsv}>
            Esporta CSV
          </button>
          {exportError && <span className="co-alert co-alert-err" role="alert">{exportError}</span>}
        </div>
        {(gamesError || listError) && (
          <div className="co-alert co-alert-err co-top" role="alert">
            {gamesError ? "Elenco dei giochi non caricato." : "Elenco candidati non caricato: i giochi archiviati possono mancare."} {gamesError ?? listError}{" "}
            <button type="button" className="co-btn co-btn-secondary" onClick={() => { if (gamesError) reloadGames(); setListAttempt((n) => n + 1); }}>
              Riprova
            </button>
          </div>
        )}
        {!report && !error && <Loader />}
        {error && (
          <div className="co-alert co-alert-err" role="alert">
            {error}{" "}
            <button type="button" className="co-btn co-btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
              Riprova
            </button>
          </div>
        )}
      </div>

      {report && report.candidates === 0 && (
        <div className="co-card">
          <p className="co-muted">Nessun candidato per {title} con i filtri scelti: non c'è ancora niente da riassumere.</p>
          {!!report.otherVersions && <p className="co-muted co-top">{report.otherVersions === 1 ? "C'è un invito fatto" : `Ci sono ${report.otherVersions} inviti fatti`} prima di cambiare le stanze del gioco: i risultati non sono confrontabili.</p>}
        </div>
      )}

      {report && report.candidates > 0 && (
        <>
          <div className="co-card">
            <p>
              {report.candidates === 1 ? "1 candidato" : `${report.candidates} candidati`} per {title}.{" "}
              {report.avgScore == null
                ? "Nessuna partita conclusa: non ci sono ancora medie."
                : `Ha concluso la prova prima della scadenza il ${pct(report.completionRate)}. Punteggio medio di tutte le partite chiuse: ${score(report.avgScore)}.`}
            </p>
            {!!report.otherVersions && (
              <p className="co-top">
                {report.otherVersions === 1 ? "Un invito fatto" : `${report.otherVersions} inviti fatti`} prima di cambiare le stanze del gioco non {report.otherVersions === 1 ? "è compreso" : "sono compresi"}: i risultati non sono confrontabili.
              </p>
            )}
          </div>

          <OwnRoomsNote rooms={report.byRoom} />

          <div className="co-card">
            <h2 className="co-h2">Punteggio medio per competenza</h2>
            {report.bySkill.length > 0 ? (
              <div className="co-scroll">
                <table className="co-table">
                  <thead><tr><th>Competenza</th><th>Punteggio medio</th></tr></thead>
                  <tbody>
                    {report.bySkill.map((s) => (
                      <tr key={s.skill}><td>{skillName(s.skill)}</td><td>{score(s.avg)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="co-muted">Nessun punteggio per competenza: nessuna partita conclusa.</p>
            )}
          </div>

          <div className="co-card">
            <h2 className="co-h2">Stanze</h2>
            <div className="co-scroll">
              <table className="co-table">
                <thead><tr><th>Stanza</th><th>Punteggio medio</th><th>Stanze completate</th></tr></thead>
                <tbody>
                  {report.byRoom.map((r) => (
                    <tr key={r.roomId}>
                      <td>{r.title}</td>
                      <td>{score(r.avgScore)}</td>
                      <td>{report.avgScore == null ? "-" : pct(r.completionRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {report.rooms && <RoomNumbers rooms={report.rooms} />}

          <div className="co-card">
            <h2 className="co-h2">Confronto tra candidati di {title}</h2>
            {ranked.length > 0 ? (
              <div className="co-scroll">
                <table className="co-table">
                  <thead>
                    <tr>
                      <th>Nome</th><th>Stato</th><th>Punteggio</th>
                      {report.byRoom.map((r) => <th key={r.roomId}>{r.title}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((row) => (
                      <tr key={row.candidateId}>
                        <td><Link to={`/company/candidates/${row.candidateId}`}>{row.name}</Link></td>
                        <td>{STATUS_LABEL[shownStatus(row)]}</td>
                        <td>{score(row.score)}</td>
                        {report.byRoom.map((r) => {
                          const x = row.rooms.find((y) => y.roomId === r.roomId);
                          return <td key={r.roomId}>{x && !neverOpened(x.status) ? score(x.score) : "-"}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="co-muted">Nessun candidato per i filtri scelti.</p>
            )}
          </div>
        </>
      )}

      <div className="co-notice">
        <p>I file contengono dati personali (nome ed email dei candidati): conservali solo per il tempo necessario alla selezione e non condividerli fuori dall'azienda.</p>
        <p>Il punteggio è un supporto alla decisione: decide una persona.</p>
      </div>
    </div>
  );
}
