// Rate limit: nel database solo chiavi da email o token; gli IP restano in memoria (docs/dati.md)
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import rateLimit, { normalizeIP } from "@fastify/rate-limit";
import { config } from "../config.js";
import { AppError } from "./errors.js";
import { DbRateLimitStore } from "./rate-limit-store.js";

/** IP con cui contare un visitatore: dall'header di CLIENT_IP_HEADER se contiene un IP solo, altrimenti dalla connessione */
export function clientIp(req: FastifyRequest): string {
  const value = config.clientIpHeader && String(req.headers[config.clientIpHeader] ?? "").trim();
  return normalizeIP(value && isIP(value) ? value : req.ip);
}

// Limite per IP a finestra fissa, solo in memoria. IPv6 contato per rete /64.
// shortcut: su Netlify ogni istanza ha i suoi contatori, da spostare su un servizio condiviso se non basta
export function ipLimit(max: number, windowMs: number) {
  let start = 0;
  const hits = new Map<string, number>();
  return (req: FastifyRequest) => {
    const now = Date.now();
    // Il tetto alla mappa evita che riempia la memoria
    if (now - start >= windowMs || hits.size >= 50_000) {
      start = now;
      hits.clear();
    }
    const ip = clientIp(req);
    const count = (hits.get(ip) ?? 0) + 1;
    hits.set(ip, count);
    if (count > max) {
      const retry = Math.max(1, Math.ceil((start + windowMs - now) / 1000));
      throw new AppError(429, "rate_limited", "Troppe richieste, riprova tra poco", { "Retry-After": String(retry) });
    }
  };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// Valori larghi: una scuola intera può stare dietro un solo IP
const API_PER_IP = 6000; // al minuto: 100 candidati, ognuno al massimo di playLimit
const loginPerIp = ipLimit(100, MINUTE);
const verifyPerIp = ipLimit(300, HOUR);
const demoPerIp = ipLimit(60, HOUR);
const forgotPerIp = ipLimit(100, HOUR);
const resetPerIp = ipLimit(100, HOUR);
const registerPerIp = ipLimit(20, HOUR);

// Controlla l'IP prima di calcolare la chiave: oltre il limite lo store non viene toccato
const afterIp = (check: (req: FastifyRequest) => void, key: (req: FastifyRequest) => string) => (req: FastifyRequest) => {
  check(req);
  return key(req);
};

export async function registerRateLimit(app: FastifyInstance) {
  const apiPerIp = ipLimit(API_PER_IP, MINUTE);
  // Prima dello store: token inventati non creano righe senza fine. Si guarda la rotta e non l'URL, che può essere codificato
  app.addHook("onRequest", async (req) => {
    if (req.routeOptions.url?.startsWith("/api")) apiPerIp(req);
  });
  await app.register(rateLimit, {
    global: false,
    store: DbRateLimitStore,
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

// Limite globale di sicurezza sulle registrazioni: contatore in memoria a finestra fissa.
// Si chiama solo con dati già validi: le richieste vuote non devono fermare tutti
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
// Contatore a parte: sfogliare le pagine non deve consumare il limite di inviti, stanze e giochi
export const companyCreateLimit = { max: 30, timeWindow: "1 minute", keyGenerator: (req: FastifyRequest) => `create-${companyKey(req)}` };
// Controllo della bozza mentre l'azienda scrive (circa uno al secondo): contatore a parte, non consuma quello generale
export const companyCheckLimit = { max: 90, timeWindow: "1 minute", keyGenerator: (req: FastifyRequest) => `check-${companyKey(req)}` };
// Cambio password: come il login, 5 tentativi al minuto per azienda (la password attuale va provata).
// preHandler: deve girare dopo authenticate, così la chiave è l'id e un nuovo login non azzera il limite
export const companyPasswordLimit = {
  hook: "preHandler" as const,
  max: 5,
  timeWindow: "1 minute",
  keyGenerator: (req: FastifyRequest) => `company-password:${req.companyId}`,
};

// Portale candidato e amministrazione: chiavi con prefisso proprio (bucket separati dalle aziende)
const emailKey = (prefix: string) => (req: FastifyRequest) => {
  const email = (req.body as any)?.email;
  return typeof email === "string" ? `${prefix}:${email.trim().toLowerCase()}` : `${prefix}:anon`;
};
export const candidateRegisterLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 hour", keyGenerator: afterIp(registerPerIp, emailKey("cand-register")) };
export const singleLoginLimit = { hook: "preHandler" as const, max: 5, timeWindow: "1 minute", keyGenerator: afterIp(loginPerIp, emailKey("single-login")) };
// Reinvio verifica: 3/ora per account (preHandler: dopo authenticateCandidate)
export const verifyResendLimit = {
  hook: "preHandler" as const,
  max: 3,
  timeWindow: "1 hour",
  keyGenerator: (req: FastifyRequest) => `cand-resend:${req.candidateAccountId}`,
};
// Portale: limite per account
export const portalLimit = {
  hook: "preHandler" as const,
  max: 60,
  timeWindow: "1 minute",
  keyGenerator: (req: FastifyRequest) => `portal:${req.candidateAccountId}`,
};
// Verifica codice: chiave dall'hash del codice (così nessuno blocca la verifica degli altri), più il limite per IP in memoria
export const verifyCodeLimit = {
  hook: "preHandler" as const,
  max: 30,
  timeWindow: "1 hour",
  keyGenerator: afterIp(
    verifyPerIp,
    (req) => "cand-verify:" + createHash("sha256").update(String((req.body as any)?.code ?? "")).digest("hex"),
  ),
};

// Recupero password: 3 email all'ora per indirizzo; il cambio col codice ha una chiave per codice, come la verifica
export const forgotLimit = { hook: "preHandler" as const, max: 3, timeWindow: "1 hour", keyGenerator: afterIp(forgotPerIp, emailKey("password-forgot")) };
export const resetLimit = {
  hook: "preHandler" as const,
  max: 10,
  timeWindow: "1 hour",
  keyGenerator: afterIp(
    resetPerIp,
    (req) => "password-reset:" + createHash("sha256").update(String((req.body as any)?.code ?? "")).digest("hex"),
  ),
};

// Demo pubblica: 60 avvii all'ora per IP in memoria, più un tetto di 200 all'ora per tutto il sito nel database (senza IP)
export const demoLimit = { max: 200, timeWindow: "1 hour", keyGenerator: afterIp(demoPerIp, () => "demo:all") };

export const playLimit = { max: 60, timeWindow: "1 minute", keyGenerator: tokenKey("play") };
export const eventsLimit = { max: 2, timeWindow: "1 second", keyGenerator: tokenKey("events") };
