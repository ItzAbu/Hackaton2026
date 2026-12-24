// Grafici SVG dell'amministrazione (nessuna dipendenza). Le classi co-axis, co-grid ecc. sono quelle del sito.
import { useId } from "react";
import type { SeriesPoint } from "./api";
import { fInt, fShortDay } from "./fmt";

const W = 640;
const H = 260;
const M = { l: 40, r: 12, t: 14, b: 32 };

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

interface Line {
  key: keyof Omit<SeriesPoint, "date">;
  name: string;
  color: string;
}

const LINES: Line[] = [
  { key: "invites", name: "Inviti", color: "#0b1f4d" },
  { key: "started", name: "Iniziate", color: "#1565c0" },
  { key: "completed", name: "Completate", color: "#1c7a5c" },
  { key: "companies", name: "Nuove aziende", color: "#9a5b00" },
];

// Andamento giornaliero: una linea per serie, con tabella di sintesi per i lettori di schermo.
export function SeriesChart({ series, title, withCompanies = true }: { series: SeriesPoint[]; title: string; withCompanies?: boolean }) {
  const id = useId();
  const lines = withCompanies ? LINES : LINES.filter((l) => l.key !== "companies");
  const n = series.length;
  if (n === 0) return <p className="co-caption">Nessun dato nel periodo.</p>;
  const max = niceMax(Math.max(0, ...series.flatMap((p) => lines.map((l) => p[l.key]))));
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const x = (i: number) => M.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => M.t + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * max * 100) / 100);
  const every = Math.max(1, Math.ceil(n / 7));
  const totals = lines.map((l) => `${l.name}: ${fInt(series.reduce((a, p) => a + p[l.key], 0))}`).join(", ");

  return (
    <figure className="co-chart ad-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{`Totali nel periodo, ${totals}.`}</desc>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className="co-grid" />
            <text x={M.l - 6} y={y(t) + 4} textAnchor="end" className="co-axis">{fInt(t)}</text>
          </g>
        ))}
        <line x1={M.l} x2={M.l} y1={M.t} y2={M.t + ih} className="co-axisline" />
        <line x1={M.l} x2={W - M.r} y1={M.t + ih} y2={M.t + ih} className="co-axisline" />
        {series.map((p, i) =>
          i % every === 0 || i === n - 1 ? (
            <text key={p.date} x={x(i)} y={H - 10} textAnchor="middle" className="co-axis">{fShortDay(p.date)}</text>
          ) : null,
        )}
        {lines.map((l) => (
          <g key={l.key}>
            <polyline
              fill="none"
              stroke={l.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={series.map((p, i) => `${x(i)},${y(p[l.key])}`).join(" ")}
            />
            {n <= 40 &&
              series.map((p, i) => (
                <circle key={p.date} cx={x(i)} cy={y(p[l.key])} r={3} fill={l.color}>
                  <title>{`${fShortDay(p.date)}, ${l.name}: ${p[l.key]}`}</title>
                </circle>
              ))}
          </g>
        ))}
      </svg>
      <figcaption>
        <strong>{title}</strong>
        <span className="co-legend">
          {lines.map((l) => (
            <span key={l.key}><i style={{ background: l.color }} /> {l.name}</span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

// Barre orizzontali con etichetta e valore, accessibili come elenco.
export function HBars({ rows, label }: { rows: { label: string; value: number; hint?: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="ad-hbars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label}>
          <span className="ad-hbar-label">{r.label}</span>
          <span className="ad-hbar-track" aria-hidden="true">
            <span className="ad-hbar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="ad-hbar-value">{fInt(r.value)}{r.hint ? <small> {r.hint}</small> : null}</span>
        </li>
      ))}
    </ul>
  );
}

// Stelle: testo accessibile "4 su 5", stelle solo decorative.
export function Stars({ value }: { value: number }) {
  return (
    <span className="ad-stars">
      <span aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={i <= value ? "ad-star-on" : "ad-star-off"}>★</span>
        ))}
      </span>
      <span className="co-sr">{value} su 5</span>
    </span>
  );
}
