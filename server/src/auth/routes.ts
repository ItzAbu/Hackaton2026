import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { loginLimit, registerLimit, registerWindowGuard } from "../middleware/rate-limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const email = z.string().trim().toLowerCase().email().max(254);
const registerBody = z.object({
  company: z.string().trim().min(2).max(80),
  email,
  password: z.string().min(8).max(128),
});
const loginBody = z.object({ email, password: z.string().min(1).max(128) });

const publicCompany = (c: { id: string; name: string; email: string }) => ({ id: c.id, name: c.name, email: c.email });

// Hash fittizio calcolato una volta: login con email inesistente costa quanto uno reale
const dummyHash = hashPassword("password-fittizia-non-valida");

export async function authRoutes(app: FastifyInstance) {
  const sign = (companyId: string) => signToken(app, companyId, "company");

  app.post("/register", { config: { rateLimit: registerLimit }, preHandler: [registerWindowGuard] }, async (request, reply) => {
    const body = parse(registerBody, request.body);
    const existing = await prisma.company.findUnique({ where: { email: body.email } });
    if (existing) throw new AppError(409, "conflict", "Email già registrata");
    const company = await prisma.company.create({
      data: { name: body.company, email: body.email, passwordHash: await hashPassword(body.password) },
    });
    return reply.status(201).send({ token: sign(company.id), company: publicCompany(company) });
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
