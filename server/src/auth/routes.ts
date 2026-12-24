import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, ONE_LINE, parse } from "../middleware/errors.js";
import { companyLimit, companyPasswordLimit } from "../middleware/rate-limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const nameBody = z.object({ name: z.string().trim().min(1).max(120).regex(...ONE_LINE) });
// Stessa regola di lunghezza della registrazione account (candidate-routes)
const passwordBody = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(10).max(200) });

const publicCompany = (c: { id: string; name: string; email: string }) => ({ id: c.id, name: c.name, email: c.email });

export async function authRoutes(app: FastifyInstance) {
  // Le aziende non si registrano più da sole: prima si crea un account utente, poi si invia la richiesta azienda
  app.post("/register", async () => {
    throw new AppError(403, "forbidden", "La registrazione delle aziende avviene dall'area utente");
  });

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const company = await prisma.company.findUnique({ where: { id: request.companyId } });
    if (!company) throw new AppError(401, "unauthorized", "Token non valido");
    return { company: publicCompany(company), member: request.member };
  });

  app.patch("/me", { preHandler: app.authenticate, config: { rateLimit: companyLimit } }, async (request) => {
    const body = parse(nameBody, request.body);
    const company = await prisma.company.findUnique({ where: { id: request.companyId } });
    if (!company) throw new AppError(401, "unauthorized", "Token non valido");
    const updated = await prisma.company.update({ where: { id: company.id }, data: { name: body.name } });
    return { company: publicCompany(updated) };
  });

  // 400 e non 401: il 401 nel portale vuol dire sessione scaduta
  app.post("/password", { preHandler: app.authenticate, config: { rateLimit: companyPasswordLimit } }, async (request) => {
    const body = parse(passwordBody, request.body);
    const company = await prisma.company.findUnique({ where: { id: request.companyId } });
    if (!company) throw new AppError(401, "unauthorized", "Token non valido");
    if (!(await verifyPassword(body.currentPassword, company.passwordHash))) {
      throw new AppError(400, "invalid_password", "La password attuale non è corretta");
    }
    const data = { passwordHash: await hashPassword(body.newPassword) };
    // Il vecchio hash nel filtro: se l'azienda è stata chiusa in questo momento, il cambio non la riapre.
    // Anche l'account proprietario apre l'area azienda: la vecchia password non deve restare valida lì
    await prisma.$transaction([
      prisma.company.update({ where: { id: company.id, passwordHash: company.passwordHash }, data }),
      prisma.candidateAccount.updateMany({ where: { ownedCompany: { id: company.id } }, data }),
    ]).catch((err) => {
      if (err?.code === "P2025") throw new AppError(401, "unauthorized", "Token non valido");
      throw err;
    });
    // Il cambio chiude tutte le sessioni, anche questa: i token nuovi (come nel login) servono a chi ha appena cambiato la password
    return {
      company: signToken(app, company.id, "company", data.passwordHash),
      ...(company.ownerAccountId && { candidate: signToken(app, company.ownerAccountId, "candidate", data.passwordHash) }),
    };
  });
}
