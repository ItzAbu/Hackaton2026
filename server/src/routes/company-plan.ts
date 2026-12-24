// Abbonamento visto dall'azienda (/api/company/plan): consumo e richiesta di un altro piano o della nostra IA. Lo cambia solo l'amministratore.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyLimit } from "../middleware/rate-limit.js";
import { PLAN_IDS, planView, usageOf } from "../services/plans.js";

const requestBody = z.union([z.object({ plan: z.enum(PLAN_IDS) }).strict(), z.object({ ai: z.literal(true) }).strict()]);

export async function companyPlanRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const view = async (id: string) => {
    const company = await prisma.company.findUniqueOrThrow({ where: { id } });
    return planView(company, (await usageOf(prisma, [company])).get(id)!);
  };

  app.get("/plan", auth, async (request) => view(request.companyId));

  app.post("/plan/request", auth, async (request) => {
    const wanted = parse(requestBody, request.body);
    const [where, data] = "ai" in wanted ? [{ aiEnabled: false }, { aiRequested: true }] : [{ plan: { not: wanted.plan } }, { planRequested: wanted.plan }];
    const { count } = await prisma.company.updateMany({ where: { id: request.companyId, ...where }, data });
    if (count === 0) throw new AppError(409, "conflict", "ai" in wanted ? "La nostra IA è già attiva" : "Hai già questo piano");
    return view(request.companyId);
  });
}
