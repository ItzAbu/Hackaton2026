import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHmac } from "node:crypto";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { isClosed } from "./password.js";

// Tre tipi di utente, un solo segreto JWT: il campo role impedisce di usare un token nell'area sbagliata.
// I token aziendali emessi prima di questa modifica non hanno role: valgono come "company".
export type Role = "company" | "candidate" | "admin";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
    authenticateCandidate: (request: FastifyRequest) => Promise<void>;
    authenticateAdmin: (request: FastifyRequest) => Promise<void>;
  }
  interface FastifyRequest {
    companyId: string;
    candidateAccountId: string;
    adminId: string;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role?: Role; pwd?: string; iat?: number };
    user: { sub: string; role?: Role; pwd?: string; iat?: number };
  }
}

// Impronta della password dentro il token: cambiata la password, i token emessi prima non valgono più
const passwordMark = (passwordHash: string) =>
  createHmac("sha256", config.jwtSecret).update(`session|${passwordHash}`).digest("base64url").slice(0, 22);

// Il server passa sempre passwordHash. issuedAt (secondi): per un token ricavato da un altro, così scadono insieme
export function signToken(app: FastifyInstance, sub: string, role: Role, passwordHash?: string, issuedAt?: number): string {
  const pwd = passwordHash === undefined ? undefined : passwordMark(passwordHash);
  return app.jwt.sign({ sub, role, pwd, iat: issuedAt }, role === "admin" ? { expiresIn: "4h" } : undefined);
}

function findUser(role: Role, id: string): Promise<{ passwordHash: string } | null> {
  const query = { where: { id }, select: { passwordHash: true } } as const;
  if (role === "admin") return prisma.admin.findUnique(query);
  return role === "candidate" ? prisma.candidateAccount.findUnique(query) : prisma.company.findUnique(query);
}

async function verifyRole(request: FastifyRequest, role: Role): Promise<string> {
  const unauthorized = new AppError(401, "unauthorized", "Token assente, scaduto o non valido");
  const { sub, role: tokenRole = "company", pwd } = await request.jwtVerify<{ sub: string; role?: Role; pwd?: string }>().catch(() => {
    throw unauthorized;
  });
  if (!sub || tokenRole !== role) throw unauthorized;
  const user = await findUser(role, sub);
  // shortcut: i token senza impronta (emessi prima del 23/12/2026) valgono fino alla scadenza, 12 ore; poi si può renderla obbligatoria
  // Per questo le aziende chiuse si controllano a parte
  if (!user || isClosed(user) || (pwd !== undefined && pwd !== passwordMark(user.passwordHash))) throw unauthorized;
  return sub;
}

/** Email di chi ha fatto l'accesso all'area azienda, da scrivere nelle decisioni e nel registro. Unico punto da cambiare con più utenti per azienda. */
export async function actorOf(request: FastifyRequest): Promise<string> {
  return (await prisma.company.findUniqueOrThrow({ where: { id: request.companyId }, select: { email: true } })).email;
}

export async function registerAuth(app: FastifyInstance) {
  await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: "12h" } });
  app.decorateRequest("companyId", "");
  app.decorateRequest("candidateAccountId", "");
  app.decorateRequest("adminId", "");
  app.decorate("authenticate", async (request: FastifyRequest) => {
    request.companyId = await verifyRole(request, "company");
  });
  app.decorate("authenticateCandidate", async (request: FastifyRequest) => {
    request.candidateAccountId = await verifyRole(request, "candidate");
  });
  app.decorate("authenticateAdmin", async (request: FastifyRequest) => {
    request.adminId = await verifyRole(request, "admin");
  });
}
