// Piani e limiti delle aziende (docs/proposte/abbonamenti.md). Unica fonte sul server; la copia per le pagine è
// web/src/company/plans.ts e plans.test.ts le confronta.
import type { Company, Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";

/** null = senza limite */
export const PLANS = [
  { id: "starter", name: "Starter", yearlyPriceEur: 490, candidatesPerMonth: 50, games: 3, rooms: 5, aiPerMonth: 10 },
  { id: "pro", name: "Pro", yearlyPriceEur: 1490, candidatesPerMonth: 250, games: 8, rooms: 20, aiPerMonth: 50 },
  { id: "enterprise", name: "Enterprise", yearlyPriceEur: 3990, candidatesPerMonth: null, games: null, rooms: null, aiPerMonth: 200 },
] as const;
export const PLAN_IDS = PLANS.map((p) => p.id);
export const planOf = (id: string) => PLANS.find((p) => p.id === id) ?? PLANS[0];

export type PlanResource = "invites" | "games" | "rooms" | "aiCreations";
type Usage = Record<PlanResource, { used: number; max: number | null }>;
type PlanFields = Pick<Company, "id" | "plan" | "planStatus" | "planRenewsAt" | "planRequested" | "aiEnabled" | "aiRequested">;

/** Giorno in Italia, "2026-12-31". */
export const romeDay = (d = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
/** Ultimo istante di un giorno in Italia: la mezzanotte dopo è alle 22 UTC con l'ora legale, alle 23 con quella solare. */
export function romeDayEnd(day: string): Date {
  const next = Date.parse(day) + 24 * 3600_000;
  const summer = new Date(next - 2 * 3600_000);
  return new Date((romeDay(summer) === day ? next - 3600_000 : summer.getTime()) - 1);
}
export const thisMonth = () => romeDay().slice(0, 7);

/** Primo giorno del mese prossimo: da lì inviti e creazioni ripartono da zero. */
export function monthResetsOn(): string {
  const [year, month] = thisMonth().split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

/** Consumo di ogni azienda dell'elenco, con i limiti del suo piano. */
export async function usageOf(db: Prisma.TransactionClient, companies: Pick<Company, "id" | "plan">[]): Promise<Map<string, Usage>> {
  const companyId = { in: companies.map((c) => c.id) };
  const months = await db.usage.findMany({ where: { companyId, month: thisMonth() } });
  const games = await db.customGame.groupBy({ by: ["companyId"], where: { companyId, archivedAt: null }, _count: { _all: true } });
  // una riga per stanza, qualunque sia il numero di versioni
  const rooms = await db.customRoom.groupBy({ by: ["companyId", "rootId"], where: { companyId, archivedAt: null } });
  return new Map(companies.map(({ id, plan }) => {
    const limits = planOf(plan);
    const month = months.find((m) => m.companyId === id);
    return [id, {
      invites: { used: month?.invites ?? 0, max: limits.candidatesPerMonth },
      games: { used: games.find((g) => g.companyId === id)?._count._all ?? 0, max: limits.games },
      rooms: { used: rooms.filter((r) => r.companyId === id).length, max: limits.rooms },
      aiCreations: { used: month?.aiCreations ?? 0, max: limits.aiPerMonth },
    }];
  }));
}

/** Abbonamento e consumo, come li vedono l'azienda e l'amministratore. */
export const planView = (c: PlanFields, usage: Usage) => ({
  plan: planOf(c.plan).id,
  planStatus: c.planStatus as "active" | "suspended",
  planRenewsAt: c.planRenewsAt?.toISOString().slice(0, 10) ?? null,
  planRequested: c.planRequested,
  aiEnabled: c.aiEnabled,
  aiRequested: c.aiRequested,
  resetsOn: monthResetsOn(),
  usage,
});

const longDate = (day: string) => new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "UTC" }).format(new Date(day));
const NOUNS = { invites: "inviti", games: "giochi attivi", rooms: "stanze", aiCreations: "creazioni con l'IA" };

function limitError(plan: string, resource: PlanResource, used: number, max: number, wanted: number) {
  const monthly = resource === "invites" || resource === "aiCreations";
  const left = Math.max(0, max - used);
  const message = [
    `Il piano ${planOf(plan).name} comprende ${max} ${NOUNS[resource]}${monthly ? " al mese" : ""} e ne hai già ${used}.`,
    wanted > 1 && `Ne servono ${wanted}, ${left === 1 ? "resta 1 posto" : `restano ${left} posti`}: non ne abbiamo creato nessuno.`,
    monthly ? `Il conto riparte il ${longDate(monthResetsOn())}.` : "Per fare posto archivia qualcosa.",
    "Un piano più grande si chiede in Impostazioni.",
  ].filter(Boolean).join(" ");
  return new AppError(403, "plan_limit", message, undefined, { limit: { resource, used, max, resetsOn: monthly ? monthResetsOn() : null } });
}

export const PLAN_SUSPENDED = "L'abbonamento è sospeso: non puoi creare inviti, giochi, stanze o bozze con la nostra IA. Il resto funziona come prima.";
export const AI_NOT_ENABLED = "La nostra IA non è attiva per la tua azienda: si chiede in Impostazioni. Intanto puoi usare la tua chiave.";

/** Qualcosa è cambiato tra la lettura e la scrittura (altra richiesta, modifica dell'amministratore): si rilegge e si riprova. */
export const changedMeanwhile = (err: unknown) => ["P2025", "P2002"].includes((err as { code?: string }).code ?? "");
const MAX_ATTEMPTS = 50; // ogni tentativo a vuoto vuol dire che un'altra richiesta è passata

/**
 * Crea qualcosa solo se l'abbonamento lo permette, contandolo nella stessa transazione: se nel frattempo il posto è stato preso
 * la transazione si annulla. Tutte le operazioni partono insieme e non a callback, che su SQLite si blocca quando altri scrivono.
 * `create` può dare più operazioni: la creazione è l'ultima, quelle prima la fermano se falliscono.
 * `wanted`: quanti ne servono in tutto (gruppo di inviti); se ne crea e se ne conta comunque uno per chiamata.
 */
export async function withinPlan<T>(companyId: string, resource: PlanResource, create?: () => Prisma.PrismaPromise<T> | [...Prisma.PrismaPromise<unknown>[], Prisma.PrismaPromise<T>], wanted = 1): Promise<T> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new AppError(404, "not_found", "Azienda non trovata");
    if (company.planStatus === "suspended") {
      throw new AppError(403, "plan_suspended", PLAN_SUSPENDED);
    }
    if (resource === "aiCreations" && !company.aiEnabled) {
      throw new AppError(403, "ai_not_enabled", AI_NOT_ENABLED);
    }
    const taken = await activeWhere(companyId, resource); // prima del conto: chi arriva dopo fa fallire la scrittura
    const { used, max } = (await usageOf(prisma, [company])).get(companyId)![resource];
    if (max !== null && used + wanted > max) throw limitError(company.plan, resource, used, max, wanted);
    try {
      const results = await prisma.$transaction([...reserve(company, resource, taken, max, wanted), ...(create ? [create()].flat() : [])]);
      return results.at(-1) as T;
    } catch (err) {
      // l'id di una creazione con l'IA c'è già, o la posizione dell'invito è stata chiusa: riprovare non serve
      if (!changedMeanwhile(err) || ["AiCreation", "Position"].includes((err as { meta?: { modelName?: string } }).meta?.modelName ?? "")) throw err;
    }
  }
  throw new AppError(409, "conflict", "Troppe richieste insieme: riprova");
}

