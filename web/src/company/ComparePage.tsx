import { useCallback, useEffect, useMemo, useState } from "react";
import { setFlag } from "./localstore";
import { api } from "./api";
import { STATUS_LABEL, mmss, pct } from "./format";
import { Link } from "./router";
import type { CandidateDetail } from "./types";
import { ErrorBox, Skeleton, StatusBadge } from "./ui";

const COLORS = ["#4e8fe8", "#e0903a", "#4fbf8a", "#c27ad9"];
const MARKS = ["A", "B", "C", "D"];

function readIds(): string[] {
  const raw = new URLSearchParams(location.search).get("ids") ?? "";
  return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 4);
}

function SkillGroupChart({ details }: { details: CandidateDetail[] }) {
  const skills = [...new Set(details.flatMap((d) => d.score?.bySkill.map((s) => s.skill) ?? []))];
  if (skills.length === 0) return <p className="co-muted">Nessun punteggio per competenza disponibile.</p>;
  const W = 560, H = 260, m = { l: 36, r: 8, t: 16, b: 40 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const slot = iw / skills.length;
  const bw = (slot * 0.8) / details.length;
  const frac = (d: CandidateDetail, sk: string): number | null => {
    const s = d.score?.bySkill.find((x) => x.skill === sk);
    return s && s.max > 0 ? s.score / s.max : null;
  };
  return (
    <figure className="co-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="co-cmp-t" className="co-svg">
        <title id="co-cmp-t">Punteggio per competenza, un gruppo di barre per competenza e una barra per candidato</title>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={m.l} x2={W - m.r} y1={m.t + ih - f * ih} y2={m.t + ih - f * ih} className="co-grid" />
            <text x={m.l - 6} y={m.t + ih - f * ih + 4} textAnchor="end" className="co-axis">{Math.round(f * 100)}%</text>
          </g>
        ))}
        {skills.map((sk, i) => (
          <g key={sk}>
            {details.map((d, k) => {
              const f = frac(d, sk);
              const h = (f ?? 0) * ih;
              const x = m.l + i * slot + slot * 0.1 + k * bw;
              return (
                <g key={d.candidate.id}>
                  <rect x={x} y={m.t + ih - h} width={bw - 2} height={h} rx={2} fill={COLORS[k]}>
                    <title>{`${d.candidate.name}, ${sk}: ${f == null ? "-" : Math.round(f * 100) + "%"}`}</title>
                  </rect>
                  <text x={x + (bw - 2) / 2} y={m.t + ih - h - 3} textAnchor="middle" className="co-axis">
                    {MARKS[k]}
                  </text>
                </g>
              );
            })}
            <text x={m.l + i * slot + slot / 2} y={H - 18} textAnchor="middle" className="co-axis">{sk}</text>
          </g>
        ))}
        <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} className="co-axisline" />
      </svg>
      <figcaption>
        <strong>Punteggio per competenza</strong>
        <span className="co-legend">
          {details.map((d, k) => (
            <span key={d.candidate.id}>
              <i style={{ background: COLORS[k] }} /> <strong>{MARKS[k]}</strong> {d.candidate.name}
            </span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

type Row = { label: string; values: (string | null)[]; best?: number[] };

// Indici dei valori migliori (minimo o massimo); vuoto se tutti uguali o mancanti.
function bestOf(nums: (number | null)[], dir: "max" | "min"): number[] {
  const ok = nums.filter((n): n is number => n != null);
  if (ok.length < 2) return [];
  const t = dir === "max" ? Math.max(...ok) : Math.min(...ok);
  if (ok.every((n) => n === t)) return [];
  return nums.map((n, i) => (n === t ? i : -1)).filter((i) => i >= 0);
}

export function ComparePage() {
  useEffect(() => { setFlag("compare"); }, []);
  const ids = useMemo(() => readIds(), []);
  const [details, setDetails] = useState<CandidateDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setDetails(null);
    try {
      const res = await Promise.allSettled(ids.map((id) => api.getCandidate(id)));
      const ok = res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (ok.length === 0 && res.length > 0) {
        const first = res.find((r) => r.status === "rejected") as PromiseRejectedResult;
        throw first.reason;
      }
      setDetails(ok);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore imprevisto.");
    }
  }, [ids]);

  useEffect(() => {
    if (ids.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [ids, load]);

  const rows = useMemo<Row[]>(() => {
    if (!details) return [];
    const sc = (d: CandidateDetail) => (d.score && d.score.max > 0 ? d.score.total / d.score.max : null);
    const skills = [...new Set(details.flatMap((d) => d.score?.bySkill.map((s) => s.skill) ?? []))];
    const out: Row[] = [];
    out.push({
      label: "Punteggio totale",
      values: details.map((d) => (d.score ? `${d.score.total}/${d.score.max} (${Math.round((sc(d) ?? 0) * 100)}%)` : null)),
      best: bestOf(details.map(sc), "max"),
    });
    for (const sk of skills) {
      const f = details.map((d) => {
        const s = d.score?.bySkill.find((x) => x.skill === sk);
        return s && s.max > 0 ? s.score / s.max : null;
      });
      out.push({ label: `Competenza: ${sk}`, values: f.map((x) => (x == null ? null : pct(x))), best: bestOf(f, "max") });
    }
    const solved = details.map((d) => (d.puzzles ? d.puzzles.filter((p) => p.solved).length : null));
    out.push({
      label: "Enigmi risolti",
      values: details.map((d, i) => (solved[i] == null ? null : `${solved[i]}/${d.puzzles?.length ?? 0}`)),
      best: bestOf(solved, "max"),
    });
    const dur = details.map((d) => d.session?.durationSec ?? null);
    out.push({ label: "Durata", values: dur.map((x) => (x == null ? null : mmss(x))), best: bestOf(dur, "min") });
    const acc = details.map((d) => d.metrics?.accuracy ?? null);
    out.push({ label: "Precisione", values: acc.map((x) => (x == null ? null : pct(x))), best: bestOf(acc, "max") });
    const hints = details.map((d) => d.metrics?.hintsUsed ?? null);
    out.push({
      label: "Aiuti usati",
      values: details.map((d) => (d.metrics ? `${d.metrics.hintsUsed}/${d.metrics.hintsAvailable}` : null)),
      best: bestOf(hints, "min"),
    });
    const anom = details.map((d) =>
      d.metrics ? d.metrics.anomalies.focusLostCount + d.metrics.anomalies.pasteCount : null,
    );
    out.push({
      label: "Anomalie (finestra lasciata, incolla)",
      values: details.map((d) =>
        d.metrics ? `${d.metrics.anomalies.focusLostCount} + ${d.metrics.anomalies.pasteCount}` : null,
      ),
      best: bestOf(anom, "min"),
    });
    return out;
  }, [details]);

  if (ids.length === 0) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Nessun candidato da confrontare</h2>
        <p className="co-lead">
          Apri l'elenco dei candidati, spunta da 2 a 4 candidati conclusi con la casella a inizio riga e premi "Confronta".
        </p>
        <Link to="/company/candidates" className="co-btn co-btn-primary">Vai ai candidati</Link>
      </div>
    );
  }
  if (error) return <ErrorBox message={error} onRetry={() => void load()} />;
  if (!details) {
    return (
      <div className="co-stack" aria-busy="true" aria-label="Caricamento">
        <Skeleton h={120} /><Skeleton h={260} />
      </div>
    );
  }
  if (details.length < 2) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Servono almeno 2 candidati</h2>
        <p className="co-lead">I candidati indicati non sono validi o non sono più disponibili. Selezionali di nuovo dall'elenco.</p>
        <Link to="/company/candidates" className="co-btn co-btn-primary">Vai ai candidati</Link>
      </div>
    );
  }

  return (
    <div className="co-stack">
      <p className="co-notice" role="note">Il confronto aiuta a preparare i colloqui: la decisione resta a una persona.</p>

      <section className="co-card" aria-labelledby="co-h-cmp">
        <h2 className="co-h2" id="co-h-cmp">Confronto fianco a fianco</h2>
        <div className="co-scroll" tabIndex={0} role="region" aria-label="Tabella di confronto, scorri in orizzontale">
          <table className="co-table co-cmp">
            <thead>
              <tr>
                <th scope="col">Voce</th>
                {details.map((d, k) => (
                  <th scope="col" key={d.candidate.id}>
                    <span className="co-cmp-mark" style={{ background: COLORS[k] }} aria-hidden="true">{MARKS[k]}</span>{" "}
                    <Link to={`/company/candidates/${d.candidate.id}`}>{d.candidate.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Stato</th>
                {details.map((d) => (
                  <td key={d.candidate.id}>
                    <StatusBadge status={d.candidate.status} />
                    <span className="co-sr"> {STATUS_LABEL[d.candidate.status]}</span>
                  </td>
                ))}
              </tr>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {r.values.map((v, i) => {
                    const best = r.best?.includes(i);
                    return (
                      <td key={details[i].candidate.id} className={best ? "co-best" : undefined}>
                        {v ?? "-"}
                        {best && <span className="co-sr"> (valore migliore)</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="co-caption">Il valore migliore di ogni riga è in grassetto con un segno a sinistra. Durata, aiuti e anomalie: meno è meglio. Anomalie = finestra lasciata + incolla.</p>
      </section>

      <section className="co-card" aria-labelledby="co-h-cmpchart">
        <h2 className="co-h2" id="co-h-cmpchart">Punteggio per competenza</h2>
        <SkillGroupChart details={details} />
      </section>

      <Link to="/company/candidates" className="co-btn co-btn-secondary">Torna all'elenco</Link>
    </div>
  );
}
