// Eventi della traccia e codici di errore detti in parole semplici.
import type { ErrorCode, TraceEvent } from "../agentic/types";

export const ERROR_TEXT: Record<ErrorCode, string> = {
  INVALID_NETWORK: "La rete non è valida: non è stata eseguita.",
  NETWORK_NOT_FOUND: "A questo indirizzo non c'è la rete indicata.",
  COMPOSITION_CYCLE: "Le reti si richiamano a vicenda: il ciclo è stato fermato.",
  COMPOSITION_DEPTH: "Troppe reti una dentro l'altra: fermato.",
  BUDGET_EXCEEDED: "Superato il limite di chiamate o di tempo per una risposta.",
  ORIGIN_DENIED: "Questo sito è nell'elenco di quelli bloccati: non è stato contattato.",
  CONSENT_REFUSED: "Hai rifiutato il contatto con questo sito.",
  CAPABILITY_UNAVAILABLE: "Uno strumento non è disponibile.",
  LLM_NOT_CONFIGURED: "Il modello non è configurato. Puoi usare la tua chiave, nel riquadro Modello.",
  LLM_ERROR: "Il modello non ha risposto correttamente. Riprova tra poco.",
  ACTION_INVALID_ARGS: "I dati proposti per l'azione non sono validi.",
  ACTION_REJECTED: "L'azione non è stata eseguita.",
  ACTION_UNKNOWN_OUTCOME: "Non si sa se l'azione è riuscita: controlla prima di riprovare.",
};

const TOOL_KIND = {
  agent: "Passa la richiesta all'agente",
  mcp: "Usa lo strumento MCP",
  network: "Chiama la rete",
  action: "Propone l'azione del sito",
} as const;

/** Accoda un evento; lo stesso errore (codice e messaggio) si mostra una volta sola */
export function addEvent(list: TraceEvent[], e: TraceEvent): TraceEvent[] {
  const repeated = e.type === "error" && list.some((x) => x.type === "error" && x.code === e.code && x.message === e.message);
  return repeated ? list : [...list, e];
}

export function describeEvent(e: TraceEvent): string {
  switch (e.type) {
    case "router": return `Modello usato: ${e.label}`;
    case "origin": return `Contatta ${e.origin}. Scopo: ${e.purpose}`;
    case "consent": return `${e.granted ? "Hai dato" : "Hai negato"} il consenso per ${e.origin}`;
    case "network": return `Apre la rete ${e.name} di ${e.origin} (livello ${e.depth})`;
    case "agent": return `Lavora l'agente ${e.name} della rete ${e.network}`;
    case "tool": return `${TOOL_KIND[e.kind]} ${e.name}${e.target ? ` (${e.target})` : ""}`;
    case "sly_data": return `Dati di contesto passati alla rete ${e.network} (${e.origin}): ${e.keys.length ? e.keys.join(", ") : "nessuno"}`;
    case "receipt": return `Ricevuta dell'azione ${e.action} (identificativo ${e.requestId})`;
    case "error": return `Errore ${e.code}: ${e.message}`;
  }
}
