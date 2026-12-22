// Rotte di amministrazione (/api/admin): solo aggregati e anagrafica delle aziende.
// Il login admin è registrato altrove.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError, parse } from "../middleware/errors.js";
import { prisma } from "../db/client.js";
import { listAdminCandidates } from "./candidates.js";
import { contents, contentSchema } from "./content.js";
import { getCompanyDetail, getOverview, listCompanies, listReviews } from "./stats.js";

const overviewQuery = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) });
const companiesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["createdAt", "invites", "lastActivity"]).default("createdAt"),
});
const candidatesQuery = z.object({
  companyId: z.string().trim().min(1).max(64).optional(),
  q: z.string().trim().max(100).optional().transform((v) => v || undefined),
  status: z.enum(["invited", "consented", "playing", "finished", "expired"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
const reviewsQuery = z.object({
  author: z.enum(["company", "candidate", "all"]).default("all"),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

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
    return { ...detail, candidatesCount };
  });

  app.get("/candidates", auth, async (request) => {
    return listAdminCandidates(parse(candidatesQuery, request.query));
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
