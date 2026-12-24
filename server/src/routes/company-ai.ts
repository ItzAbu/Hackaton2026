// La nostra IA per le stanze delle aziende (/api/company/ai): modello e chiave del sito, creazioni contate dal piano.
// Mai loggare i corpi: contengono il testo dell'azienda.
import type { Company } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { reserveBudget, siteBody, siteModelReady } from "../agentic/site-model.js";
import { callUpstream, chatSchema, readJson } from "../agentic/upstream.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { dropCreation, keepCreation, openCreation, settleStale } from "../services/ai-creations.js";
import { aiSwitchOn } from "../services/ai-switch.js";
import { AI_NOT_ENABLED, PLAN_SUSPENDED, monthResetsOn, usageOf } from "../services/plans.js";

/** Con lo schema obbligatorio e senza strumenti non è una chat libera pagata da noi */
const bodySchema = chatSchema.omit({ tools: true, tool_choice: true, temperature: true, stream: true }).required({ response_format: true });
const headerSchema = z.uuid("X-Creation-Id: serve un uuid");
/** Il doppio di una correzione, con le istruzioni e lo schema */
const BODY_LIMIT = 64 * 1024;

const OWN_KEY = "Puoi usare la tua chiave.";
const REFUSED = "Il modello si è rifiutato di scrivere questo contenuto. Cambia la descrizione e riprova.";
const EMPTY = "Il modello non ha scritto nulla. Riprova.";
/** Testi per l'azienda: quelli di upstream.ts e del budget parlano della guida e del fornitore */
const FAILED: Record<string, string> = {
  budget_exhausted: `La nostra IA ha finito le richieste di oggi. Riprova domani. ${OWN_KEY}`,
  upstream_timeout: "La nostra IA ci ha messo troppo. Riprova tra poco.",
  upstream_error: "La nostra IA in questo momento non risponde. Riprova tra poco.",
};

/** Perché oggi la nostra IA non risponde a nessuna azienda */
async function siteProblem(): Promise<AppError | null> {
  if (!siteModelReady()) return new AppError(503, "llm_not_configured", `La nostra IA non è configurata su questo sito. ${OWN_KEY}`);
  if (!(await aiSwitchOn("companies"))) return new AppError(503, "ai_off", `La nostra IA è spenta in questo momento. ${OWN_KEY}`);
  return null;
}

async function companyProblem({ planStatus, aiEnabled }: Company): Promise<AppError | null> {
  if (planStatus === "suspended") return new AppError(403, "plan_suspended", PLAN_SUSPENDED);
  return aiEnabled ? siteProblem() : new AppError(403, "ai_not_enabled", AI_NOT_ENABLED);
}

async function askModel(companyId: string, input: z.infer<typeof bodySchema>) {
  const { body, maxTokens } = siteBody(input);
  const settle = reserveBudget(`company:${companyId}`, body, maxTokens);
  const { llmBaseUrl, llmApiKey, byokTimeoutMs } = config.agentic;
  try {
    // Risposta intera e non a flusso: solo quando è finita si sa se c'è qualcosa da contare
    const json = await readJson(await callUpstream(llmBaseUrl, llmApiKey, body, byokTimeoutMs));
    settle(json?.usage?.total_tokens || undefined);
    const { message, finish_reason } = json?.choices?.[0] ?? {};
    if (message?.refusal || finish_reason === "content_filter") throw new AppError(422, "ai_refused", REFUSED);
    if (typeof message?.content !== "string" || !message.content.trim()) throw new AppError(502, "ai_empty", EMPTY);
    return { choices: [{ index: 0, finish_reason, message: { role: "assistant", content: message.content } }] };
  } catch (err) {
    // Rifiutata: nessun token. A tempo scaduto il fornitore può averli già spesi: resta la stima
    if ((err as AppError).code === "upstream_error") settle(0);
    throw err;
  }
}

export async function companyAiRoutes(app: FastifyInstance) {
  /** Si può usare adesso? E quante creazioni restano */
  app.get("/ai", { preHandler: app.authenticate, config: { rateLimit: companyLimit } }, async (request) => {
    await settleStale(request.companyId);
    const company = await prisma.company.findUniqueOrThrow({ where: { id: request.companyId } });
    const { used, max } = (await usageOf(prisma, [company])).get(company.id)!.aiCreations;
    const problem = await companyProblem(company);
    return {
      problem: problem && { error: problem.code, message: problem.message },
      left: Math.max(0, max! - used),
      resetsOn: monthResetsOn(),
    };
  });

  app.post("/ai/chat/completions", { preHandler: app.authenticate, bodyLimit: BODY_LIMIT, config: { rateLimit: companyCreateLimit } }, async (request) => {
    const { companyId } = request;
    const id = parse(headerSchema, request.headers["x-creation-id"]).toLowerCase();
    const input = parse(bodySchema, request.body);
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    if (company.email === config.demoCompanyEmail) throw new AppError(403, "forbidden", "La demo non può usare la nostra IA");
    const problem = await companyProblem(company);
    if (problem) throw problem;

    const run = await openCreation(companyId, id);
    let answer: Awaited<ReturnType<typeof askModel>>;
    try {
      answer = await askModel(companyId, input);
    } catch (err) {
      const back = await dropCreation(run);
      if (!(err instanceof AppError)) throw err;
      throw new AppError(err.status, err.code, `${FAILED[err.code] ?? err.message}${back ? " Questa creazione non è stata contata." : ""}`, err.headers);
    }
    if (!(await keepCreation(run))) throw new AppError(504, "upstream_timeout", `${FAILED.upstream_timeout} Questa creazione non è stata contata.`);
    return answer;
  });
}
