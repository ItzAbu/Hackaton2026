// Chiamate al modello: con la nostra IA, contate dal piano, o con la chiave dell'azienda dal proxy BYOK.
// Ogni invio costa: uno per stanza, e al massimo un altro se quella stanza ha errori.
import type { ByokSettings } from "../../agentic/byok";
import { createLlmClient } from "../../agentic/llm";
import type { ChatMessage } from "../../agentic/types";
import { ApiError, api } from "../api";
import { activitiesOf } from "../room-editor/draft";
import type { Activity, RoomEnvironment } from "../room-editor/types";
import { HALF_ROOM, parseActivity, parseHints, parseRoom, type AiRoom, type Check } from "./parse";
import { LEVELS, activityMessages, redoMessages, roomMessages, type AiRequest, type How } from "./prompt";
import { HINTS_FORMAT, activityFormat, roomFormat } from "./schema";

/** La nostra IA, oppure fornitore, modello e chiave dell'azienda. */
export type Ai = { ours: true } | ByokSettings;

/** Errore con un testo già pronto da mostrare: mai il messaggio originale, che può contenere altro. */
export class AiError extends Error {}

const BY_STATUS: Record<number, string> = {
  400: "Il fornitore non ha accettato la richiesta. Di solito il nome del modello o la chiave non sono giusti.",
  401: "Il fornitore ha rifiutato la chiave. Controlla di averla copiata tutta e di aver scelto il fornitore giusto.",
  402: "Il credito del tuo conto presso il fornitore è finito.",
  404: "Il fornitore non conosce questo modello. Controlla il nome, lettera per lettera.",
  429: "Credito finito o troppe richieste. Controlla il tuo conto presso il fornitore, oppure riprova tra qualche minuto.",
};
const HALF = "La risposta si è interrotta a metà. Riprova.";
const UNUSABLE = "La risposta del modello non è utilizzabile. Riprova, oppure prova un altro modello.";
const REFUSED = "Il modello si è rifiutato di scrivere questo contenuto. Cambia la descrizione, oppure prova un altro modello.";
const TOO_LONG = "La risposta era troppo lunga e il modello si è fermato a metà. Riprova, oppure prova un altro modello.";
const STOPPED = "Non è stata scritta: hai interrotto.";

export function explain(error: unknown, received: boolean): string {
  const message = error instanceof Error ? error.message : "";
  const status = Number(/ha risposto (\d{3})/.exec(message)?.[1]);
  if (status) return BY_STATUS[status === 403 ? 401 : status === 422 ? 400 : status] ?? "Il fornitore ha un problema in questo momento. Riprova tra qualche minuto.";
  if (message.startsWith("Troppe richieste")) return "Troppe richieste in un minuto. Aspetta un minuto e riprova.";
  if (message.startsWith("Router non ammesso")) return "SkillEscape non accetta questo fornitore. Scegline uno dall'elenco.";
  if (message.includes("in tempo")) return "Il modello ci ha messo troppo. Riprova, oppure scegli un modello più veloce.";
  if (received || /interrott|non valida$/.test(message) && !message.startsWith("Modello non raggiungibile")) return HALF;
  return "Non riusciamo a raggiungere il modello. Controlla la connessione e riprova.";
}

interface Answer { text: string; /** rifiuto o risposta a metà: un altro invio non servirebbe */ error?: string }

/** Un id per ogni creazione: la stanza e la sua correzione, o una attività. I testi degli errori li scrive già il server. */
function createOurAsk(signal: AbortSignal, format: object) {
  const id = crypto.randomUUID();
  return async function ask(messages: ChatMessage[]): Promise<Answer> {
    const { choices } = await api.askOurAi(id, { messages, response_format: format }, signal).catch((e: unknown) => {
      if (signal.aborted || !(e instanceof ApiError)) throw e;
      throw new AiError(e.message);
    });
    signal.throwIfAborted();
    const text = choices[0].message.content;
    return choices[0].finish_reason === "length" ? { text, error: TOO_LONG } : { text };
  };
}

