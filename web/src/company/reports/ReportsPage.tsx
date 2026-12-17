import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { fraction, isConcluded, rankMap } from "../benchmark";
import { STATUS_LABEL, dateTime, skillName } from "../format";
import type { CandidateDetail, CandidateListItem, CandidateStatus } from "../types";
import { downloadCsv, formatCell, toCsv, type CsvTable } from "./csv";
import "./reports.css";

type Period = "7" | "30" | "all";
type StatusFilter = "all" | CandidateStatus;
type Which = "list" | "detail";

const MAX_DETAILS = 50;
const DAY_MS = 86_400_000;

const iso = (s: string | null) => s ?? "";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
// Solo per l'anteprima: le date ISO diventano leggibili (il CSV resta ISO).
const previewCell = (c: string | number | boolean | null | undefined): string =>
  typeof c === "string" && ISO_DATE.test(c) ? dateTime(c) : formatCell(c);

function listTable(items: CandidateListItem[], all: CandidateListItem[]): CsvTable {
  const ranks = rankMap(all);
  return {
    headers: [
      "Nome", "Email", "Stato", "Creato", "Iniziato", "Concluso", "Durata (s)",
      "Enigmi risolti", "Punteggio", "Massimo", "Percentuale", "Posizione tra i conclusi",
    ],
    rows: items.map((c) => [
      c.name, c.email, STATUS_LABEL[c.status], iso(c.createdAt), iso(c.startedAt), iso(c.finishedAt),
      c.durationSec, c.solvedCount, c.score?.total, c.score?.max,
      c.score && c.score.max > 0 ? Math.round((c.score.total / c.score.max) * 100) : null,
      ranks.get(c.id) ?? null,
    ]),
  };
}

// Solo punteggi e metriche aggregate: nessun evento grezzo, nessuna timeline.
function detailTable(details: CandidateDetail[]): CsvTable {
  const skills: string[] = [];
  const puzzles: { id: string; title: string }[] = [];
  for (const d of details) {
    for (const s of d.score?.bySkill ?? []) if (!skills.includes(s.skill)) skills.push(s.skill);
    for (const p of d.puzzles ?? []) if (!puzzles.some((x) => x.id === p.puzzleId)) puzzles.push({ id: p.puzzleId, title: p.title });
  }
  const headers = ["Nome", "Email", "Stato", "Punteggio", "Massimo"];
  for (const s of skills) headers.push(`${skillName(s)} - punteggio`, `${skillName(s)} - massimo`);
  for (const p of puzzles) {
    headers.push(`${p.title} - risolto`, `${p.title} - tempo (s)`, `${p.title} - tentativi`, `${p.title} - errori`, `${p.title} - aiuti`);
  }
  headers.push("Precisione", "Velocità rispetto al previsto", "Regolarità", "Aiuti usati", "Finestra lasciata (volte)", "Incolla (volte)");

  const rows = details.map((d) => {
    const row: (string | number | boolean | null)[] = [
      d.candidate.name, d.candidate.email, STATUS_LABEL[d.candidate.status], d.score?.total ?? null, d.score?.max ?? null,
    ];
    for (const s of skills) {
      const x = d.score?.bySkill.find((b) => b.skill === s);
      row.push(x?.score ?? null, x?.max ?? null);
    }
    for (const p of puzzles) {
      const x = d.puzzles?.find((r) => r.puzzleId === p.id);
      row.push(x ? x.solved : null, x?.timeMs != null ? Math.round(x.timeMs / 1000) : null, x?.attempts ?? null, x?.wrongAttempts ?? null, x?.hintsUsed ?? null);
    }
    const m = d.metrics;
    row.push(m?.accuracy ?? null, m?.speedVsExpected ?? null, m?.consistency ?? null, m?.hintsUsed ?? null, m?.anomalies.focusLostCount ?? null, m?.anomalies.pasteCount ?? null);
    return row;
  });
  return { headers, rows };
}

