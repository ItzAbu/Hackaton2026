import type { TraceEvent } from "../agentic/types";
import { describeEvent } from "./trace";

/** Traccia richiudibile: la linea del sito in verticale, un segno per passo. */
export function Trace({ events, label = "Traccia" }: { events: TraceEvent[]; label?: string }) {
  if (!events.length) return null;
  return (
    <details className="gd-trace">
      <summary>{label} ({events.length} {events.length === 1 ? "passo" : "passi"})</summary>
      <ol>
        {events.map((e, i) => (
          <li key={i} className={e.type === "error" || (e.type === "consent" && !e.granted) ? "is-err" : undefined}>
            {describeEvent(e)}
          </li>
        ))}
      </ol>
    </details>
  );
}
