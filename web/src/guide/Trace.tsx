import type { TraceEvent } from "../agentic/types";
import { useContext } from "react";
import { LangContext, TEXT } from "./i18n";
import { describeEvent } from "./traceEvents";

// Frasi italiane del runtime (web/src/agentic); il resto è inglese
const ITALIAN = /^(Il |La |Esito |Accedi |Errore |Origine |Consenso |Indirizzo |Non |Nessun|Risposta |Voce |Definizione )|ha risposto|JSON non valido/;

/** Dettaglio di un errore, con la sua lingua */
export function Detail({ text }: { text: string }) {
  return <span lang={ITALIAN.test(text) ? "it" : "en"}>{text}</span>;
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
    </details>
  );
}
