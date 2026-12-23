// Chiamate al modello con la chiave dell'azienda, dal proxy BYOK. Ogni invio costa a lei: dopo il primo se ne fa al massimo un altro.
import type { ByokSettings } from "../../agentic/byok";
import { createLlmClient } from "../../agentic/llm";
import type { ChatMessage } from "../../agentic/types";
import type { Activity, RoomEnvironment } from "../room-editor/types";
import { parseActivity, parseHints, parseRooms, type AiRoom } from "./parse";
import { LEVELS, activityMessages, redoMessages, roomsMessages, type AiRequest, type How } from "./prompt";

/** Errore con un testo già pronto da mostrare: mai il messaggio originale, che può contenere altro. */
export class AiError extends Error {}

const BY_STATUS: Record<number, string> = {
  400: "Il fornitore non ha accettato la richiesta. Di solito il nome del modello o la chiave non sono giusti.",
  401: "Il fornitore ha rifiutato la chiave. Controlla di averla copiata tutta e di aver scelto il fornitore giusto.",
  402: "Il credito del tuo conto presso il fornitore è finito.",
  404: "Il fornitore non conosce questo modello. Controlla il nome, lettera per lettera.",
  429: "Credito finito o troppe richieste. Controlla il tuo conto presso il fornitore, oppure riprova tra qualche minuto.",
};
const HALF = "La risposta si è interrotta a metà. Riprova con meno stanze o con un modello più veloce.";
const UNUSABLE = "La risposta del modello non è utilizzabile. Riprova, con meno stanze o con un altro modello.";

export function explain(error: unknown, received: boolean): string {
  const message = error instanceof Error ? error.message : "";
  const status = Number(/ha risposto (\d{3})/.exec(message)?.[1]);
  if (status) return BY_STATUS[status === 403 ? 401 : status === 422 ? 400 : status] ?? "Il fornitore ha un problema in questo momento. Riprova tra qualche minuto.";
  if (message.startsWith("Troppe richieste")) return "Troppe richieste in un minuto. Aspetta un minuto e riprova.";
  if (message.startsWith("Router non ammesso")) return "SkillEscape non accetta questo fornitore. Scegline uno dall'elenco.";
  if (message.includes("in tempo")) return "Il modello ci ha messo troppo. Riprova con meno stanze o con un modello più veloce.";
  if (received || /interrott|non valida$/.test(message) && !message.startsWith("Modello non raggiungibile")) return HALF;
  return "Non riusciamo a raggiungere il modello. Controlla la connessione e riprova.";
}

/** Il testo arrivato fin lì vale anche se poi la risposta si interrompe: l'azienda l'ha già pagato. */
async function ask(byok: ByokSettings, messages: ChatMessage[], signal: AbortSignal, onText?: (text: string) => void): Promise<{ text: string; error?: string }> {
  let text = "";
  try {
    await createLlmClient({ kind: "byok", ...byok }).complete({ messages, signal, onDelta: (d) => { text += d; onText?.(text); } });
    signal.throwIfAborted(); // premuto Interrompi mentre finiva: niente secondo invio
    return { text };
  } catch (e) {
    if (signal.aborted) throw e;
    return { text, error: explain(e, text !== "") };
  }
}

export interface Progress { again: boolean; text: string }

export async function generateRooms(request: AiRequest, environments: RoomEnvironment[], byok: ByokSettings, signal: AbortSignal, onProgress: (p: Progress) => void): Promise<AiRoom[]> {
  const context = { environments, minutes: request.minutes, level: LEVELS[request.level].middle };
  const messages = roomsMessages(request, environments);
  const first = await ask(byok, messages, signal, (text) => onProgress({ again: false, text }));
  const rooms = parseRooms(first.text, Array.from({ length: request.count }, (_, i) => i + 1), context);
  const some = () => rooms.some((r) => r.draft);
  if (first.error && !some()) throw new AiError(first.error);

  const redo = rooms.flatMap((r, i) => (r.lost.length ? { n: i + 1, lost: r.lost } : []));
  if (redo.length) {
    onProgress({ again: true, text: "" });
    try {
      const second = await ask(byok, redoMessages(messages, first.text, redo), signal, (text) => onProgress({ again: true, text }));
      parseRooms(second.text, redo.map((p) => p.n), context).forEach((r, i) => {
        const at = redo[i].n - 1;
        if ((r.draft?.items.length ?? 0) > (rooms[at].draft?.items.length ?? 0)) rooms[at] = r;
      });
      if (second.error && !some()) throw new AiError(second.error);
    } catch (e) {
      // Interrotto durante la correzione: ciò che era già buono resta
      if (!signal.aborted || !some()) throw e;
    }
  }
  if (!some()) throw new AiError(UNUSABLE);
  return distinctTitles(rooms);
}

function distinctTitles(rooms: AiRoom[]): AiRoom[] {
  const seen = new Set<string>();
  return rooms.map((r, i) => {
    if (!r.draft) return r;
    const title = seen.has(r.draft.title.toLowerCase()) ? `${r.draft.title.slice(0, 36).trim()} (${i + 1})` : r.draft.title;
    seen.add(title.toLowerCase());
    return { ...r, draft: { ...r.draft, title } };
  });
}

/** Campi nuovi dell'attività. Tipo, competenza e livello li decide il codice; un invio solo. */
export async function rewriteActivity(a: Activity, how: How, byok: ByokSettings, signal: AbortSignal): Promise<Partial<Activity>> {
  const { text, error } = await ask(byok, activityMessages(a, how), signal);
  if (how === "hints") {
    const hints = parseHints(text);
    if (!hints.length) throw new AiError(error ?? UNUSABLE);
    return { hints };
  }
  const next = parseActivity(text, a);
  if (typeof next === "string") throw new AiError(error ?? `La risposta non si può usare: ${next}. L'attività è rimasta com'era.`);
  const step = how === "easier" ? -1 : how === "harder" ? 1 : 0;
  return { ...next, skill: a.skill || next.skill, level: Math.min(5, Math.max(1, a.level + step)) };
}
export type Rewrite = typeof rewriteActivity;
