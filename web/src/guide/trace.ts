// Eventi della traccia detti in parole semplici.
import type { TraceEvent } from "../agentic/types";
import { TEXT, type Lang } from "./i18n";

/** Accoda un evento; lo stesso errore (codice e messaggio) si mostra una volta sola */
export function addEvent(list: TraceEvent[], e: TraceEvent): TraceEvent[] {
  const repeated = e.type === "error" && list.some((x) => x.type === "error" && x.code === e.code && x.message === e.message);
  return repeated ? list : [...list, e];
}

export function describeEvent(e: TraceEvent, lang: Lang = "it"): string {
  const t = TEXT[lang];
  switch (e.type) {
    case "router": return t.event.router(t.runtime(e.label));
    case "origin": return t.event.origin(e.origin, t.runtime(e.purpose));
    case "consent": return t.event.consent(e.granted, e.origin);
    case "network": return t.event.network(e.name, e.origin, e.depth);
    case "agent": return t.event.agent(e.name, e.network);
    case "tool": return `${t.event.tool[e.kind]} ${e.name}${e.target ? ` (${e.target})` : ""}`;
    case "sly_data": return t.event.slyData(e.network, e.origin, e.keys);
    case "receipt": return t.event.receipt(e.action, e.requestId);
    case "error": return `${t.event.error(e.code)} ${e.message}`;
  }
}
