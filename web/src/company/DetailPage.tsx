import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { api } from "./api";
import { MIN_BENCHMARK, positions, type Position } from "./benchmark";
import { AttemptsChart, TimeChart } from "./charts";
import { gameName } from "./customGames";
import { LIST_STATUS_LABEL, dateTime, listStatus, mmss, mmssMs, num, skillName } from "./format";
import { setPageTitle } from "./pagetitle";
import { Link, navigate } from "./router";
import { useAccess } from "./team";
import type { CandidateDetail, PuzzleResult, TimelineEntry } from "./types";
import { FactsCard, InsightsCard, InterviewPanel, RoomsPath, SkillBars, type Indicator } from "./DetailExtras";
import { accuracyText, earlyExit, eventText, totalPuzzles } from "./detail-facts";
import { LIST_PATH, listPath } from "./listUrl";
import { ScoreExplanation } from "./ScoreExplanation";
import { detailRoomTitle } from "./rooms";
import { SKILLS_NOTE } from "./scoreReasons";
import { InviteCard } from "./InviteCard";
import { AccessLog, DecisionPanel, RequestsCard } from "./DecisionPanel";
import { ExtraTimeCard } from "./ExtraTime";
import { OUTCOME_LABEL, extraTimeText } from "./followUp";
import { clearNotes, markSeen, setFlag } from "./localstore";
import { ErrorBox, Loader, OwnRoomsNote, StatusBadge, useToast } from "./ui";

type TabId = "summary" | "puzzles" | "interview" | "decision" | "timeline";
const ALL_TABS: { id: TabId; label: string }[] = [
  { id: "summary", label: "Riepilogo" },
  { id: "puzzles", label: "Enigmi" },
  { id: "interview", label: "Colloquio" },
  { id: "decision", label: "Decisione" },
  { id: "timeline", label: "Timeline" },
];

/** Segno sulla linea della timeline: tacca per le stanze, pieno se risolto, vuoto e grande se sbagliato. */
const eventMark = (e: TimelineEntry) =>
  /^room_/.test(e.type) ? "co-vt-room" : e.type === "answer_submit" ? (e.correct ? "co-vt-ok" : "co-vt-err") : undefined;

function Empty({ children }: { children: string }) {
  return <p className="co-muted">{children}</p>;
}

