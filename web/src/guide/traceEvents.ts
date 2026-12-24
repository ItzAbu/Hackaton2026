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
