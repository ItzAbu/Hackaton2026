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
    case "sent": return t.event.sent(e.origin, e.text);
    case "error": return `${t.event.error(e.code)} ${t.runtime(e.message)}`;
  }
}

const bare = (url: string) => url.split(/[?#]/)[0];

/**
 * Un evento per il file da scaricare: solo i campi scritti qui. Restano fuori i testi liberi, che possono contenere chiavi,
 * inviti o dati di persone: ciò che è andato ad altri siti, i messaggi degli errori, il nome del gioco creato.
 */
function exported(e: TraceEvent): object {
  switch (e.type) {
    case "router": return { type: e.type, label: TEXT.en.runtime(bare(e.label)) };
    case "origin": return { type: e.type, origin: e.origin, purpose: e.purpose };
    case "consent": return { type: e.type, origin: e.origin, granted: e.granted };
    case "network": return { type: e.type, name: e.name, origin: e.origin, depth: e.depth };
    case "agent": return { type: e.type, name: e.name, network: e.network, depth: e.depth };
    case "tool": return { type: e.type, name: e.name, kind: e.kind, target: e.target && bare(e.target) };
    case "sly_data": return { type: e.type, network: e.network, origin: e.origin, keys: e.keys };
    case "sent": return { type: e.type, origin: e.origin, characters: e.text.length };
    case "error": return { type: e.type, code: e.code, meaning: TEXT.en.errors[e.code] };
    case "receipt": {
      const { status, id, role, roomIds } = (e.receipt ?? {}) as Record<string, unknown>;
      return { type: e.type, action: e.action, requestId: e.requestId, receipt: { status, id, role, roomIds } };
    }
  }
}

/** Il file della traccia, uguale in tutte le lingue */
export const traceFile = (events: TraceEvent[]) =>
  JSON.stringify({ site: location.origin, steps: events.map(exported) }, null, 2);

/** I passi da mostrare mentre gli agenti lavorano: solo chi fa cosa, il resto sta nella traccia completa */
export function liveSteps(events: TraceEvent[], lang: Lang = "it"): string[] {
  const t = TEXT[lang];
  const toolStep = (e: Extract<TraceEvent, { type: "tool" }>): string => {
    if (e.kind === "agent") return e.name === "assessment_planner" ? t.step.planner : t.step.askAgent(e.name);
    if (e.kind === "network") return t.step.askNetwork(e.name);
    if (e.kind === "action") return t.step.action;
    return e.kind === "mcp" && e.name === "plan_assessment" ? t.step.plan : t.step.tool(e.name);
  };
  const steps: string[] = [];
  for (const e of events) {
    let text: string | undefined;
    if (e.type === "tool") text = toolStep(e);
    else if (e.type === "consent") text = t.event.consent(e.granted, e.origin);
    else if (e.type === "receipt") text = t.step.receipt;
    else if (e.type === "network" && e.depth === 0) text = t.step.network(e.name);
    // Gli altri agenti li annuncia già lo strumento che li chiama
    else if (e.type === "agent" && !steps.length) text = t.step.reads;
    if (text && text !== steps[steps.length - 1]) steps.push(text);
  }
  return steps;
}
