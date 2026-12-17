// Rate limit senza IP (docs/dati.md): chiavi basate su email o token
import type { FastifyInstance, FastifyRequest } from "fastify";
import rateLimit from "@fastify/rate-limit";

export async function registerRateLimit(app: FastifyInstance) {
  await app.register(rateLimit, {
    global: false,
    // Chiave di default fissa: nessun IP
    keyGenerator: () => "global",
    errorResponseBuilder: (_request, context) => {
      const err: any = new Error("Troppe richieste, riprova tra poco");
      err.statusCode = 429;
      err.retryAfter = Math.max(1, Math.ceil(context.ttl / 1000));
      return err;
    },
  });
}

const tokenKey = (req: FastifyRequest) => String((req.params as any)?.token ?? "anon");

// hook preHandler: la chiave usa il body, che in onRequest non è ancora letto
export const loginLimit = {
  hook: "preHandler" as const,
  max: 5,
  timeWindow: "1 minute",
  keyGenerator: (req: FastifyRequest) => {
    const email = (req.body as any)?.email;
    return typeof email === "string" ? `login:${email.trim().toLowerCase()}` : "login:anon";
  },
};

export const registerLimit = { max: 20, timeWindow: "1 minute", keyGenerator: () => "register" };
export const playLimit = { max: 60, timeWindow: "1 minute", keyGenerator: (req: FastifyRequest) => `play:${tokenKey(req)}` };
export const eventsLimit = { max: 2, timeWindow: "1 second", keyGenerator: (req: FastifyRequest) => `events:${tokenKey(req)}` };