export function ReportsPage() {
  const [all, setAll] = useState<CandidateListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [which, setWhich] = useState<Which>("list");
  const [stored, setStored] = useState<{ key: string; data: CandidateDetail[] } | null>(null);
  const [now] = useState(() => Date.now());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    let alive = true;
    api.listCandidates().then(
      (r) => alive && setAll(r.candidates),
      (e: unknown) => alive && setError(e instanceof Error ? e.message : "Errore di caricamento"),
    );
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!all) return [];
    const from = period === "all" ? 0 : now - Number(period) * DAY_MS;
    return all.filter((c) => (status === "all" || c.status === status) && new Date(c.createdAt).getTime() >= from);
  }, [all, period, status, now]);

  const concluded = useMemo(() => filtered.filter(isConcluded), [filtered]);

  // I dettagli caricati valgono solo per i filtri con cui sono stati scaricati.
  const filterKey = `${period}|${status}`;
  const details = stored && stored.key === filterKey ? stored.data : null;

  const listData = useMemo(() => (all ? listTable(filtered, all) : null), [filtered, all]);
  const detailData = useMemo(() => (details ? detailTable(details) : null), [details]);

  const loadDetails = async (): Promise<CandidateDetail[]> => {
    const ids = concluded.slice(0, MAX_DETAILS);
    setTruncated(concluded.length > MAX_DETAILS);
    setProgress({ done: 0, total: ids.length });
    let done = 0;
    try {
      const res = await Promise.all(
        ids.map((c) =>
          api.getCandidate(c.id).then((d) => {
            done += 1;
            setProgress({ done, total: ids.length });
            return d;
          }),
        ),
      );
      setStored({ key: filterKey, data: res });
      return res;
    } finally {
      setProgress(null);
    }
  };

  const stamp = new Date().toISOString().slice(0, 10);

  const exportList = () => {
    if (listData) downloadCsv(`candidati-${stamp}.csv`, toCsv(listData));
  };

  const exportDetail = async () => {
    setError(null);
    try {
      const res = details ?? (await loadDetails());
      setWhich("detail");
      downloadCsv(`risultati-dettagliati-${stamp}.csv`, toCsv(detailTable(res)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di caricamento dei dettagli");
    }
  };

  const preview = which === "detail" ? detailData : listData;
  const sortedConcluded = [...concluded].sort((a, b) => fraction(b) - fraction(a));
  const busy = progress !== null;

  return (
    <div className="co-rep">
      <p className="co-rep-sub">Esporta i risultati dei candidati in CSV, apribile con Excel.</p>

      <div className="co-rep-card">
        <div className="co-rep-filters">
          <label className="co-rep-field">
            Periodo (data di invito)
            <select value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              <option value="7">Ultimi 7 giorni</option>
              <option value="30">Ultimi 30 giorni</option>
              <option value="all">Tutto</option>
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
        </div>
        <div className="co-rep-progress">
          {all ? `${filtered.length} candidati selezionati, ${concluded.length} conclusi.` : error ? "" : "Caricamento..."}
        </div>
        <div className="co-rep-actions">
          <button className="co-rep-btn" type="button" disabled={!all || busy} onClick={exportList}>
            Esporta elenco candidati
          </button>
          <button className="co-rep-btn" type="button" disabled={!all || busy || concluded.length === 0} onClick={() => void exportDetail()}>
            Esporta risultati dettagliati
          </button>
          <button className="co-rep-btn co-rep-btn-ghost" type="button" disabled={!all || concluded.length === 0} onClick={() => window.print()}>
            Stampa riepilogo
          </button>
        </div>
        {progress && <div className="co-rep-progress">Caricamento dettagli: {progress.done} di {progress.total}</div>}
        {truncated && <div className="co-rep-progress">I risultati dettagliati includono al massimo {MAX_DETAILS} candidati.</div>}
        {error && <div className="co-rep-error" role="alert">{error}</div>}
      </div>

      <div className="co-rep-card">
        <div className="co-rep-tabs">
          <button type="button" className={`co-rep-btn${which === "list" ? "" : " co-rep-btn-ghost"}`} onClick={() => setWhich("list")}>
            Anteprima elenco
          </button>
          <button
            type="button"
            className={`co-rep-btn${which === "detail" ? "" : " co-rep-btn-ghost"}`}
            disabled={busy || concluded.length === 0}
            onClick={() => {
              setError(null);
              setWhich("detail");
              if (!details) loadDetails().catch((e: unknown) => setError(e instanceof Error ? e.message : "Errore di caricamento dei dettagli"));
            }}
          >
            Anteprima risultati dettagliati
          </button>
        </div>
        {preview && preview.rows.length > 0 ? (
          <div className="co-rep-tablewrap">
            <table className="co-rep-table">
              <thead>
                <tr>{preview.headers.map((h) => <th key={h}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 10).map((r, i) => (
                  <tr key={i}>{r.map((c, j) => <td key={j}>{previewCell(c)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="co-rep-note">{busy ? "Caricamento..." : "Nessun dato per i filtri scelti."}</p>
        )}
        {preview && preview.rows.length > 10 && <p className="co-rep-note">Prime 10 righe di {preview.rows.length}.</p>}
      </div>

      <div className="co-rep-card co-rep-note">
        <p>I file contengono dati personali (nome ed email): conservali solo per il tempo necessario alla selezione e non condividerli fuori dall'azienda.</p>
        <p>Il punteggio è un supporto alla decisione: decide una persona.</p>
        <p>Nell&apos;anteprima le date sono scritte in formato italiano; nel file CSV restano in formato ISO (aaaa-mm-ggThh:mm:ss), più adatto a Excel e ai programmi di analisi.</p>
      </div>

      <div className="co-rep-print">
        <h2>Riepilogo candidati conclusi</h2>
        <p>Generato il {dateTime(new Date().toISOString())}. Il punteggio è un supporto alla decisione: decide una persona.</p>
        <table>
          <thead>
            <tr><th>#</th><th>Nome</th><th>Email</th><th>Punteggio</th><th>Percentuale</th><th>Durata (s)</th></tr>
          </thead>
          <tbody>
            {sortedConcluded.map((c, i) => (
              <tr key={c.id}>
                <td>{i + 1}</td><td>{c.name}</td><td>{c.email}</td>
                <td>{c.score.total} / {c.score.max}</td>
                <td>{Math.round(fraction(c) * 100)}%</td>
                <td>{c.durationSec ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
