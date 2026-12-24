// Parte comune al router del sito e al BYOK (docs/agentic-web.md). Mai loggare corpi né Authorization.
import { z } from "zod";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

export const BODY_LIMIT = 256 * 1024;
/** Più del doppio dello schema delle stanze (web/src/company/ai/schema.ts) */
const SCHEMA_LIMIT = 16 * 1024;

// Solo testo: un'immagine via URL costerebbe token che la stima della richiesta non vede
const contentSchema = z.union([z.string(), z.array(z.object({ type: z.literal("text"), text: z.string() }))]);

// Structured Outputs: solo questa forma. Lo schema è libero, ma i suoi token si pagano
const responseFormat = z.object({
  type: z.literal("json_schema"),
  json_schema: z.object({
    name: z.string().regex(/^[\w-]{1,64}$/),
    strict: z.literal(true),
    schema: z.looseObject({ type: z.literal("object") }).refine((s) => JSON.stringify(s).length <= SCHEMA_LIMIT, "schema troppo grande"),
  }),
});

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
  response_format: responseFormat.optional(),
  stream: z.boolean().optional(),
});

export const upstreamError = (err: unknown) =>
  (err as Error)?.name === "TimeoutError"
    ? new AppError(504, "upstream_timeout", "Il fornitore del modello non ha risposto in tempo")
    : new AppError(502, "upstream_error", "Fornitore del modello non raggiungibile");

const AZURE_HOSTS = [".openai.azure.com", ".services.ai.azure.com"];

/** Azure vuole la chiave in un header suo */
export const authHeader = (baseUrl: string, key: string): Record<string, string> => {
  const { hostname } = new URL(baseUrl);
  return AZURE_HOSTS.some((h) => hostname.endsWith(h)) ? { "api-key": key } : { Authorization: `Bearer ${key}` };
};

/** I modelli che ragionano rifiutano temperature e max_tokens */
export function forReasoning<T extends { max_tokens?: number; temperature?: number }>({ max_tokens, temperature: _, ...body }: T) {
  return { ...body, ...(max_tokens && { max_completion_tokens: max_tokens }) };
}

// Header costruiti da zero (mai quelli in arrivo) e nessun redirect seguito.
// passStatus: stati del fornitore da restituire così come sono; gli altri diventano 502
export async function callUpstream(baseUrl: string, key: string, body: { tools?: unknown[]; response_format?: unknown }, timeoutMs = config.agentic.timeoutMs, passStatus: number[] = []) {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(baseUrl, key) },
      // Lo schema non convive con più strumenti chiamati insieme
      body: JSON.stringify(body.tools?.length && body.response_format ? { ...body, parallel_tool_calls: false } : body),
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