/** Condizione "nessun gioco o stanza in più di quelli attivi adesso". */
async function activeWhere(companyId: string, resource: PlanResource): Promise<Prisma.CompanyWhereInput> {
  const where = { companyId, archivedAt: null };
  if (resource === "games") {
    const games = await prisma.customGame.findMany({ where, select: { id: true } });
    return { customGames: { none: { archivedAt: null, id: { notIn: games.map((g) => g.id) } } } };
  }
  if (resource === "rooms") {
    const rooms = await prisma.customRoom.findMany({ where, distinct: ["rootId"], select: { rootId: true } });
    return { customRooms: { none: { archivedAt: null, rootId: { notIn: rooms.map((r) => r.rootId) } } } };
  }
  return {};
}

/** Operazioni che bloccano la riga dell'azienda e falliscono (P2025) se intanto il piano è cambiato o il posto è stato preso. */
function reserve({ id, plan, aiEnabled }: Company, resource: PlanResource, taken: Prisma.CompanyWhereInput, max: number | null, wanted: number): Prisma.PrismaPromise<unknown>[] {
  const lock = prisma.company.update({ where: { id, plan, aiEnabled, planStatus: "active" }, data: { id }, select: { id: true } });
  if (resource === "games" || resource === "rooms") {
    // dopo il blocco e non insieme: su Postgres solo un'istruzione nuova vede ciò che è stato scritto durante l'attesa
    return max === null ? [lock] : [lock, prisma.company.update({ where: { id, AND: taken }, data: { id }, select: { id: true } })];
  }
  const key = { companyId: id, month: thisMonth() };
  return [
    lock,
    prisma.usage.upsert({ where: { companyId_month: key }, create: key, update: {} }),
    prisma.usage.update({
      where: { companyId_month: key, ...(max !== null && { [resource]: { lte: max - wanted } }) },
      data: { [resource]: { increment: 1 } },
    }),
  ];
}

/** Conta una creazione con la nostra IA, da chiamare prima di interrogare il modello. Errori 403: plan_limit, plan_suspended, ai_not_enabled. */
export const consumeAiCreation = <T>(companyId: string, create?: () => Prisma.PrismaPromise<T>): Promise<T> => withinPlan(companyId, "aiCreations", create);
