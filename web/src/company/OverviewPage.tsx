import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { api } from "./api";
import { funnel, isConcluded, puzzleStats, type PuzzleStat } from "./benchmark";
import { ROLE_LABEL, mmss } from "./format";
import { Link } from "./router";
import type { CandidateDetail, CandidateListItem, CandidateStatus } from "./types";
import { Onboarding } from "./Onboarding";
import { CandAvatar, ErrorBox, Loader, StatusBadge, latestDate, relDate } from "./ui";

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

function HardPuzzles({ rows }: { rows: CandidateListItem[] }) {
  const [stats, setStats] = useState<PuzzleStat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [used, setUsed] = useState(0);
  const ids = useMemo(
    () => rows.filter(isConcluded).map((c) => c.id).slice(0, 30),
    [rows],
  );
  useEffect(() => {
    let live = true;
    Promise.all(ids.map((id) => api.getCandidate(id))).then(
      (d: CandidateDetail[]) => { if (live) { setStats(puzzleStats(d)); setUsed(d.length); } },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [ids]);
  return (
    <section className="co-card" aria-labelledby="co-h-hard">
      <h2 className="co-h2" id="co-h-hard">Enigmi più difficili</h2>
      {ids.length === 0 ? (
        <p className="co-muted">Compariranno quando ci saranno candidati con la partita conclusa.</p>
      ) : failed ? (
        <p className="co-muted">Non è stato possibile caricare i dettagli degli enigmi.</p>
      ) : !stats ? (
        <Loader label="Caricamento enigmi" />
      ) : (
        <>
          <ul className="co-list co-hard">
            {stats.map((s) => (
              <li key={s.puzzleId}>
                <span><strong>{s.puzzleId}</strong> {s.title}</span>
                <span>Risolto dal <strong>{Math.round(s.solvedShare * 100)}%</strong></span>
                <span>{s.avgAttempts == null ? "-" : `${Number(s.avgAttempts.toFixed(1))} tentativi`}</span>
              </li>
            ))}
          </ul>
          <p className="co-caption">Ordinati dal più difficile. Calcolati su {used} candidati conclusi{ids.length === 30 ? " (massimo 30)" : ""}.</p>
        </>
      )}
    </section>
  );
}

const STATUS_COLOR: Record<CandidateStatus, string> = {
  invited: "#6e6e78",
  consented: "#a8a8b3",
  playing: "#22b8f0",
  finished: "#5ec99a",
  expired: "#e0786f",
};
const STATUS_NAME: Record<CandidateStatus, string> = {
  invited: "Invitati",
  consented: "Consenso dato",
  playing: "In gioco",
  finished: "Completati",
  expired: "Tempo scaduto",
};
const ORDER: CandidateStatus[] = ["invited", "consented", "playing", "finished", "expired"];
const BINS = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"];

type Role = keyof typeof ROLE_LABEL;
const roleOf = (c: CandidateListItem): Role => c.role ?? "sviluppatore";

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

function ScoreDistribution({ counts, role }: { counts: number[]; role?: Role }) {
  const titleId = useId();
  const W = 420, H = 200, m = { l: 32, r: 8, t: 14, b: 28 };
  const max = Math.max(1, ...counts);
  const ih = H - m.t - m.b;
  const slot = (W - m.l - m.r) / counts.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId} className="co-svg">
      <title id={titleId}>Distribuzione dei punteggi per fascia percentuale{role ? `, ${ROLE_LABEL[role]}` : ""}</title>
      <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} className="co-axisline" />
      {[0, 0.5, 1].map((f) => (
        <text key={f} x={m.l - 6} y={m.t + ih - f * ih + 4} textAnchor="end" className="co-axis">
          {Math.round(f * max)}
        </text>
      ))}
      {counts.map((v, i) => {
        const h = (v / max) * ih;
        const x = m.l + i * slot + slot * 0.18;
        return (
          <g key={BINS[i]}>
            <rect x={x} y={m.t + ih - h} width={slot * 0.64} height={h} rx={4} fill="var(--accent-2)">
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

function StatusBar({ counts, total }: { counts: Record<CandidateStatus, number>; total: number }) {
  const W = 420, H = 28;
  const widths = ORDER.map((s) => (total > 0 ? (counts[s] / total) * W : 0));
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="co-stat-t" className="co-svg">
        <title id="co-stat-t">Stato dei candidati</title>
        <rect x={0} y={0} width={W} height={H} rx={6} fill="var(--panel-2)" />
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

export function OverviewPage() {
  const [rows, setRows] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Role | "all">("all");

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
  const roles = useMemo(
    () => (Object.keys(ROLE_LABEL) as Role[]).filter((r) => (rows ?? []).some((c) => roleOf(c) === r)),
    [rows],
  );
  const selected = roles.length > 1 ? choice : "all";
  const shown = useMemo(
    () => (rows ?? []).filter((c) => selected === "all" || roleOf(c) === selected),
    [rows, selected],
  );

  const stats = useMemo(() => {
    const counts: Record<CandidateStatus, number> = { invited: 0, consented: 0, playing: 0, finished: 0, expired: 0 };
    shown.forEach((c) => { counts[c.status] = (counts[c.status] ?? 0) + 1; });
    const started = counts.playing + counts.finished + counts.expired;
    const durs = shown.map((c) => c.durationSec).filter((d): d is number => d != null);
    return {
      counts,
      completion: started > 0 ? (counts.finished + counts.expired) / started : null,
      avgDur: durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null,
      recent: [...shown].sort((a, b) => latestDate(b).localeCompare(latestDate(a))).slice(0, 6),
    };
  }, [shown]);

  // Punteggi di giochi diversi non si mescolano: con "Tutti" un gruppo per gioco.
  const scoreGroups = useMemo(
    () => (selected === "all" && roles.length > 1 ? roles : [undefined]).map((role) => ({
      role,
      ...scoreSummary(role ? shown.filter((c) => roleOf(c) === role) : shown),
    })),
    [shown, selected, roles],
  );

  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;

  if (!rows) {
    return <Loader />;
  }

  if (rows.length === 0) {
    return (
      <div className="co-stack">
      <Onboarding rows={rows} />
      <div className="co-card co-empty">
        <h2 className="co-h2">Nessun candidato per ora</h2>
        <p className="co-lead">Invita il primo candidato: riceverà un link per giocare la stanza e qui vedrai i risultati.</p>
        <Link to="/company/candidates" className="co-btn co-btn-primary">Invita il primo candidato</Link>
      </div>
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
      label: g.role ? `Punteggio medio ${ROLE_LABEL[g.role]}` : "Punteggio medio",
      value: g.avg,
    })),
    { label: "Durata media", value: stats.avgDur == null ? "-" : mmss(stats.avgDur) },
  ];

  return (
    <div className="co-stack">
      <Onboarding rows={rows} />
      {roles.length > 1 && (
        <div className="co-toolbar">
          <label className="co-field">
            <span>Gioco</span>
            <select value={choice} onChange={(e) => setChoice(e.target.value as Role | "all")}>
              <option value="all">Tutti</option>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="co-kpis co-kpis-flex">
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
            <div key={g.role ?? "all"}>
              {g.role && <h3 className="co-caption">{ROLE_LABEL[g.role]}</h3>}
              {g.scored === 0 ? (
                <p className="co-muted">Nessuna partita chiusa: il grafico comparirà con i primi risultati.</p>
              ) : (
                <ScoreDistribution counts={g.bins} role={g.role} />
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
                <CandAvatar name={c.name} />
                <span>
                  <Link to={`/company/candidates/${c.id}`}>{c.name}</Link>
                  <span className="co-caption co-block">{relDate(latestDate(c))}</span>
                </span>
              </span>
              <StatusBadge status={c.status} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
