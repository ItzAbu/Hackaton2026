// Pagina "IA e API" dell'amministratore (/api/admin/ai): stato, prova e interruttori della nostra IA.
// La chiave sta solo in server/.env: qui non se ne restituisce nemmeno un pezzo.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { budgetToday, reserveBudget, siteBody, siteModelReady } from "../agentic/site-model.js";
import { callUpstream, readJson } from "../agentic/upstream.js";
import { closedCompany } from "../auth/password.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { AI_TARGETS, aiSwitchOn } from "../services/ai-switch.js";
import { usageOf } from "../services/plans.js";

const switchBody = z.object({ target: z.enum(AI_TARGETS), on: z.boolean() }).strict();
const HISTORY = 50;
const TEST_EVERY_MS = 10_000;

const TEST_INPUT = {
  messages: [{ role: "user", content: "Quanto fa 17 + 25? Rispondi con il JSON." }],
  max_tokens: 50,
  response_format: {
    type: "json_schema" as const,
    json_schema: { name: "prova", strict: true as const, schema: { type: "object" as const, properties: { result: { type: "integer" } }, required: ["result"], additionalProperties: false } },
  },
};
/** Che cosa correggere, per stato del fornitore */
const HELP: Record<number, string> = {
  400: "Richiesta non accettata. Con GPT-5 mini serve AGENTIC_LLM_REASONING=minimal; con un modello che non ragiona va lasciata vuota.",
  401: "Chiave rifiutata. Copiala di nuovo dalla pagina della risorsa, nel file server/.env.",
  403: "Accesso negato. Controlla le regole di rete della risorsa.",
  404: "Indirizzo o deployment sbagliato. L'indirizzo finisce con /openai/v1 e AGENTIC_LLM_MODEL è il nome del deployment.",
  429: "Troppe richieste, o quota del deployment troppo bassa.",
};

/** Una richiesta vera e piccola. I guasti sono il risultato della prova, non errori della pagina. */
async function testModel(): Promise<{ ok: boolean; message: string }> {
  const { llmBaseUrl, llmApiKey } = config.agentic;
  const { body, maxTokens } = siteBody(TEST_INPUT);
  const start = Date.now();
  let settle: (tokens: unknown) => void = () => {};
  try {
    settle = reserveBudget("admin", body, maxTokens);
    const json = await readJson(await callUpstream(llmBaseUrl, llmApiKey, body, undefined, Object.keys(HELP).map(Number)));
    settle(json?.usage?.total_tokens || undefined);
    const text = json?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || text.replace(/\s/g, "") !== '{"result":42}') return { ok: false, message: "Il modello risponde, ma non con il risultato atteso." };
    return { ok: true, message: `Funziona: risposta giusta in ${((Date.now() - start) / 1000).toFixed(1).replace(".", ",")} secondi.` };
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    if (err.code === "budget_exhausted") return { ok: false, message: "Il limite di oggi è finito: la prova non è partita." };
    if (err.code === "upstream_error") settle(0);
    return { ok: false, message: HELP[err.status] ?? `${err.message}.` };
  }
}

async function aiView() {
  const { llmBaseUrl, llmModel, llmReasoning, llmReasoningRooms, dailyRequests, dailyTokens } = config.agentic;
  const today = budgetToday();
  const [companies, guide, history, rows] = await Promise.all([
    aiSwitchOn("companies"),
    aiSwitchOn("guide"),
    prisma.aiSwitch.findMany({ orderBy: { id: "desc" }, take: HISTORY }),
    prisma.company.findMany({ where: { OR: [{ aiEnabled: true }, { aiRequested: true }], NOT: closedCompany }, orderBy: { name: "asc" } }),
  ]);
  const usage = await usageOf(prisma, rows);
  return {
    configured: siteModelReady(),
    host: URL.canParse(llmBaseUrl) ? new URL(llmBaseUrl).host : null,
    model: llmModel || null,
    reasoning: llmReasoning ? { guide: llmReasoning, rooms: llmReasoningRooms! } : null,
    switches: { companies, guide },
    history: history.map(({ id, target, on, changedBy, createdAt }) => ({ id, target, on, changedBy, createdAt: createdAt.toISOString() })),
    today: { requests: today.requests, maxRequests: dailyRequests, tokens: today.tokens, maxTokens: dailyTokens },
    companies: rows.map((c) => ({ id: c.id, name: c.name, enabled: c.aiEnabled, requested: c.aiRequested, ...usage.get(c.id)!.aiCreations })),
  };
}

export async function adminAiRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateAdmin };
  let lastTest = 0;

  app.get("/ai", auth, aiView);

  app.post("/ai/switch", auth, async (request) => {
    const { target, on } = parse(switchBody, request.body);
    if ((await aiSwitchOn(target)) !== on) {
      const { email: changedBy } = await prisma.admin.findUniqueOrThrow({ where: { id: request.adminId } });
      await prisma.aiSwitch.create({ data: { target, on, changedBy } });
    }
    return aiView();
  });

  app.post("/ai/test", auth, async () => {
    if (!siteModelReady()) throw new AppError(503, "llm_not_configured", "La nostra IA non è configurata: non c'è niente da provare");
    const wait = lastTest + TEST_EVERY_MS - Date.now();
    if (wait > 0) throw new AppError(429, "rate_limited", "Una prova ogni 10 secondi: riprova tra poco", { "Retry-After": String(Math.ceil(wait / 1000)) });
    lastTest = Date.now();
    return testModel();
  });
}