/** Chi risponde 400 (o 422) allo schema si riprova senza, e senza si resta: allora vale la lettura tollerante. */
function createAsk(byok: ByokSettings, signal: AbortSignal, format?: object) {
  return async function ask(messages: ChatMessage[]): Promise<Answer> {
    let text = "", end = "";
    const send = (responseFormat?: object) =>
      createLlmClient({ kind: "byok", ...byok }, { responseFormat, onEnd: (reason) => { end = reason; } }).complete({ messages, signal, onDelta: (d) => { text += d; } });
    try {
      await send(format).catch((e: unknown) => {
        if (!format || signal.aborted || !(e instanceof Error) || !/ha risposto 4(00|22)$/.test(e.message)) throw e;
        format = undefined;
        return send();
      });
      signal.throwIfAborted(); // premuto Interrompi mentre finiva: niente altri invii
    } catch (e) {
      if (signal.aborted) throw e;
      // Il testo arrivato fin lì vale anche se poi la risposta si interrompe: l'azienda l'ha già pagato
      if (text) return { text, error: explain(e, true) };
      throw new AiError(explain(e, false));
    }
    if (end === "refusal" || end === "content_filter") return { text: "", error: REFUSED };
    return end === "length" ? { text, error: TOO_LONG } : { text };
  };
}
type Ask = ReturnType<typeof createAsk>;
const askWith = (ai: Ai, signal: AbortSignal, format: object): Ask => ("ours" in ai ? createOurAsk(signal, format) : createAsk(ai, signal, format));

/** Stanza in scrittura (da 1), se è il secondo invio, e quante sono già pronte */
export interface Progress { n: number; again: boolean; ready: number }

async function writeRoom(ask: Ask, messages: ChatMessage[], parse: (text: string) => AiRoom, onAgain: () => void): Promise<AiRoom> {
  const first = await ask(messages);
  const room = parse(first.text);
  if (first.error) return { ...room, lost: [...(room.draft ? room.lost.filter((l) => l !== HALF_ROOM) : []), first.error] };
  if (!room.lost.length) return room;
  onAgain();
  try {
    const second = await ask(redoMessages(messages, first.text, room.lost));
    const next = parse(second.text);
    if (!room.draft && !next.draft && second.error) return { ...next, lost: [second.error] };
    return (next.draft?.items.length ?? 0) > (room.draft?.items.length ?? 0) ? next : room;
  } catch (e) {
    if (!room.draft) throw e;
    return room; // interrotto o rifiutato durante la correzione: ciò che era già buono resta
  }
}

/** Una stanza alla volta. Fermandosi, o a un errore del fornitore, restano quelle pronte; le altre hanno draft null e il motivo. */
export async function generateRooms(request: AiRequest, environments: RoomEnvironment[], ai: Ai, signal: AbortSignal, onProgress: (p: Progress) => void): Promise<AiRoom[]> {
  const context = { environments, minutes: request.minutes, level: LEVELS[request.level].middle };
  const format = roomFormat(environments);
  let ask = askWith(ai, signal, format);
  const rooms: AiRoom[] = [];
  let blocked = "";
  for (let n = 1; n <= request.count; n++) {
    const drafts = rooms.flatMap((r) => r.draft ?? []);
    const tell = (again: boolean) => onProgress({ n, again, ready: drafts.length });
    const used = drafts.flatMap((d) => activitiesOf(d).map((a) => a.title));
    try {
      if (signal.aborted) blocked = STOPPED;
      if (!blocked) {
        tell(false);
        if ("ours" in ai && n > 1) ask = askWith(ai, signal, format); // un'altra stanza, un'altra creazione
        rooms.push(await writeRoom(ask, roomMessages(request, environments, n, used), (text) => parseRoom(text, n, context), () => tell(true)));
        continue;
      }
    } catch (e) {
      if (!signal.aborted && !(e instanceof AiError)) throw e;
      blocked = e instanceof AiError ? e.message : STOPPED;
    }
    rooms.push({ draft: null, fixed: [], lost: [blocked] });
  }
  if (rooms.some((r) => r.draft)) return distinctTitles(rooms);
  signal.throwIfAborted();
  throw new AiError(blocked || (rooms.flatMap((r) => r.lost).find((l) => l === REFUSED || l === TOO_LONG || l === HALF) ?? UNUSABLE));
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

/** change: i campi nuovi dell'attività. Tipo, competenza e livello li decide il codice; un invio solo. */
export async function rewriteActivity(a: Activity, how: How, ai: Ai, signal: AbortSignal): Promise<{ change: Partial<Activity>; check?: Check }> {
  const { text, error } = await askWith(ai, signal, how === "hints" ? HINTS_FORMAT : activityFormat(a))(activityMessages(a, how));
  if (how === "hints") {
    const hints = parseHints(text);
    if (!hints.length) throw new AiError(error ?? UNUSABLE);
    return { change: { hints } };
  }
  const next = parseActivity(text, a);
  if (typeof next === "string") throw new AiError(error ?? `La risposta non si può usare: ${next}. L'attività è rimasta com'era.`);
  const step = how === "easier" ? -1 : how === "harder" ? 1 : 0;
  return { change: { ...next.activity, skill: a.skill || next.activity.skill, level: Math.min(5, Math.max(1, a.level + step)) }, check: next.check };
}
export type Rewrite = typeof rewriteActivity;
