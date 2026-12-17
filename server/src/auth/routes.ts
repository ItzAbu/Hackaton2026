import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { loginLimit } from "../middleware/rate-limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const email = z.string().trim().toLowerCase().email().max(254);
const loginBody = z.object({ email, password: z.string().min(1).max(128) });

const publicCompany = (c: { id: string; name: string; email: string }) => ({ id: c.id, name: c.name, email: c.email });

// Hash fittizio calcolato una volta: login con email inesistente costa quanto uno reale
const dummyHash = hashPassword("password-fittizia-non-valida");

export async function authRoutes(app: FastifyInstance) {
  const sign = (companyId: string) => signToken(app, companyId, "company");

  // Le aziende non si registrano più da sole: prima si crea un account utente, poi si invia la richiesta azienda
  app.post("/register", async () => {
    throw new AppError(403, "forbidden", "La registrazione delle aziende avviene dall'area utente");
  });

  app.post("/login", { config: { rateLimit: loginLimit } }, async (request) => {
    const body = parse(loginBody, request.body);
    const company = await prisma.company.findUnique({ where: { email: body.email } });
    const ok = await verifyPassword(body.password, company ? company.passwordHash : await dummyHash);
    if (!company || !ok) throw new AppError(401, "unauthorized", "Email o password non corretti");
    return { token: sign(company.id), company: publicCompany(company) };
  });

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const company = await prisma.company.findUnique({ where: { id: request.companyId } });
    if (!company) throw new AppError(401, "unauthorized", "Token non valido");
    return { company: publicCompany(company) };
  });
}
