// Rate limit senza IP (docs/dati.md): chiavi basate su email o token
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import rateLimit from "@fastify/rate-limit";
import { AppError } from "./errors.js";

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

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
export const isValidInviteToken = (token: unknown): boolean => typeof token === "string" && TOKEN_RE.test(token);

// Token non valido: chiave fissa, così token inventati non creano bucket nuovi
const tokenKey = (prefix: string) => (req: FastifyRequest) => {
  const token = (req.params as any)?.token;
  return isValidInviteToken(token) ? `${prefix}:${token}` : `${prefix}:invalid`;
};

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

// Registrazione: limite per email (non più una chiave unica per tutto il sito)
export const registerLimit = {
  hook: "preHandler" as const,
  max: 5,
  timeWindow: "1 hour",
  keyGenerator: (req: FastifyRequest) => {
    const email = (req.body as any)?.email;
    return typeof email === "string" ? `register:${email.trim().toLowerCase()}` : "register:anon";
  },
};

// Limite globale di sicurezza sulle registrazioni: contatore in memoria a finestra fissa
const REGISTER_GLOBAL_MAX = 200;
const REGISTER_GLOBAL_WINDOW_MS = 60 * 60 * 1000;
let registerWindowStart = Date.now();
let registerWindowCount = 0;

export async function registerWindowGuard() {
  const now = Date.now();
  if (now - registerWindowStart >= REGISTER_GLOBAL_WINDOW_MS) {
    registerWindowStart = now;
    registerWindowCount = 0;
  }
  registerWindowCount++;
  if (registerWindowCount > REGISTER_GLOBAL_MAX) {
    const retry = Math.max(1, Math.ceil((registerWindowStart + REGISTER_GLOBAL_WINDOW_MS - now) / 1000));
    throw new AppError(429, "rate_limited", "Troppe richieste, riprova tra poco", { "Retry-After": String(retry) });
  }
}
export const registerGlobalGuard = registerWindowGuard;

// Endpoint azienda: chiave dall'hash dell'header Authorization (indipendente dall'ordine con authenticate)
const companyKey = (req: FastifyRequest) =>
  "company:" + createHash("sha256").update(String(req.headers.authorization ?? "")).digest("hex").slice(0, 16);
export const companyLimit = { max: 120, timeWindow: "1 minute", keyGenerator: companyKey };
export const companyCreateLimit = { max: 30, timeWindow: "1 minute", keyGenerator: companyKey };
// Cambio password: come il login, 5 tentativi al minuto per sessione azienda (la password attuale va provata)
export const companyPasswordLimit = { max: 5, timeWindow: "1 minute", keyGenerator: companyKey };

// Portale candidato e amministrazione: chiavi con prefisso proprio (bucket separati dalle aziende)
const emailKey = (prefix: string) => (req: FastifyRequest) => {
  const email = (req.body as any)?.email;
  return typeof email === "string" ? `${prefix}:${email.trim().toLowerCase()}` : `${prefix}:anon`;
};
export const candidateRegisterLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 hour", keyGenerator: emailKey("cand-register") };
export const candidateLoginLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 minute", keyGenerator: emailKey("cand-login") };
export const adminLoginLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 minute", keyGenerator: emailKey("admin-login") };
export const singleLoginLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 minute", keyGenerator: emailKey("single-login") };
// Reinvio verifica: 3/ora per account (chiave dall'hash dell'header Authorization)
export const verifyResendLimit = {
  max: 3,
  timeWindow: "1 hour",
  keyGenerator: (req: FastifyRequest) =>
    "cand-resend:" + createHash("sha256").update(String(req.headers.authorization ?? "")).digest("hex").slice(0, 16),
};
// Verifica codice: senza IP, chiave fissa globale
export const verifyCodeLimit = { max: 30, timeWindow: "1 hour", keyGenerator: () => "cand-verify:global" };

export const playLimit = { max: 60, timeWindow: "1 minute", keyGenerator: tokenKey("play") };
export const eventsLimit = { max: 2, timeWindow: "1 second", keyGenerator: tokenKey("events") };
