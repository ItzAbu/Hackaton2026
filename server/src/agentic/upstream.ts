// Parte comune al router del sito e al BYOK (docs/agentic-web.md). Mai loggare corpi né Authorization.
import { z } from "zod";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

export const BODY_LIMIT = 256 * 1024;

// Solo testo: un'immagine via URL costerebbe token che la stima della richiesta non vede
const contentSchema = z.union([z.string(), z.array(z.object({ type: z.literal("text"), text: z.string() }))]);

// I campi non elencati vengono scartati, quindi non arrivano al fornitore
export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.string(),
        content: contentSchema.nullish(),
        name: z.string().optional(),
        tool_calls: z.array(z.looseObject({ type: z.literal("function") })).optional(),
        tool_call_id: z.string().optional(),
      }),
    )
    .min(1)
    .max(60),
  // Solo funzioni: niente strumenti lato fornitore (ricerca web e simili) pagati con la nostra chiave
  tools: z.array(z.looseObject({ type: z.literal("function"), function: z.looseObject({ name: z.string().min(1).max(64) }) })).max(32).optional(),
  tool_choice: z.union([z.string(), z.looseObject({})]).optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().positive().optional(),
  stream: z.boolean().optional(),
});

export const upstreamError = (err: unknown) =>
  (err as Error)?.name === "TimeoutError"
    ? new AppError(504, "upstream_timeout", "Il fornitore del modello non ha risposto in tempo")
    : new AppError(502, "upstream_error", "Fornitore del modello non raggiungibile");

// Header costruiti da zero (mai quelli in arrivo) e nessun redirect seguito.
// passStatus: stati del fornitore da restituire così come sono; gli altri diventano 502
export async function callUpstream(baseUrl: string, authorization: string, body: object, timeoutMs = config.agentic.timeoutMs, passStatus: number[] = []) {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: authorization },
      body: JSON.stringify(body),
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw upstreamError(err);
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    // Solo lo stato: il corpo del fornitore può contenere chiavi o dettagli dell'account
    throw new AppError(passStatus.includes(res.status) ? res.status : 502, "upstream_error", `Il fornitore del modello ha risposto ${res.status}`);
  }
  return res;
}

export async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch (err) {
    throw upstreamError(err);
  }
}
