// Rotte di amministrazione (/api/admin): solo aggregati e anagrafica delle aziende.
// Il login admin è registrato altrove.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { closedHash, isClosed, openHash } from "../auth/password.js";
import { config } from "../config.js";
import { AppError, parse } from "../middleware/errors.js";
import { prisma } from "../db/client.js";
import { deleteForClosedCompany, listAdminCandidates } from "./candidates.js";
import { contents, contentSchema } from "./content.js";
import { changePlan, getSubscriptions, planChangeBody, planHistory } from "./plans.js";
import { getCompanyDetail, getOverview, listCompanies, listReviews } from "./stats.js";

const overviewQuery = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) });
const companiesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["createdAt", "invites", "lastActivity"]).default("createdAt"),
});
const candidatesQuery = z.object({
  companyId: z.string().trim().min(1).max(64).optional(),
  q: z.string().trim().max(100).optional().transform((v) => v || undefined),
  status: z.enum(["invited", "consented", "playing", "finished", "interrupted", "expired"]).optional(),
  deletion: z.literal("1").optional().transform((v) => v === "1"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
const reviewsQuery = z.object({
  author: z.enum(["company", "candidate", "all"]).default("all"),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

/** Chiude o riapre un'azienda; ripetere la stessa azione non cambia nulla. */
async function setCompanyClosed(id: string, closed: boolean) {
  const company = await prisma.company.findUnique({ where: { id }, select: { email: true, passwordHash: true } });
  if (!company) throw new AppError(404, "not_found", "Azienda non trovata");
  if (closed && company.email === config.demoCompanyEmail) {
    throw new AppError(403, "forbidden", "Questa azienda ospita la demo pubblica: non si può chiudere");
  }
  if (isClosed(company) === closed) return;
  const { count } = await prisma.company.updateMany({
    where: { id, passwordHash: company.passwordHash },
    data: { passwordHash: closed ? closedHash(company.passwordHash) : openHash(company.passwordHash) },
  });
  if (count !== 1) throw new AppError(409, "conflict", "La password dell'azienda è cambiata in questo momento: riprova");
}

export async function adminRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateAdmin };

  app.get("/overview", auth, async (request) => {
    const { days } = parse(overviewQuery, request.query);
    return getOverview(days);
  });

  app.get("/companies", auth, async (request) => {
    const { q, sort } = parse(companiesQuery, request.query);
    return { companies: await listCompanies(q || undefined, sort) };
  });

  app.get("/companies/:id", auth, async (request) => {
    const { id } = request.params as { id: string };
    const detail = await getCompanyDetail(id);
    if (!detail) throw new AppError(404, "not_found", "Azienda non trovata");
    const candidatesCount = await prisma.candidate.count({ where: { companyId: id } });
    return { ...detail, candidatesCount, planChanges: await planHistory(id) };
  });

  app.patch("/companies/:id/plan", auth, async (request, reply) => {
    await changePlan((request.params as { id: string }).id, request.adminId, parse(planChangeBody, request.body));
    return reply.status(204).send();
  });

  app.get("/subscriptions", auth, getSubscriptions);

  for (const [action, closed] of [["close", true], ["reopen", false]] as const) {
    app.post(`/companies/:id/${action}`, auth, async (request) => {
      await setCompanyClosed((request.params as { id: string }).id, closed);
      return { closed };
    });
  }

  app.get("/candidates", auth, async (request) => {
    return listAdminCandidates(parse(candidatesQuery, request.query));
  });

  app.delete("/candidates/:id", auth, async (request, reply) => {
    await deleteForClosedCompany((request.params as { id: string }).id);
    return reply.status(204).send();
  });

  app.get("/reviews", auth, async (request) => {
    const { author, rating } = parse(reviewsQuery, request.query);
    return listReviews(author, rating);
  });

  app.get("/content/:id", auth, async (request, reply) => {
    const { id } = request.params as { id: string };
    const content = contents.get(id);
    if (!content) throw new AppError(404, "not_found", "Contenuto non trovato");
    reply.header("cache-control", "no-store");
    return contentSchema.parse(content);
  });
}
