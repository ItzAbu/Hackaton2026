import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { api } from "./api";
import { MIN_BENCHMARK, percentileOf, type Benchmark } from "./benchmark";
import { AttemptsChart, TimeChart } from "./charts";
import { STATUS_LABEL, roleName, dateTime, describeEvent, mmss, mmssMs, num, pct, skillName } from "./format";
import { setPageTitle } from "./pagetitle";
import { Icon, type IconName } from "./icons";
import { Link, navigate } from "./router";
import type { CandidateDetail, PuzzleResult, TimelineEntry } from "./types";
import { InsightsCard, InterviewPanel, RoomsPath } from "./DetailExtras";
import { roomTitle } from "./rooms";
import { InviteCard } from "./InviteCard";
import { clearNotes, setFlag } from "./localstore";
import { CandAvatar, ErrorBox, Progress, Skeleton, StatusBadge, useToast } from "./ui";

type TabId = "summary" | "puzzles" | "metrics" | "interview" | "timeline";
const TABS: { id: TabId; label: string }[] = [
  { id: "summary", label: "Riepilogo" },
  { id: "puzzles", label: "Enigmi" },
  { id: "metrics", label: "Metriche" },
  { id: "interview", label: "Colloquio" },
  { id: "timeline", label: "Timeline" },
];

const EVENT_ICON: Record<string, IconName> = {
  room_enter: "arrow",
  room_exit: "lock",
  puzzle_open: "cube",
  puzzle_close: "cube",
  answer_submit: "key",
  hint_request: "help",
  focus_lost: "eye",
  paste: "info",
};

const KPI_TIP: Record<string, string> = {
  "Enigmi risolti": "Enigmi risolti sul totale di quelli estratti.",
  "Precisione": "Risposte corrette sul totale delle risposte inviate.",
  "Tentativi medi": "Tentativi medi per ogni enigma aperto.",
  "Aiuti usati": "Aiuti chiesti sul totale disponibile.",
  "Velocità rispetto al previsto": "Tempo attivo diviso il tempo previsto: 1 è in linea, meno di 1 è più veloce.",
  "Regolarità dei tempi": "Da 0 a 1: quanto il tempo per enigma è regolare (1 = costante).",
};

const WHY = {
  accuracy: "Nessuna risposta inviata: non si può calcolare.",
  speed: "Nessun enigma risolto: manca il tempo di confronto.",
  attempts: "Nessun enigma aperto: non si può calcolare.",
  consistency: "Servono almeno due enigmi con tempi misurati.",
};

function Nd({ why }: { why?: string }) {
  return <span className="co-has-tip" title={why ?? "Dato non calcolabile"}>n.d.</span>;
}

function Empty({ children }: { children: string }) {
  return <p className="co-muted co-pad">{children}</p>;
}

function PuzzleTable({ rows }: { rows: PuzzleResult[] }) {
  return (
    <div className="co-scroll">
      <table className="co-table">
        <thead>
          <tr>
            <th>Livello</th><th>Titolo</th><th>Competenza</th><th>Risolto</th><th>Tempo</th>
            <th>Tempo attivo</th><th>Tentativi</th><th>Errori</th><th>Modifiche</th><th>Aiuti</th><th>Punti</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.puzzleId}>
              <td>{p.level}</td>
              <td>{p.title}</td>
              <td>{skillName(p.skill)}</td>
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
  );
}

// Raggruppa gli enigmi per stanza; se mancano i roomId (partite vecchie) restituisce un solo gruppo senza titolo.
function groupByRoom(data: CandidateDetail, puzzles: PuzzleResult[]): { key: string; title: string | null; rows: PuzzleResult[] }[] {
  if (!puzzles.some((p) => p.roomId)) return [{ key: "all", title: null, rows: puzzles }];
  const map = new Map<string, PuzzleResult[]>();
  for (const p of puzzles) {
    const k = p.roomId ?? "";
    map.set(k, [...(map.get(k) ?? []), p]);
  }
  const out = [...map.entries()].map(([k, rows]) => {
    const room = data.rooms?.find((r) => r.id === k);
    const level = room?.level ?? rows[0].level;
    return { key: k || "other", level, title: `Livello ${level} · ${room?.title ?? roomTitle(level)}`, rows };
  });
  out.sort((a, b) => a.level - b.level);
  return out;
}

