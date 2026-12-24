import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { api } from "./api";
import { MIN_BENCHMARK, percentileOf, type Benchmark } from "./benchmark";
import { AttemptsChart, TimeChart } from "./charts";
import { gameName } from "./customGames";
import { STATUS_LABEL, dateTime, mmss, mmssMs, num, pct, skillName } from "./format";
import { setPageTitle } from "./pagetitle";
import { Link, navigate } from "./router";
import type { CandidateDetail, PuzzleResult, TimelineEntry } from "./types";
import { FactsCard, InsightsCard, InterviewPanel, RoomsPath } from "./DetailExtras";
import { earlyExit, eventText, totalPuzzles } from "./detail-facts";
import { listPath } from "./listUrl";
import { ScoreExplanation } from "./ScoreExplanation";
import { detailRoomTitle } from "./rooms";
import { SKILLS_NOTE } from "./scoreReasons";
import { InviteCard } from "./InviteCard";
import { clearNotes, markSeen, setFlag } from "./localstore";
import { ErrorBox, Loader, OwnRoomsNote, Progress, StatusBadge, useToast } from "./ui";

type TabId = "summary" | "puzzles" | "metrics" | "interview" | "timeline";
const TABS: { id: TabId; label: string }[] = [
  { id: "summary", label: "Riepilogo" },
  { id: "puzzles", label: "Enigmi" },
  { id: "metrics", label: "Metriche" },
  { id: "interview", label: "Colloquio" },
  { id: "timeline", label: "Timeline" },
];

