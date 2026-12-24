import type { TraceEvent } from "../agentic/types";
import { useContext } from "react";
import { LangContext, TEXT } from "./i18n";
import { describeEvent, traceFile } from "./traceEvents";

// Frasi italiane che arrivano dal nostro server o da llm.ts
const ITALIAN = /^(Il |La |Errore |Non |Risposta |Modello )/;

/** Dettaglio di un errore, tradotto se si può, con la sua lingua */
export function Detail({ text }: { text: string }) {
  const lang = useContext(LangContext);
  const shown = TEXT[lang].runtime(text);
  return <span lang={shown !== text ? lang : ITALIAN.test(text) ? "it" : "en"}>{shown}</span>;
}

/** Traccia richiudibile: la linea del sito in verticale, un segno per passo. */
export function Trace({ events, label }: { events: TraceEvent[]; label?: string }) {
  const lang = useContext(LangContext);
  const t = TEXT[lang];
  if (!events.length) return null;
  return (
    <details className="gd-trace">
      <summary>{label ?? t.trace} ({t.stepCount(events.length)})</summary>
      <ol>
        {events.map((e, i) => (
          <li key={i} className={e.type === "error" || (e.type === "consent" && !e.granted) ? "is-err" : undefined}>
            {e.type === "error" ? <>{t.event.error(e.code)} <Detail text={e.message} /></> : describeEvent(e, lang)}
          </li>
        ))}
      </ol>
      <a className="co-btn" download="skillescape-trace.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(traceFile(events))}`}>{t.download}</a>
      <p className="co-caption">{t.downloadInfo}</p>
    </details>
  );
}
