import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { funnel, isConcluded, puzzleStats } from "./benchmark";
import { settleInPool } from "./pool";
import { gameKey, gameOptions } from "./customGames";
import { ROLE_LABEL, inviteExpired, listStatus, mmss, shortDate, type ListStatus } from "./format";
import { openRequests, wantsDeletion } from "./followUp";
import { RenewButton } from "./InviteCard";
import { InvitePanel } from "./InvitePanel";
import { loadSeen } from "./localstore";
import { Link } from "./router";
import { useAccess } from "./team";
import type { CandidateDetail, CandidateListItem, CreatedCandidate } from "./types";
import { Onboarding } from "./Onboarding";
import { ErrorBox, Loader, StatusBadge, latestDate, relDate, focusOnMount, useToast } from "./ui";

const STALE_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_TODOS = 5;

export interface Todo { id: string; name: string; what: string; action: string }

/** Che cosa aspetta una persona dell'azienda, dal più utile: richieste dei candidati, report non aperti, inviti fermi da tre giorni, inviti scaduti. */
export function todosOf(all: CandidateListItem[], seen: Set<string>, now: number): Todo[] {
  const asking = all.filter((c) => openRequests(c).length > 0);
  // chi vuole far cancellare i dati non si richiama per altro
  const rows = all.filter((c) => !wantsDeletion(c));
  const waiting = rows
    .filter((c) => c.status === "invited" || c.status === "consented")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // chi ha già un altro invito più recente non va richiamato per quello scaduto
  const invitedAgain = (c: CandidateListItem) => rows.some((o) => o.email === c.email && o.createdAt > c.createdAt);
  const todo = (list: CandidateListItem[], action: string, what: (c: CandidateListItem) => string) =>
    list.map((c) => ({ id: c.id, name: c.name, what: what(c), action }));
  const askedAt = (c: CandidateListItem) => openRequests(c).map((r) => r.createdAt).sort()[0]!;
  return [
    ...todo(asking.sort((a, b) => askedAt(a).localeCompare(askedAt(b))), "Apri la richiesta", (c) =>
      `Chiede ${openRequests(c).map((r) => (r.kind === "review" ? "una revisione" : "la cancellazione dei dati")).join(" e ")}, dal ${shortDate(askedAt(c))}`),
    ...todo(rows.filter((c) => isConcluded(c) && !seen.has(c.id)).sort((a, b) => latestDate(b).localeCompare(latestDate(a))),
      "Leggi il report", (c) => `Report nuovo del ${shortDate(latestDate(c))}`),
    ...todo(waiting.filter((c) => c.inviteUrl && now - Date.parse(c.createdAt) > STALE_MS),
      "Rimanda l'invito", (c) => `Invitato il ${shortDate(c.createdAt)}, ${c.status === "invited" ? "non ha ancora dato il consenso" : "ha dato il consenso ma non ha iniziato"}`),
    ...todo(waiting.filter((c) => inviteExpired(c, now) && !invitedAgain(c)),
      "Rinnova", (c) => `Invito del ${shortDate(c.createdAt)} scaduto senza giocare`),
  ];
}

function Todos({ rows, onRenewed }: { rows: CandidateListItem[]; onRenewed?: (c: CreatedCandidate) => void }) {
  const { edit } = useAccess();
  const [todos, setAll] = useState(() => todosOf(rows, loadSeen(), Date.now()));
  // gli inviti li gestisce chi può invitare
  const all = edit ? todos : todos.filter((t) => t.action !== "Rinnova" && t.action !== "Rimanda l'invito");
  const [created, setCreated] = useState<CreatedCandidate | null>(null);
  const toast = useToast();
  function renewed(c: CreatedCandidate) {
    setCreated(c);
    setAll((list) => list.filter((t) => t.id !== c.id || t.action !== "Rinnova"));
    onRenewed?.(c);
  }
  const more = all.length - MAX_TODOS;
  return (
    <section className="co-card" aria-labelledby="co-h-todo">
      <h2 className="co-h2" id="co-h-todo">Da fare adesso</h2>
      {rows.length === 0 && !edit ? (
        <p className="co-muted">Nessun candidato, per ora. Qui vedrai i risultati quando ci saranno.</p>
      ) : rows.length === 0 ? (
        <div className="co-empty">
          <p className="co-lead">Invita il primo candidato: riceverà un link per giocare e qui vedrai i risultati.</p>
          <Link to="/company/candidates?new=1" className="co-btn co-btn-primary">Invita il primo candidato</Link>
        </div>
      ) : all.length === 0 ? (
        <p className="co-muted">Niente in sospeso: nessuna richiesta aperta, hai letto tutti i report e nessun invito è fermo.</p>
      ) : (
        <ul className="co-list">
          {all.slice(0, MAX_TODOS).map((t) => (
            <li key={t.id + t.action} className="co-list-row">
              <span>
                <strong>{t.name}</strong>
                <span className="co-caption co-block">{t.what}</span>
              </span>
              {t.action === "Rinnova" ? (
                <RenewButton id={t.id} name={t.name} onRenewed={renewed} onError={toast.show} />
              ) : (
                <Link to={`/company/candidates/${t.id}`} className="co-btn co-btn-secondary">
                  {t.action}<span className="co-sr"> di {t.name}</span>
                </Link>
              )}
            </li>
          ))}
          {more > 0 && (
            <li className="co-list-row">
              <Link to="/company/candidates">{more === 1 ? "Un'altra cosa da fare" : `Altre ${more} cose da fare`} nell'elenco dei candidati</Link>
            </li>
          )}
        </ul>
      )}
      {created && <InvitePanel key={created.inviteUrl} created={created} onToast={toast.show} />}
      {toast.node}
    </section>
  );
}