function notStarted(status: string): string {
  return status === "playing"
    ? "La partita è in corso: i dati saranno disponibili alla chiusura."
    : "Il candidato non ha ancora iniziato.";
}

export function DetailPage({ id }: { id: string }) {
  const [data, setData] = useState<CandidateDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("summary");
  const [deleting, setDeleting] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [bench, setBench] = useState<Benchmark | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await api.getCandidate(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    setFlag("report");
  }, []);

  const candName = data?.candidate.name;
  useEffect(() => {
    if (!candName) return;
    setPageTitle(window.location.pathname, candName);
    return () => setPageTitle(window.location.pathname, null);
  }, [candName]);

  useEffect(() => {
    let live = true;
    api.listCandidates().then(
      (r) => { if (live) setBench(percentileOf(id, r.candidates)); },
      () => { /* il confronto è facoltativo */ },
    );
    return () => { live = false; };
  }, [id]);

  async function remove() {
    if (!window.confirm("Cancellare definitivamente tutti i dati del candidato? L'operazione non si può annullare.")) return;
    setDeleting(true);
    setActionError(null);
    try {
      await api.deleteCandidate(id);
      clearNotes(id);
      navigate("/company/candidates");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Errore imprevisto.");
      setDeleting(false);
    }
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let n: number;
    if (e.key === "ArrowRight") n = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TABS[n].id);
    tabRefs.current[TABS[n].id]?.focus();
  }

  if (error) {
    return (
      <div className="co-stack">
        <ErrorBox message={error} onRetry={() => void load()} />
        <Link to="/company/candidates">Torna all'elenco</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="co-stack" aria-busy="true" aria-label="Caricamento">
        <Skeleton h={110} />
        <Skeleton h={150} />
        <Skeleton h={260} />
      </div>
    );
  }

  const { candidate, session, score, puzzles, metrics, timeline } = data;
  const a = metrics?.anomalies;
  const frac = score && score.max > 0 ? score.total / score.max : 0;
  const solved = puzzles ? puzzles.filter((p) => p.solved).length : null;
  const dev = session?.device;

  const panelProps = (t: TabId) => ({
    role: "tabpanel" as const,
    id: `co-panel-${t}`,
    "aria-labelledby": `co-tab-${t}`,
    hidden: tab !== t,
    className: "co-panel",
  });

  const indicators: { label: string; value: string | null; why?: string }[] = metrics
    ? [
        { label: "Enigmi risolti", value: `${solved ?? 0}/${puzzles?.length ?? 0}` },
        { label: "Precisione", value: metrics.accuracy == null ? null : pct(metrics.accuracy), why: WHY.accuracy },
        { label: "Tentativi medi", value: metrics.avgAttempts == null ? null : num(metrics.avgAttempts), why: WHY.attempts },
        { label: "Aiuti usati", value: `${metrics.hintsUsed}/${metrics.hintsAvailable}` },
        { label: "Velocità rispetto al previsto", value: metrics.speedVsExpected == null ? null : num(metrics.speedVsExpected), why: WHY.speed },
        { label: "Regolarità dei tempi", value: metrics.consistency == null ? null : num(metrics.consistency), why: WHY.consistency },
      ]
    : [];

  const metricCards: { title: string; value: string | null; text: string; why?: string }[] = metrics
    ? [
        { title: "Precisione", value: metrics.accuracy == null ? null : pct(metrics.accuracy), why: WHY.accuracy, text: "Risposte corrette sul totale delle risposte inviate." },
        { title: "Velocità rispetto al previsto", value: metrics.speedVsExpected == null ? null : num(metrics.speedVsExpected), why: WHY.speed, text: "Tempo attivo totale diviso il tempo previsto degli enigmi risolti: 1 è in linea, meno di 1 è più veloce." },
        { title: "Tentativi medi", value: metrics.avgAttempts == null ? null : num(metrics.avgAttempts), why: WHY.attempts, text: "Tentativi medi per ogni enigma aperto." },
        { title: "Aiuti", value: `${metrics.hintsUsed}/${metrics.hintsAvailable}`, text: "Aiuti chiesti sul totale disponibile." },
        { title: "Regolarità dei tempi", value: metrics.consistency == null ? null : num(metrics.consistency), why: WHY.consistency, text: "Da 0 a 1: quanto il tempo per enigma è regolare rispetto al previsto (1 = costante)." },
        { title: "Ordine degli enigmi", value: metrics.puzzleOrder.join(" → ") || "-", text: "Ordine di prima apertura degli enigmi." },
        {
          title: "Esplorazione",
          value: `${metrics.exploration.objectsInteracted}/${metrics.exploration.objectsTotal} oggetti`,
          text: `Oggetti toccati; quota della stanza percorsa: ${pct(metrics.exploration.areaCoverage)}.`,
        },
      ]
    : [];

  return (
    <div className="co-stack">
      {toast.node}

      <section className="co-card co-detail-head" aria-label="Candidato">
        <div className="co-person co-person-lg">
          <CandAvatar name={candidate.name} large />
          <div>
            <h2 className="co-title co-title-sm">{candidate.name}</h2>
            <p className="co-muted">{candidate.email} · {roleName(candidate.role)}</p>
          </div>
          <StatusBadge status={candidate.status} />
        </div>
        <dl className="co-dl co-dl-wrap">
          <dt>Invitato il</dt><dd>{dateTime(candidate.createdAt)}</dd>
          <dt>Iniziato il</dt><dd>{session ? dateTime(session.startedAt) : "-"}</dd>
          <dt>Concluso il</dt><dd>{session?.finishedAt ? dateTime(session.finishedAt) : "-"}</dd>
          <dt>Durata</dt>
          <dd>{session?.durationSec != null ? `${mmss(session.durationSec)} (limite ${mmss(session.timeLimitSec)})` : "-"}</dd>
          <dt>Dispositivo</dt>
          <dd>{dev ? `${dev.class}, schermo ${dev.screenBand}, ${dev.avgFps} fps medi` : "non rilevato"}</dd>
        </dl>
        <div className="co-actions co-noprint">
          <Link to="/company/candidates" className="co-btn co-btn-secondary">Torna all'elenco</Link>
          <button type="button" className="co-btn co-btn-secondary" onClick={() => window.print()}>Stampa</button>
          <button type="button" className="co-btn co-btn-danger" onClick={() => void remove()} disabled={deleting}>
            {deleting ? "Cancello..." : "Cancella tutti i dati"}
          </button>
        </div>
        {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
      </section>

      <div className="co-tabs co-noprint" role="tablist" aria-label="Sezioni del dettaglio">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`co-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`co-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className="co-tab"
            ref={(el) => { tabRefs.current[t.id] = el; }}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div {...panelProps("summary")}>
        <h2 className="co-print-title">Riepilogo</h2>
        {!score && !session && (candidate.status === "invited" || candidate.status === "consented") ? (
          <InviteCard
            id={candidate.id}
            name={candidate.name}
            expiresAt={data.inviteExpiresAt ?? (candidate as { expiresAt?: string }).expiresAt}
            onToast={toast.show}
          />
        ) : !score ? (
          <div className="co-card"><Empty>{session ? "Partita in corso: il punteggio sarà disponibile alla chiusura." : notStarted(candidate.status)}</Empty></div>
        ) : (
          <div className="co-stack">
            <section className="co-card co-score">
              <div>
                <p className="co-caption">Punteggio</p>
                <p className="co-score-big">{score.total}<span> / {score.max}</span></p>
                <p className="co-lead">{Math.round(frac * 100)}% del massimo</p>
                {bench && (
                  <p className="co-caption co-bench">
                    {bench.percentile != null
                      ? `${bench.rank}° su ${bench.n} candidati conclusi${bench.percentile > 0 ? `, meglio del ${bench.percentile}% degli altri` : ""}.`
                      : `Confronto disponibile da ${MIN_BENCHMARK} candidati conclusi.`}{" "}
                    Confronto con i candidati della stessa azienda, non una norma generale.
                  </p>
                )}
              </div>
              <div className="co-skillbars">
                {score.bySkill.map((s) => (
                  <div key={s.skill} className="co-skillrow">
                    <span>{skillName(s.skill)}</span>
                    <Progress value={s.score} max={s.max} label={`Competenza ${skillName(s.skill)}`} />
                    <span className="co-caption">{s.score}/{s.max}</span>
                  </div>
                ))}
              </div>
            </section>
            <div className="co-kpis co-kpis-flex co-kpis-3">
              {indicators.map((k) => (
                <div className="co-kpi co-has-tip" key={k.label} title={KPI_TIP[k.label]}>
                  <div className="co-kpi-value">{k.value ?? <Nd why={k.why} />}</div>
                  <div className="co-kpi-label">{k.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {score && <RoomsPath data={data} />}
        {score && <InsightsCard data={data} />}
        <p className="co-notice co-top" role="note">
          Il punteggio è un supporto alla decisione: decide una persona. Il candidato può chiedere spiegazioni e revisione.
        </p>
      </div>

      <div {...panelProps("puzzles")}>
        <h2 className="co-print-title">Enigmi</h2>
        {!puzzles || puzzles.length === 0 ? (
          <div className="co-card"><Empty>{notStarted(candidate.status)}</Empty></div>
        ) : (
          <section className="co-card">
            {groupByRoom(data, puzzles).map((g) => (
              <div key={g.key} className="co-room-group">
                {g.title && <h3 className="co-h2 co-room-title">{g.title}</h3>}
                <PuzzleTable rows={g.rows} />
              </div>
            ))}
            <div className="co-charts">
              <TimeChart puzzles={puzzles} />
              <AttemptsChart puzzles={puzzles} />
            </div>
          </section>
        )}
      </div>

      <div {...panelProps("metrics")}>
        <h2 className="co-print-title">Metriche</h2>
        {!metrics ? (
          <div className="co-card"><Empty>{notStarted(candidate.status)}</Empty></div>
        ) : (
          <div className="co-stack">
            <p className="co-muted">Descrivono come si è svolto il compito, non la persona.</p>
            <div className="co-grid-cards">
              {metricCards.map((m) => (
                <section className="co-card co-metric co-has-tip" key={m.title} title={m.text}>
                  <p className="co-caption">{m.title}</p>
                  <p className="co-metric-value">{m.value ?? <Nd why={m.why} />}</p>
                  <p className="co-muted">{m.text}</p>
                </section>
              ))}
            </div>
            <section className="co-card co-card-warn">
              <h3 className="co-h2">Anomalie</h3>
              <p>
                {a?.focusLostCount ?? 0} uscite dalla finestra ({Math.round((a?.focusLostMs ?? 0) / 1000)} s in totale),{" "}
                {a?.pasteCount ?? 0} incolla ({a?.pasteChars ?? 0} caratteri).
              </p>
              <p className="co-muted">Da chiarire con il candidato, non escludono nessuno.</p>
            </section>
          </div>
        )}
      </div>

      <div {...panelProps("interview")}>
        <h2 className="co-print-title">Colloquio</h2>
        <InterviewPanel data={data} />
      </div>

      <div {...panelProps("timeline")}>
        <h2 className="co-print-title">Timeline</h2>
        {!timeline ? (
          <div className="co-card"><Empty>{notStarted(candidate.status)}</Empty></div>
        ) : timeline.length === 0 ? (
          <div className="co-card"><Empty>Nessuna tappa registrata.</Empty></div>
        ) : (
          <section className="co-card">
            <ol className="co-vtimeline">
              {timeline.map((e: TimelineEntry, i) => (
                <li key={i}>
                  <span className="co-vt-icon" aria-hidden="true"><Icon name={EVENT_ICON[e.type] ?? "info"} size={16} /></span>
                  <time className="co-vt-time">{mmssMs(e.t)}</time>
                  <span>{describeEvent(e)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <p className="co-caption co-print-only">Stato: {STATUS_LABEL[candidate.status]}. Stampato da Area aziende.</p>
    </div>
  );
}
