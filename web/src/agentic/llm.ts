// Client OpenAI chat completions verso il nostro router o il proxy BYOK. La chiave non va in label, errori o traccia.
import { readText, sseData } from "./mcp";
import { AgenticError, type ChatMessage, type LlmClient, type RouterChoice, type ToolCall } from "./types";

const MAX_BYTES = 2 * 1024 * 1024;

/** Messaggio di LLM_ERROR quando il sito ha finito le risposte gratuite di oggi (codice del nostro server) */
export const BUDGET_EXHAUSTED = "budget_exhausted";

interface CallPart {
  index?: number;
  id?: string;
  function?: { name?: string; arguments?: string };
  extra_content?: unknown;
}

interface LlmOptions {
  fetch?: typeof fetch;
  model?: string | null;
  /** Schema JSON della risposta (Structured Outputs) */
  responseFormat?: object;
  /** Perché la risposta è finita: finish_reason del fornitore, oppure "refusal" se il modello si è rifiutato */
  onEnd?: (reason: string) => void;
}

/** Attesa prima del nuovo tentativo; null: inutile riprovare (anche se il fornitore chiede più di 5 secondi) */
function retryDelay(res: Response, error: unknown): number | null {
  if ((res.status !== 429 && res.status < 500) || error === BUDGET_EXHAUSTED || error === "llm_not_configured") return null;
  const seconds = Number(res.headers.get("Retry-After") ?? 1);
  return seconds <= 5 ? seconds * 1000 : null;
}

const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });

export function createLlmClient(choice: RouterChoice, opts: LlmOptions = {}): LlmClient {
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const byok = choice.kind === "byok" ? choice : null;
  const url = `/api/agentic/${byok ? "byok" : "llm"}/chat/completions`;
  const label = byok ? `BYOK ${byok.router}` : `router del sito${opts.model ? ` (${opts.model})` : ""}`;
  const clean = (text: string) => (byok?.key ? text.split(byok.key).join("***") : text);
  const failed = (message: string) => new AgenticError("LLM_ERROR", clean(message));

  return {
    label,
    async complete({ messages, tools, temperature, signal, onDelta }) {
      let content = "";
      const calls: ToolCall[] = [];
      let end = "";
      const readEnd = (reason: unknown, refusal: unknown) => {
        if (typeof reason === "string" && !end) end = reason;
        if (refusal) end = "refusal";
      };
      const addText = (text: unknown) => {
        if (typeof text !== "string" || !text) return;
        content += text;
        onDelta?.(text);
      };
      const addCall = (part: CallPart) => {
        // Alcuni fornitori non mandano index: un id apre una chiamata, senza id continua l'ultima
        const i: number = part.index ?? (part.id ? calls.length : Math.max(calls.length - 1, 0));
        const call = (calls[i] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
        if (part.id) call.id = part.id;
        if (part.function?.name && part.function.name !== call.function.name) call.function.name += part.function.name;
        call.function.arguments += part.function?.arguments ?? "";
        if (part.extra_content) call.extra_content = part.extra_content;
      };

      // Chi legge il motivo della fine è la creazione delle stanze, che ha già i suoi tentativi: qui non si raddoppia
      let retry = !opts.onEnd;
      for (;;) {
        let delay: number | null = 1000;
        try {
          const res = await doFetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(byok && { Authorization: `Bearer ${byok.key}`, "X-Agentic-Router": byok.router }),
            },
            body: JSON.stringify({
              ...(byok && { model: byok.model }),
              messages,
              ...(tools?.length && { tools, tool_choice: "auto" }),
              ...(temperature !== undefined && { temperature }),
              ...(opts.responseFormat && { response_format: opts.responseFormat }),
              stream: true,
            }),
            credentials: "omit",
            redirect: "error",
            signal,
          });
          if (!res.ok) {
            const body = await readText(res)
              .then(JSON.parse)
              .catch(() => null);
            delay = retryDelay(res, body?.error);
            const message = typeof body?.message === "string" ? body.message : `Il modello ha risposto ${res.status}`;
            if (res.status === 503 && body?.error === "llm_not_configured") throw new AgenticError("LLM_NOT_CONFIGURED", clean(message));
            throw failed(body?.error === BUDGET_EXHAUSTED ? BUDGET_EXHAUSTED : message);
          }
          if (res.headers.get("Content-Type")?.includes("text/event-stream")) {
            let finished = false;
            for await (const data of sseData(res, MAX_BYTES)) {
              if (data === "[DONE]") {
                finished = true;
                break;
              }
              const event = JSON.parse(data);
              if (event.error) throw failed("Il fornitore del modello ha interrotto la risposta");
              const first = event.choices?.[0];
              addText(first?.delta?.content);
              first?.delta?.tool_calls?.forEach(addCall);
              readEnd(first?.finish_reason, first?.delta?.refusal);
              if (first?.finish_reason) finished = true;
            }
            if (!finished) throw failed("Risposta del modello interrotta");
          } else {
            const first = JSON.parse(await readText(res, MAX_BYTES)).choices?.[0];
            const message = first?.message;
            if (!message) throw failed("Risposta del modello non valida");
            readEnd(first.finish_reason, message.refusal);
            addText(message.content);
            message.tool_calls?.forEach((part: CallPart, index: number) => addCall({ ...part, index }));
          }
          break;
        } catch (e) {
          if (signal?.aborted) throw signal.reason;
          // Un solo nuovo tentativo, e solo se non è arrivato nulla: niente testo o chiamate doppie
          if (retry && delay !== null && !content && !calls.length && !end) {
            retry = false;
            await pause(delay, signal);
            continue;
          }
          if (e instanceof AgenticError && (e.code === "LLM_ERROR" || e.code === "LLM_NOT_CONFIGURED")) throw e;
          // Il messaggio originale può contenere gli header (quindi la chiave): non si riporta
          throw failed("Modello non raggiungibile o risposta non valida");
        }
      }

      opts.onEnd?.(end);
      const toolCalls = calls.filter(Boolean).map((call, i) => ({ ...call, id: call.id || `call_${messages.length}_${i}` }));
      const message: ChatMessage = { role: "assistant", content: content || (toolCalls.length ? null : "") };
      if (toolCalls.length) message.tool_calls = toolCalls;
      return message;
    },
  };
}
