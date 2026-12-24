// Abbonamenti visti dall'amministratore: modifiche con lo storico e riepilogo per la pagina Guadagni.
import type { Company, Prisma } from "@prisma/client";
import { z } from "zod";
import { closedCompany } from "../auth/password.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { PLANS, PLAN_IDS, changedMeanwhile, planOf, romeDay } from "../services/plans.js";

const RENEWAL_DAYS = 30;

export const planChangeBody = z
  .object({
    plan: z.enum(PLAN_IDS),
    planStatus: z.enum(["active", "suspended"]),
    planRenewsAt: z.iso.date().nullable(),
    aiEnabled: z.boolean(),
    planRequested: z.null(), // l'amministratore può solo archiviare la richiesta
  })
  .partial()
  .strict();

const asText = (v: string | boolean | Date | null) => (v === null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

/** Cambia l'abbonamento e scrive nello storico solo ciò che è cambiato davvero. */
export async function changePlan(companyId: string, adminId: string, { planRenewsAt, ...rest }: z.infer<typeof planChangeBody>) {
  const [before, { email: changedBy }] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.admin.findUniqueOrThrow({ where: { id: adminId } }),
  ]);
  if (!before) throw new AppError(404, "not_found", "Azienda non trovata");
  const data = {
    ...rest,
    ...(planRenewsAt !== undefined && { planRenewsAt: planRenewsAt && new Date(planRenewsAt) }),
    // assegnato il piano chiesto, la richiesta è chiusa
    ...(rest.plan && rest.plan === before.planRequested && { planRequested: null }),
  } as Partial<Pick<Company, "plan" | "planStatus" | "planRenewsAt" | "planRequested" | "aiEnabled">>;
  const changes = (Object.keys(data) as (keyof typeof data)[])
    .map((field) => ({ companyId, changedBy, field, before: asText(before[field]), after: asText(data[field] ?? null) }))
    .filter((c) => c.before !== c.after);
  if (changes.length === 0) return;
  // i valori letti nel filtro: due modifiche insieme non scrivono uno storico falso
  const { plan, planStatus, planRequested, aiEnabled } = before;
  const where = { id: companyId, plan, planStatus, planRequested, aiEnabled, planRenewsAt: before.planRenewsAt };
  await prisma.$transaction([prisma.company.update({ where, data: { ...data, ...(rest.aiEnabled !== undefined && { aiRequested: false }) } }), prisma.planChange.createMany({ data: changes })]).catch((err) => {
    if (changedMeanwhile(err)) throw new AppError(409, "conflict", "L'abbonamento è cambiato in questo momento: ricarica la pagina");
    throw err;
  });
}

export async function planHistory(companyId: string) {
  const rows = await prisma.planChange.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, take: 100 });
  return rows.map(({ id, field, before, after, changedBy, createdAt }) => ({ id, field, before, after, changedBy, createdAt: createdAt.toISOString() }));
}

/** Abbonamenti per piano, valore annuo di quelli attivi (non sono incassi) e rinnovi vicini o già passati. */
export async function getSubscriptions() {
  const where: Prisma.CompanyWhereInput = { email: { not: config.demoCompanyEmail }, NOT: closedCompany };
  const until = new Date(romeDay());
  until.setUTCDate(until.getUTCDate() + RENEWAL_DAYS);
  const [groups, renewals] = await Promise.all([
    prisma.company.groupBy({ by: ["plan", "planStatus"], where, _count: { _all: true } }),
    prisma.company.findMany({
      where: { ...where, planStatus: "active", planRenewsAt: { lte: until } },
      orderBy: { planRenewsAt: "asc" },
      select: { id: true, name: true, plan: true, planRenewsAt: true },
    }),
  ]);
  const count = (plan: string, status: string) => groups.find((g) => g.plan === plan && g.planStatus === status)?._count._all ?? 0;
  const plans = PLANS.map((p) => {
    const active = count(p.id, "active");
    return { plan: p.id, name: p.name, active, suspended: count(p.id, "suspended"), yearlyValueEur: active * p.yearlyPriceEur };
  });
  return {
    plans,
    yearlyValueEur: plans.reduce((sum, p) => sum + p.yearlyValueEur, 0),
    renewals: renewals.map((c) => ({ id: c.id, name: c.name, plan: planOf(c.plan).id, planRenewsAt: asText(c.planRenewsAt)! })),
  };
}
