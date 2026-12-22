// Grafici SVG scritti a mano (nessuna dipendenza).
import type { PuzzleResult, SkillScore } from "./types";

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
  labels,
  series,
  stacked,
  unit,
}: {
  title: string;
  labels: string[];
  series: Series[];
  stacked: boolean;
  unit: string;
}) {
  const n = labels.length;
  const tilt = n > 9; // con tanti enigmi i codici si accavallano
  const tid = "t-" + title.replace(/\s+/g, "-");
  const totals = labels.map((_, i) =>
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
      <svg viewBox={`0 0 ${W} ${tilt ? H + 14 : H}`} role="img" aria-labelledby={tid}>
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
        {labels.map((l, i) => {
          const x0 = M.l + i * slot;
          let acc = 0;
          return (
            <g key={l}>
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
                y={H - (tilt ? 26 : 14)}
                textAnchor={tilt ? "end" : "middle"}
                transform={tilt ? `rotate(-60 ${x0 + slot / 2} ${H - 26})` : undefined}
                className="co-axis"
              >
                {l}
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
      labels={puzzles.map((p) => p.puzzleId)}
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
      labels={puzzles.map((p) => p.puzzleId)}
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

export function SkillBars({ skills }: { skills: SkillScore[] }) {
  const rowH = 34;
  const h = skills.length * rowH + 8;
  return (
    <svg viewBox={`0 0 560 ${h}`} role="img" aria-labelledby="t-skills" className="co-skills">
      <title id="t-skills">Punteggio per competenza</title>
      {skills.map((s, i) => {
        const yy = i * rowH + 4;
        const bx = 150;
        const bwid = 330;
        const f = s.max > 0 ? s.score / s.max : 0;
        return (
          <g key={s.skill}>
            <text x={0} y={yy + 18} className="co-axis">
              {s.skill}
            </text>
            <rect x={bx} y={yy + 4} width={bwid} height={18} fill="var(--panel-2)" />
            <rect x={bx} y={yy + 4} width={bwid * f} height={18} fill="var(--accent-2)" />
            <text x={bx + bwid + 8} y={yy + 18} className="co-axis">
              {s.score}/{s.max}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
