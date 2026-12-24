import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHmac } from "node:crypto";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { isClosed } from "./password.js";
import { canUse, routeKey, type TeamRole } from "./permissions.js";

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
    /** Chi usa l'area azienda: l'account dell'azienda (owner) o un membro del team */
    member: { email: string; role: TeamRole };
    candidateAccountId: string;
    adminId: string;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role?: Role; pwd?: string; iat?: number; member?: string };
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

/** Token azienda di un membro del team: porta la riga del team e l'impronta della SUA password (quella del suo account). */
export const signMemberToken = (app: FastifyInstance, member: { id: string; companyId: string }, passwordHash: string, issuedAt?: number) =>
  app.jwt.sign({ sub: member.companyId, role: "company", member: member.id, pwd: passwordMark(passwordHash), iat: issuedAt });

function findUser(role: Role, id: string): Promise<{ passwordHash: string; email: string } | null> {
  const query = { where: { id }, select: { passwordHash: true, email: true } } as const;
  if (role === "admin") return prisma.admin.findUnique(query);
  return role === "candidate" ? prisma.candidateAccount.findUnique(query) : prisma.company.findUnique(query);
}

const unauthorized = () => new AppError(401, "unauthorized", "Token assente, scaduto o non valido");

async function verifyRole(request: FastifyRequest, role: Role) {
  const { sub, role: tokenRole = "company", pwd, member } = await request
    .jwtVerify<{ sub: string; role?: Role; pwd?: string; member?: string }>()
    .catch(() => {
      throw unauthorized();
    });
  if (!sub || tokenRole !== role) throw unauthorized();
  if (role === "company" && member !== undefined) return { sub, ...(await findMember(sub, member, pwd)) };
  const user = await findUser(role, sub);
  // shortcut: i token senza impronta (emessi prima del 23/12/2026) valgono fino alla scadenza, 12 ore; poi si può renderla obbligatoria
  // Per questo le aziende chiuse si controllano a parte
  if (!user || isClosed(user) || (pwd !== undefined && pwd !== passwordMark(user.passwordHash))) throw unauthorized();
  return { sub, email: user.email, teamRole: "owner" as TeamRole };
}

/** Membro del team: appartenenza, ruolo, password e chiusura si rileggono a ogni richiesta, quindi chi è tolto perde l'accesso subito. */
async function findMember(companyId: string, id: string, pwd?: string): Promise<{ email: string; teamRole: TeamRole }> {
  const row = await prisma.companyMember.findUnique({
    where: { id },
    select: { companyId: true, email: true, role: true, account: { select: { passwordHash: true } }, company: { select: { passwordHash: true } } },
  });
  if (!row?.account || row.companyId !== companyId || isClosed(row.company) || pwd !== passwordMark(row.account.passwordHash)) throw unauthorized();
  // Un ruolo sconosciuto nel database vale come sola lettura
  return { email: row.email, teamRole: row.role === "recruiter" ? "recruiter" : "viewer" };
}

/** Email di chi ha fatto l'accesso all'area azienda, da scrivere nelle decisioni e nel registro. */
export const actorOf = (request: FastifyRequest): string => request.member.email;

export async function registerAuth(app: FastifyInstance) {
  await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: "12h" } });
  app.decorateRequest("companyId", "");
  app.decorateRequest("member");
  app.decorateRequest("candidateAccountId", "");
  app.decorateRequest("adminId", "");
  app.decorate("authenticate", async (request: FastifyRequest) => {
    const { sub, email, teamRole } = await verifyRole(request, "company");
    if (!canUse(teamRole, routeKey(request.method, request.routeOptions.url))) {
      throw new AppError(403, "forbidden", "Il tuo ruolo nel team non permette questa azione");
    }
    request.companyId = sub;
    request.member = { email, role: teamRole };
  });
  app.decorate("authenticateCandidate", async (request: FastifyRequest) => {
    request.candidateAccountId = (await verifyRole(request, "candidate")).sub;
  });
  app.decorate("authenticateAdmin", async (request: FastifyRequest) => {
    request.adminId = (await verifyRole(request, "admin")).sub;
  });
}