/** Segno sulla linea della timeline: tacca per le stanze, pieno se risolto, vuoto e grande se sbagliato. */
const eventMark = (e: TimelineEntry) =>
  /^room_/.test(e.type) ? "co-vt-room" : e.type === "answer_submit" ? (e.correct ? "co-vt-ok" : "co-vt-err") : undefined;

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
  return <p className="co-muted">{children}</p>;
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
    const i = data.rooms?.findIndex((r) => r.id === k) ?? -1;
    const room = data.rooms?.[i];
    const level = room?.level ?? rows[0].level;
    return { key: k || "other", i, title: `Livello ${level}, ${room?.title ?? detailRoomTitle(data, level)}`, rows };
  });
  out.sort((a, b) => a.i - b.i);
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

  // Risultato aperto: nell'elenco non è più "nuovo"
  useEffect(() => {
    if (data?.score) markSeen(data.candidate.id);
  }, [data]);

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
    if (!window.confirm(`Cancellare definitivamente tutti i dati di ${data?.candidate.name} (${data?.candidate.email})? L'operazione non si può annullare.`)) return;
    setDeleting(true);
    setActionError(null);
    try {
      await api.deleteCandidate(id);
      clearNotes(id);
      navigate(listPath());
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
        <Link to={listPath()}>Torna all'elenco</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <Loader />
    );
  }

  const { candidate, session, score, puzzles, metrics, timeline } = data;
  const frac = score && score.max > 0 ? score.total / score.max : 0;
  const solved = puzzles ? puzzles.filter((p) => p.solved).length : null;
  const early = earlyExit(data);

  const panelProps = (t: TabId) => ({
    role: "tabpanel" as const,
    id: `co-panel-${t}`,
    "aria-labelledby": `co-tab-${t}`,
    hidden: tab !== t,
    className: "co-panel",
  });

  const indicators: { label: string; value: string | null; why?: string }[] = metrics
    ? [
        { label: "Enigmi risolti", value: `${solved ?? 0}/${totalPuzzles(data)}` },
        { label: "Precisione", value: metrics.accuracy == null ? null : pct(metrics.accuracy), why: WHY.accuracy },
        { label: "Tentativi medi", value: metrics.avgAttempts == null ? null : num(metrics.avgAttempts), why: WHY.attempts },
        { label: "Aiuti usati", value: `${metrics.hintsUsed}/${metrics.hintsAvailable}` },
        { label: "Velocità rispetto al previsto", value: metrics.speedVsExpected == null ? null : num(metrics.speedVsExpected), why: WHY.speed },
        { label: "Regolarità dei tempi", value: metrics.consistency == null ? null : num(metrics.consistency), why: WHY.consistency },
      ]
    : [];

  const facts = session?.startedAt ? (
    <FactsCard data={data} indicators={indicators.map((k) => ({ label: k.label, value: k.value ?? "n.d.", tip: k.value == null ? k.why : KPI_TIP[k.label] }))} />
  ) : null;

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
    <div className="co-stack co-detail">
      {toast.node}

      <section className="co-detail-head" aria-label="Candidato">
        <div>
          <p>{candidate.email}, {gameName(candidate)}. {early ? <strong>{early}</strong> : <StatusBadge status={candidate.status} />}</p>
          <p>
            Invitato il {dateTime(candidate.createdAt)}
            {session?.startedAt && <>. Iniziato il {dateTime(session.startedAt)}</>}
            {session?.finishedAt && <>. Concluso il {dateTime(session.finishedAt)}</>}
            {session?.durationSec != null && <>. Durata {mmss(session.durationSec)} (limite {mmss(session.timeLimitSec)})</>}.
          </p>
        </div>
        <div className="co-actions co-noprint">
          <Link to={listPath()} className="co-btn co-btn-secondary">Torna all'elenco</Link>
          <button type="button" className="co-btn co-btn-secondary" onClick={() => window.print()}>Stampa</button>
          <button type="button" className="co-btn co-btn-danger" onClick={() => void remove()} disabled={deleting}>
            {deleting ? "Cancello..." : "Cancella tutti i dati"}
          </button>
        </div>
        {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
      </section>

      <OwnRoomsNote rooms={data.rooms?.length ? data.rooms : (candidate.customGame?.rooms ?? [])} />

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
            inviteUrl={candidate.inviteUrl}
            onToast={toast.show}
          />
        ) : !score ? (
          <Empty>{session ? "Partita in corso: il punteggio sarà disponibile alla chiusura." : notStarted(candidate.status)}</Empty>
        ) : (
          <>
            <RoomsPath data={data} />
            <div className="co-cols">
              <section aria-labelledby="co-h-score">
                <h2 className="co-h2" id="co-h-score">Punteggio</h2>
                <p className="co-score-big">{score.total}<span> / {score.max}</span></p>
                <p>
                  {Math.round(frac * 100)}% del massimo.{" "}
                  {bench && <>
                    {bench.percentile != null
                      ? `${bench.rank}° su ${bench.n} candidati conclusi${bench.percentile > 0 ? `, meglio del ${bench.percentile}% degli altri` : ""}.`
                      : `Confronto disponibile da ${MIN_BENCHMARK} candidati conclusi.`}{" "}
                    Confronto con i candidati della stessa azienda, non una norma generale.
                  </>}
                </p>
                <div className="co-skillbars">
                {score.bySkill.map((s) => (
                  <div key={s.skill} className="co-skillrow">
                    <span>{skillName(s.skill)}</span>
                    <Progress value={s.score} max={s.max} label={`Competenza ${skillName(s.skill)}`} />
                    <span>{s.score}/{s.max}</span>
                  </div>
                ))}
                </div>
                <p className="co-caption">{SKILLS_NOTE}</p>
                <InsightsCard data={data} />
              </section>
              {facts}
            </div>
          </>
        )}
        {!score && facts}
        {session && <ScoreExplanation data={data} />}
        <p className="co-notice" role="note">
          Il punteggio è un supporto alla decisione: decide una persona. Il candidato può chiedere spiegazioni e revisione.
        </p>
      </div>

      <div {...panelProps("puzzles")}>
        <h2 className="co-print-title">Enigmi</h2>
        {!puzzles || puzzles.length === 0 ? (
          <Empty>{notStarted(candidate.status)}</Empty>
        ) : (
          <>
          <section className="co-card">
            {groupByRoom(data, puzzles).map((g) => (
              <div key={g.key} className="co-room-group">
                {g.title && <h2 className="co-room-title">{g.title}</h2>}
                <PuzzleTable rows={g.rows} />
              </div>
            ))}
          </section>
          <div className="co-charts">
            <TimeChart puzzles={puzzles} />
            <AttemptsChart puzzles={puzzles} />
          </div>
          </>
        )}
      </div>

      <div {...panelProps("metrics")}>
        <h2 className="co-print-title">Metriche</h2>
        {!metrics ? (
          <Empty>{notStarted(candidate.status)}</Empty>
        ) : (
          <div>
            <p className="co-muted">Descrivono come si è svolto il compito, non la persona.</p>
            <dl className="co-metrics">
              {metricCards.map((m) => (
                <div className="co-metric" key={m.title}>
                  <dt>{m.title}</dt>
                  <dd className="co-metric-value">{m.value ?? <Nd why={m.why} />}</dd>
                  <dd className="co-muted">{m.text}</dd>
                </div>
              ))}
            </dl>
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
          <Empty>{notStarted(candidate.status)}</Empty>
        ) : timeline.length === 0 ? (
          <Empty>Nessuna tappa registrata.</Empty>
        ) : (
          <section className="co-card">
            <ol className="co-vtimeline">
              {timeline.map((e: TimelineEntry, i) => (
                <li key={i} className={eventMark(e)}>
                  <time className="co-vt-time">{mmssMs(e.t)}</time>
                  <span>{eventText(e)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <p className="co-caption co-print-only">Stato: {early ?? STATUS_LABEL[candidate.status]}. Stampato da Area aziende.</p>
    </div>
  );
}
