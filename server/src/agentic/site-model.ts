// Il modello pagato dal sito (docs/agentic-web.md): configurazione, corpo della richiesta e budget del giorno.
// Lo usano la guida (llm.ts), le stanze delle aziende (routes/company-ai.ts) e la prova dell'amministratore (admin/ai.ts).
import type { z } from "zod";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";
import { forReasoning, type chatSchema } from "./upstream.js";

const DAY = 86_400_000;
/** Una stanza intera, chiesta con lo schema, non entra nel limite normale di risposta */
const ROOM_MAX_TOKENS = 4096;
/** Il ragionamento si paga e conta nel limite della risposta: senza questo margine la risposta arriva vuota o a metà */
const REASONING_TOKENS = { minimal: 1024, low: 4096, medium: 8192, high: 16384 };

/** Indirizzo, chiave e deployment ci sono e non è il modello finto */
export const siteModelReady = () => {
  const { llmBaseUrl, llmApiKey, llmModel } = config.agentic;
  return llmBaseUrl !== "mock" && !!(llmBaseUrl && llmApiKey && llmModel);
};

/** Corpo per il fornitore: modello, ragionamento e limite di token li decide il sito, mai chi chiede */
export function siteBody(input: z.infer<typeof chatSchema>) {
  const { llmModel, llmMaxTokens, llmReasoning, llmReasoningRooms } = config.agentic;
  // Chiunque può mandare uno schema: per questo la stima e i tetti al giorno contano anche questi token
  const limit = input.response_format ? Math.max(llmMaxTokens, ROOM_MAX_TOKENS) : llmMaxTokens;
  const effort = llmReasoning && input.response_format ? llmReasoningRooms : llmReasoning;
  const maxTokens = Math.min(input.max_tokens ?? limit, limit) + (effort ? REASONING_TOKENS[effort] : 0);
  const plain = {
    ...input,
    model: llmModel,
    max_tokens: maxTokens,
    ...(input.stream && { stream_options: { include_usage: true } }),
  };
  return { body: effort ? { ...forReasoning(plain), reasoning_effort: effort } : plain, maxTokens };
}

const newDay = (day: number) => ({ day, requests: 0, tokens: 0, byPayer: new Map<string, number>() });
// shortcut: budget in memoria, su Netlify vale per istanza; spostarlo su un servizio condiviso se la spesa conta
let budget = newDay(0);
export const resetBudget = () => { budget = newDay(0); };
export function budgetToday() {
  const day = Math.floor(Date.now() / DAY); // cambia a mezzanotte UTC
  return day === budget.day ? budget : (budget = newDay(day));
}

/**
 * Prenota i token stimati prima di chiamare. Si correggono con quelli veri; se non si sanno resta la stima.
 * payer: IP del visitatore o azienda, che da soli non possono finire il budget di tutti.
 */
export function reserveBudget(payer: string, body: object, maxTokens: number) {
  const used = budgetToday();
  const perPayer = Number(process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP) || 200_000;
  const estimate = Math.ceil(Buffer.byteLength(JSON.stringify(body)) / 4) + maxTokens;
  const add = (tokens: number) => {
    used.tokens += tokens;
    used.byPayer.set(payer, (used.byPayer.get(payer) ?? 0) + tokens);
  };
  if (
    used.requests >= config.agentic.dailyRequests ||
    used.tokens + estimate > config.agentic.dailyTokens ||
    (used.byPayer.get(payer) ?? 0) + estimate > perPayer
  ) {
    const retry = Math.ceil((DAY - (Date.now() % DAY)) / 1000);
    throw new AppError(429, "budget_exhausted", "La guida ha finito le richieste di oggi, riprova domani", { "Retry-After": String(retry) });
  }
  used.requests++;
  add(estimate);
  return (tokens: unknown) => {
    if (typeof tokens === "number" && tokens >= 0) add(tokens - estimate);
  };
}