function Funnel({ rows }: { rows: CandidateListItem[] }) {
  const { steps, stops } = funnel(rows);
  const top = Math.max(1, steps[0].count);
  return (
    <section className="co-card" aria-labelledby="co-h-funnel">
      <h2 className="co-h2" id="co-h-funnel">Imbuto del processo</h2>
      <ol className="co-funnel">
        {steps.map((s) => (
          <li key={s.label}>
            <span>{s.label}</span>
            <span className="co-funnel-track" aria-hidden="true">
              <span className="co-funnel-fill" style={{ width: `${(s.count / top) * 100}%` }} />
            </span>
            <span>
              <strong>{s.count}</strong>
              <span className="co-caption">
                {s.fromPrev == null ? "" : ` (${Math.round(s.fromPrev * 100)}% del passo precedente)`}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="co-muted co-top">
        <strong>Dove si fermano:</strong> {stops.length ? stops.join("; ") + "." : "nessun candidato fermo."}
      </p>
    </section>
  );
}

// Ogni candidato è una richiesta di dettaglio: si parte solo se richiesto e pochi alla volta.
function HardPuzzles({ rows }: { rows: CandidateListItem[] }) {
  const [details, setDetails] = useState<CandidateDetail[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const alive = useRef(true);
  const ids = useMemo(
    () => rows.filter(isConcluded).map((c) => c.id).slice(0, 30),
    [rows],
  );
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function load(wanted: string[]) {
    setLoading(true);
    const res = await settleInPool(wanted, 3, (id) => (alive.current ? api.getCandidate(id) : Promise.reject(new Error("pagina chiusa"))));
    if (!alive.current) return;
    setDetails((d) => [...d, ...res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))]);
    setFailed(wanted.filter((_, i) => res[i]!.status === "rejected"));
    setLoading(false);
  }

  const stats = puzzleStats(details).slice(0, 10);
  return (
    <section className="co-card" aria-labelledby="co-h-hard">
      <h2 className="co-h2" id="co-h-hard">Enigmi più difficili</h2>
      {ids.length === 0 ? (
        <p className="co-muted">Compariranno quando ci saranno candidati con la partita conclusa.</p>
      ) : loading ? (
        <Loader label="Caricamento enigmi" />
      ) : (
        details.length === 0 && failed.length === 0 ? (
            <>
              <p className="co-muted">Si calcolano dai dettagli dei candidati conclusi{ids.length === 30 ? " (massimo 30)" : ""}.</p>
              <button type="button" className="co-btn co-btn-secondary co-top" onClick={() => void load(ids)}>Carica gli enigmi</button>
            </>
        ) : (
        <div tabIndex={-1} ref={focusOnMount}>
          {failed.length > 0 && (
            <div className="co-alert co-alert-err" role="alert">
              {failed.length === 1 ? "Un dettaglio non caricato." : `${failed.length} dettagli non caricati.`}{" "}
              <button type="button" className="co-btn co-btn-secondary" onClick={() => void load(failed)}>Riprova</button>
            </div>
          )}
          {details.length > 0 && (
            <>
              <ul className="co-list co-hard">
                {stats.map((s) => (
                  <li key={s.puzzleId}>
                    <span><strong>{s.title}</strong></span>
                    <span>Risolto dal <strong>{Math.round(s.solvedShare * 100)}%</strong></span>
                    <span>{s.avgAttempts == null ? "-" : `${Number(s.avgAttempts.toFixed(1))} tentativi`}</span>
                  </li>
                ))}
              </ul>
              <p className="co-caption">Ordinati dal più difficile. Calcolati su {details.length} candidati conclusi{ids.length === 30 ? " (massimo 30)" : ""}.</p>
            </>
          )}
        </div>
        )
      )}
    </section>
  );
}

const STATUS_COLOR: Record<ListStatus, string> = {
  invited: "var(--se-track)",
  invite_expired: "#a5503c",
  consented: "#7b98c4",
  playing: "var(--se-lamp)",
  finished: "var(--se-blue)",
  interrupted: "#8a5a9c",
  expired: "var(--se-ink)",
};
const STATUS_NAME: Record<ListStatus, string> = {
  invited: "Invitati",
  invite_expired: "Inviti scaduti",
  consented: "Consenso dato",
  playing: "In gioco",
  finished: "Completati",
  interrupted: "Interrotte",
  expired: "Tempo scaduto",
};
const ORDER: ListStatus[] = ["invite_expired", "invited", "consented", "playing", "finished", "interrupted", "expired"];
const BINS = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"];

/** Punteggi percentuali delle sole partite chiuse, con media e conteggi per fascia. */
function scoreSummary(list: CandidateListItem[]) {
  const pcts = list
    .filter((c) => c.score && isConcluded(c))
    .map((c) => (c.score!.max > 0 ? c.score!.total / c.score!.max : 0));
  const bins = [0, 0, 0, 0, 0];
  pcts.forEach((p) => { bins[Math.min(4, Math.floor(p * 5))] += 1; });
  return {
    avg: pcts.length ? `${Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100)}%` : "-",
    bins,
    scored: pcts.length,
  };
}

function ScoreDistribution({ counts, game }: { counts: number[]; game?: string }) {
  const titleId = useId();
  const W = 420, H = 200, m = { l: 32, r: 8, t: 14, b: 28 };
  const max = Math.max(1, ...counts);
  const ih = H - m.t - m.b;
  const slot = (W - m.l - m.r) / counts.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId} className="co-svg">
      <title id={titleId}>Distribuzione dei punteggi per fascia percentuale{game ? `, ${game}` : ""}</title>
      <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} className="co-axisline" />
      {[...new Set([0, Math.round(max / 2), max])].map((t) => (
        <text key={t} x={m.l - 6} y={m.t + ih - (t / max) * ih + 4} textAnchor="end" className="co-axis">
          {t}
        </text>
      ))}
      {counts.map((v, i) => {
        const h = (v / max) * ih;
        const x = m.l + i * slot + slot * 0.18;
        return (
          <g key={BINS[i]}>
            <rect x={x} y={m.t + ih - h} width={slot * 0.64} height={h} fill="var(--accent-2)">
              <title>{`${BINS[i]}: ${v}`}</title>
            </rect>
            {v > 0 && (
              <text x={x + slot * 0.32} y={m.t + ih - h - 4} textAnchor="middle" className="co-axis">{v}</text>
            )}
            <text x={x + slot * 0.32} y={H - 10} textAnchor="middle" className="co-axis">{BINS[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StatusBar({ counts, total }: { counts: Record<ListStatus, number>; total: number }) {
  const W = 420, H = 28;
  const widths = ORDER.map((s) => (total > 0 ? (counts[s] / total) * W : 0));
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="co-stat-t" className="co-svg">
        <title id="co-stat-t">Stato dei candidati</title>
        <rect x={0} y={0} width={W} height={H} fill="var(--panel-2)" />
        {ORDER.map((s, i) => {
          const w = widths[i];
          const x = widths.slice(0, i).reduce((a, b) => a + b, 0);
          return w > 0 ? (
            <rect key={s} x={x} y={0} width={w} height={H} fill={STATUS_COLOR[s]}>
              <title>{`${STATUS_NAME[s]}: ${counts[s]}`}</title>
            </rect>
          ) : null;
        })}
      </svg>
      <ul className="co-legend-list">
        {ORDER.map((s) => (
          <li key={s}>
            <i style={{ background: STATUS_COLOR[s] }} /> {STATUS_NAME[s]}: <strong>{counts[s]}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Conteggi per stato e quota di partite iniziate arrivate alla fine: le interrotte non contano come completate. */
export function completionOf(rows: CandidateListItem[]) {
  const counts: Record<ListStatus, number> = { invite_expired: 0, invited: 0, consented: 0, playing: 0, finished: 0, interrupted: 0, expired: 0 };
  rows.forEach((c) => { counts[listStatus(c)] += 1; });
  const started = counts.playing + counts.finished + counts.interrupted + counts.expired;
  return { counts, completion: started > 0 ? (counts.finished + counts.expired) / started : null };
}

export function OverviewPage() {
  const [rows, setRows] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState("all");

  const load = useCallback(async () => {
    setError(null);
    setRows(null);
    try {
      setRows((await api.listCandidates()).candidates);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Il selettore serve solo se ci sono almeno due giochi: altrimenti la scelta non conta.
  const options = useMemo(() => {
    const order = Object.keys(ROLE_LABEL);
    const at = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
    return gameOptions(rows ?? []).sort((a, b) => at(a.key) - at(b.key));
  }, [rows]);
  const selected = options.length > 1 ? choice : "all";
  const shown = useMemo(
    () => (rows ?? []).filter((c) => selected === "all" || gameKey(c) === selected),
    [rows, selected],
  );

  const stats = useMemo(() => {
    const durs = shown.map((c) => c.durationSec).filter((d): d is number => d != null);
    return {
      ...completionOf(shown),
      avgDur: durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null,
      recent: [...shown].sort((a, b) => latestDate(b).localeCompare(latestDate(a))).slice(0, 6),
    };
  }, [shown]);

  // Punteggi di giochi diversi non si mescolano: con "Tutti" un gruppo per gioco.
  const scoreGroups = useMemo(
    () => (selected === "all" && options.length > 1 ? options : [undefined])
      .map((o) => ({ ...o, ...scoreSummary(o ? shown.filter((c) => gameKey(c) === o.key) : shown) }))
      // i giochi composti possono essere tanti: si mostrano da quando hanno un punteggio
      .filter((g) => !g.key?.includes(":") || g.scored > 0),
    [shown, selected, options],
  );

  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;

  if (!rows) {
    return <Loader />;
  }

  if (rows.length === 0) {
    return (
      <div className="co-stack">
        <Todos rows={rows} />
        <Onboarding rows={rows} />
      </div>
    );
  }

  const { counts } = stats;
  const kpis: { label: string; value: string }[] = [
    { label: "Candidati totali", value: String(shown.length) },
    { label: "Invitati in attesa", value: String(counts.invited + counts.consented) },
    { label: "In gioco", value: String(counts.playing) },
    { label: "Completati", value: String(counts.finished) },
    { label: "Tasso di completamento", value: stats.completion == null ? "-" : `${Math.round(stats.completion * 100)}%` },
    ...scoreGroups.map((g) => ({
      label: g.label ? `Punteggio medio ${g.label}` : "Punteggio medio",
      value: g.avg,
    })),
    { label: "Durata media", value: stats.avgDur == null ? "-" : mmss(stats.avgDur) },
  ];

  return (
    <div className="co-stack">
      <Todos
        rows={rows}
        onRenewed={(c) => setRows((list) => list && list.map((r) => (r.id === c.id ? { ...r, inviteUrl: c.inviteUrl, inviteExpiresAt: c.expiresAt } : r)))}
      />
      <Onboarding rows={rows} />
      {options.length > 1 && (
        <div className="co-toolbar">
          <label className="co-field">
            <span>Gioco</span>
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="all">Tutti</option>
              {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="co-kpis">
        {kpis.map((k) => (
          <div className="co-kpi" key={k.label}>
            <div className="co-kpi-value">{k.value}</div>
            <div className="co-kpi-label">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="co-grid-cards">
        <section className="co-card" aria-labelledby="co-h-dist">
          <h2 className="co-h2" id="co-h-dist">Distribuzione dei punteggi</h2>
          {scoreGroups.map((g) => (
            <div key={g.key ?? "all"}>
              {g.label && <h3 className="co-caption">{g.label}</h3>}
              {g.scored === 0 ? (
                <p className="co-muted">Nessuna partita chiusa: il grafico comparirà con i primi risultati.</p>
              ) : (
                <ScoreDistribution counts={g.bins} game={g.label} />
              )}
            </div>
          ))}
        </section>
        <section className="co-card" aria-labelledby="co-h-stat">
          <h2 className="co-h2" id="co-h-stat">Stato dei candidati</h2>
          <StatusBar counts={counts} total={shown.length} />
        </section>
      </div>

      <Funnel rows={shown} />
      <HardPuzzles key={selected} rows={shown} />

      <section className="co-card" aria-labelledby="co-h-recent">
        <div className="co-row-between">
          <h2 className="co-h2" id="co-h-recent">Attività recente</h2>
          <Link to="/company/candidates" className="co-btn co-btn-secondary">Tutti i candidati</Link>
        </div>
        <ul className="co-list">
          {stats.recent.map((c) => (
            <li key={c.id} className="co-list-row">
              <span className="co-person">
                <span>
                  <Link to={`/company/candidates/${c.id}`}>{c.name}</Link>
                  <span className="co-caption co-block">{relDate(latestDate(c))}</span>
                </span>
              </span>
              <StatusBadge status={c.status} endedEarly={c.endedEarly} inviteExpiresAt={c.inviteExpiresAt} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