/** `all`: il numero accanto al titolo è quello dei grafici. */
function PuzzleTable({ rows, all }: { rows: PuzzleResult[]; all: PuzzleResult[] }) {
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
              <td>{all.indexOf(p) + 1}. {p.title}</td>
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
  const { edit, own } = useAccess();
  const [data, setData] = useState<CandidateDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("summary");
  const [deleting, setDeleting] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  /** null: troppo pochi candidati per una classifica. */
  const [ranking, setRanking] = useState<Position | null | undefined>();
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

  // un server precedente alla versione 4 non manda la decisione: la scheda non c'è
  const v4 = data?.candidate.decision !== undefined;
  const TABS = v4 ? ALL_TABS : ALL_TABS.filter((t) => t.id !== "decision");
  const patch = (c: Partial<CandidateDetail["candidate"]>) => setData((d) => d && { ...d, candidate: { ...d.candidate, ...c } });

  const candName = data?.candidate.name;
  useEffect(() => {
    if (!candName) return;
    setPageTitle(window.location.pathname, candName);
    return () => setPageTitle(window.location.pathname, null);
  }, [candName]);

  useEffect(() => {
    let live = true;
    api.listCandidates().then(
      (r) => { if (live) setRanking(positions(r.candidates).get(id) ?? null); },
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

  const indicators: Indicator[] = metrics
    ? [
        { label: "Enigmi risolti", value: `${solved ?? 0}/${totalPuzzles(data)}`, tip: "Enigmi risolti sul totale della partita." },
        { label: "Precisione", value: accuracyText(data) ?? "nessuna risposta inviata", tip: "Risposte corrette sul totale delle risposte inviate." },
        { label: "Tentativi medi", value: metrics.avgAttempts == null ? "nessun enigma aperto" : num(metrics.avgAttempts), tip: "Tentativi medi per ogni enigma aperto." },
        { label: "Aiuti usati", value: `${metrics.hintsUsed}/${metrics.hintsAvailable}`, tip: "Aiuti chiesti sul totale disponibile." },
      ]
    : [];

  const facts = session?.startedAt ? (
    <FactsCard data={data} indicators={indicators} />
  ) : null;

  return (
    <div className="co-stack co-detail">
      {toast.node}

      <section className="co-detail-head" aria-label="Candidato">
        <div>
          <p>{candidate.email}, {gameName(candidate)}. {early ? <strong>{early}</strong> : <StatusBadge status={candidate.status} inviteExpiresAt={data.inviteExpiresAt} />}</p>
          <p>
            Invitato il {dateTime(candidate.createdAt)}
            {session?.startedAt && <>. Iniziato il {dateTime(session.startedAt)}</>}
            {session?.finishedAt && <>. Concluso il {dateTime(session.finishedAt)}</>}
            {session?.durationSec != null && <>. Durata {mmss(session.durationSec)} (limite {mmss(session.timeLimitSec)})</>}.
          </p>
          {candidate.position && <p>Posizione: <Link to={`${LIST_PATH}?posizione=${candidate.position.id}`}>{candidate.position.title}</Link></p>}
          {candidate.decision && <p>Decisione dell'azienda: <strong>{OUTCOME_LABEL[candidate.decision.outcome]}</strong></p>}
        </div>
        <div className="co-actions co-noprint">
          <Link to={listPath()} className="co-btn co-btn-secondary">Torna all'elenco</Link>
          <button type="button" className="co-btn co-btn-secondary" onClick={() => window.print()}>Stampa</button>
          {own && (
            <button type="button" className="co-btn co-btn-danger" onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Cancello..." : "Cancella tutti i dati"}
            </button>
          )}
        </div>
        {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
      </section>

      <RequestsCard
        candidate={candidate}
        deleting={deleting}
        onDelete={() => void remove()}
        onClosed={(r) => patch({ requests: candidate.requests?.map((x) => (x.kind === r.kind && x.status === "open" ? r : x)) })}
      />

      {session?.closedOutside && (
        <p className="co-notice" role="note">
          Chiusa dal gioco: il candidato è rimasto fuori dallo schermo intero per 30 secondi. Può essere stato un incidente: puoi invitarlo di nuovo.
        </p>
      )}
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
        {!edit && !session?.startedAt ? (
          <Empty>Il candidato non ha ancora iniziato. Il link d'invito lo vede solo chi può invitare.</Empty>
        ) : !score && !session?.startedAt && (candidate.status === "invited" || candidate.status === "consented") ? (
          <>
          <InviteCard
            key={candidate.extraTimePct}
            id={candidate.id}
            name={candidate.name}
            expiresAt={data.inviteExpiresAt ?? (candidate as { expiresAt?: string }).expiresAt}
            inviteUrl={candidate.inviteUrl}
            onToast={toast.show}
            onRenewed={(c) => setData((d) => d && { ...d, inviteExpiresAt: c.expiresAt, candidate: { ...d.candidate, inviteUrl: c.inviteUrl } })}
          />
          {candidate.extraTimePct !== undefined && (
            <ExtraTimeCard
              id={candidate.id}
              value={candidate.extraTimePct}
              onSaved={(v) => { patch({ extraTimePct: v }); toast.show("Tempo della prova aggiornato."); }}
            />
          )}
          </>
        ) : !score ? (
          <Empty>{session ? "Partita in corso: il punteggio sarà disponibile alla chiusura." : notStarted(candidate.status)}</Empty>
        ) : (
          <>
            <RoomsPath data={data} />
            <div className="co-cols">
              <section aria-labelledby="co-h-score">
                <h2 className="co-h2" id="co-h-score">Punteggio</h2>
                <p className="co-score-big">{score.total}<span> / {score.max}</span></p>
                {extraTimeText(candidate.extraTimePct) && <p><strong>{extraTimeText(candidate.extraTimePct)}</strong>: il punteggio si calcola allo stesso modo.</p>}
                <p>
                  {Math.round(frac * 100)}% del massimo.{" "}
                  {ranking && `${ranking.rank}° su ${ranking.n} candidati che hanno concluso lo stesso gioco. È un confronto dentro la tua azienda, non una norma generale.`}
                  {ranking === null && `La classifica compare quando almeno ${MIN_BENCHMARK} candidati hanno concluso lo stesso gioco.`}
                </p>
                <SkillBars data={data} />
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
                <PuzzleTable rows={g.rows} all={puzzles} />
              </div>
            ))}
          </section>
          <div className="co-charts">
            <TimeChart puzzles={puzzles} />
            <AttemptsChart puzzles={puzzles} />
          </div>
          <p className="co-caption">I numeri sotto le barre sono quelli degli enigmi nella tabella.</p>
          </>
        )}
      </div>

      <div {...panelProps("interview")}>
        <h2 className="co-print-title">Colloquio</h2>
        <InterviewPanel data={data} />
      </div>

      {v4 && (
        <div {...panelProps("decision")}>
          <h2 className="co-print-title">Decisione</h2>
          <DecisionPanel candidate={candidate} onChange={(decision) => patch({ decision })} />
        </div>
      )}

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
                  <span>{eventText(e, data)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      {v4 && edit && <AccessLog id={candidate.id} />}
      <p className="co-caption co-print-only">Stato: {early ?? LIST_STATUS_LABEL[listStatus({ status: candidate.status, inviteExpiresAt: data.inviteExpiresAt })]}. Stampato da Area aziende.</p>
    </div>
  );
}
