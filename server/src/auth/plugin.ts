import type { FastifyInstance, FastifyRequest } from "fastify";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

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
    payload: { sub: string; role?: Role };
    user: { sub: string; role?: Role };
  }
}

export function signToken(app: FastifyInstance, sub: string, role: Role): string {
  return app.jwt.sign({ sub, role }, role === "admin" ? { expiresIn: "4h" } : undefined);
}

async function verifyRole(request: FastifyRequest, role: Role): Promise<string> {
  try {
    const payload = await request.jwtVerify<{ sub: string; role?: Role }>();
    if (!payload.sub || (payload.role ?? "company") !== role) throw new Error("ruolo non valido");
    return payload.sub;
  } catch {
    throw new AppError(401, "unauthorized", "Token assente, scaduto o non valido");
  }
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
