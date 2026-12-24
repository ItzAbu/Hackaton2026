// Grafici SVG scritti a mano (nessuna dipendenza).
import type { PuzzleResult } from "./types";

const W = 560;
const H = 260;
const M = { l: 44, r: 12, t: 16, b: 36 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

interface Series {
  name: string;
  color: string;
  values: number[];
}

function BarChart({
  title,
  names,
  series,
  stacked,
  unit,
}: {
  title: string;
  /** Titoli degli enigmi: sull'asse va il numero, lo stesso della tabella. */
  names: string[];
  series: Series[];
  stacked: boolean;
  unit: string;
}) {
  const n = names.length;
  const tid = "t-" + title.replace(/\s+/g, "-");
  const totals = names.map((_, i) =>
    stacked ? series.reduce((a, s) => a + s.values[i], 0) : Math.max(...series.map((s) => s.values[i])),
  );
  const max = niceMax(Math.max(0, ...totals));
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const slot = iw / Math.max(n, 1);
  const y = (v: number) => M.t + ih - (v / max) * ih;
  // Per i conteggi piccoli solo tick interi (niente 0.3, 0.8).
  const ticks =
    unit === "tentativi" && max <= 5
      ? Array.from({ length: max + 1 }, (_, i) => i)
      : [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const bw = stacked ? slot * 0.5 : (slot * 0.7) / series.length;

  return (
    <figure className="co-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={tid}>
        <title id={tid}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className="co-grid" />
            <text x={M.l - 6} y={y(t) + 4} textAnchor="end" className="co-axis">
              {Number(t.toFixed(1))}
            </text>
          </g>
        ))}
        <line x1={M.l} x2={M.l} y1={M.t} y2={M.t + ih} className="co-axisline" />
        <line x1={M.l} x2={W - M.r} y1={M.t + ih} y2={M.t + ih} className="co-axisline" />
        <text x={12} y={M.t + ih / 2} className="co-axis" transform={`rotate(-90 12 ${M.t + ih / 2})`} textAnchor="middle">
          {unit}
        </text>
        {names.map((l, i) => {
          const x0 = M.l + i * slot;
          let acc = 0;
          return (
            <g key={i}>
              {series.map((s, k) => {
                const v = s.values[i];
                if (stacked) {
                  const top = y(acc + v);
                  const h = y(acc) - top;
                  acc += v;
                  return (
                    <rect key={s.name} x={x0 + slot * 0.25} y={top} width={bw} height={Math.max(h, 0)} fill={s.color}>
                      <title>{`${l}, ${s.name}: ${v}`}</title>
                    </rect>
                  );
                }
                const top = y(v);
                return (
                  <rect
                    key={s.name}
                    x={x0 + slot * 0.15 + k * bw}
                    y={top}
                    width={bw}
                    height={M.t + ih - top}
                    fill={s.color}
                  >
                    <title>{`${l}, ${s.name}: ${v}`}</title>
                  </rect>
                );
              })}
              <text
                x={x0 + slot / 2}
                y={H - 14}
                textAnchor="middle"
                className="co-axis"
              >
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        <strong>{title}</strong>
        <span className="co-legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}
            </span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

export function TimeChart({ puzzles }: { puzzles: PuzzleResult[] }) {
  return (
    <BarChart
      title="Tempo per enigma"
      unit="secondi"
      stacked={false}
      names={puzzles.map((p) => p.title)}
      series={[
        { name: "Tempo totale", color: "var(--accent-2)", values: puzzles.map((p) => Math.round((p.timeMs ?? 0) / 1000)) },
        { name: "Tempo attivo", color: "var(--co-series-2)", values: puzzles.map((p) => Math.round((p.activeMs ?? 0) / 1000)) },
      ]}
    />
  );
}

export function AttemptsChart({ puzzles }: { puzzles: PuzzleResult[] }) {
  return (
    <BarChart
      title="Tentativi per enigma"
      unit="tentativi"
      stacked
      names={puzzles.map((p) => p.title)}
      series={[
        { name: "Errori", color: "var(--err)", values: puzzles.map((p) => p.wrongAttempts) },
        {
          name: "Corretti",
          color: "var(--ok)",
          values: puzzles.map((p) => Math.max(0, p.attempts - p.wrongAttempts)),
        },
      ]}
    />
  );
}
