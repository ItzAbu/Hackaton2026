// Abbonamento visto dall'azienda (/api/company/plan): consumo e richiesta di un altro piano. Lo cambia solo l'amministratore.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyLimit } from "../middleware/rate-limit.js";
import { PLAN_IDS, planView, usageOf } from "../services/plans.js";

const requestBody = z.object({ plan: z.enum(PLAN_IDS) }).strict();

export async function companyPlanRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const view = async (id: string) => {
    const company = await prisma.company.findUniqueOrThrow({ where: { id } });
    return planView(company, (await usageOf(prisma, [company])).get(id)!);
  };

  app.get("/plan", auth, async (request) => view(request.companyId));

  app.post("/plan/request", auth, async (request) => {
    const { plan } = parse(requestBody, request.body);
    const { count } = await prisma.company.updateMany({ where: { id: request.companyId, plan: { not: plan } }, data: { planRequested: plan } });
    if (count === 0) throw new AppError(409, "conflict", "Hai già questo piano");
    return view(request.companyId);
  });
}
