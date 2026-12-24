// Conto delle creazioni con la nostra IA (docs/proposte/abbonamenti.md). Una creazione può avere più richieste con lo stesso id:
// si conta alla prima, si restituisce se il modello non dà nulla. Lo stato è nel database, così regge un riavvio.
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { changedMeanwhile, consumeAiCreation, thisMonth } from "./plans.js";

export const MAX_REQUESTS = 3;
/** Oltre questo tempo (il triplo di quello massimo del modello) la richiesta non è più in corso: il server si è fermato */
const STALE_MS = 10 * 60_000;
const KEEP_MS = 24 * 60 * 60_000;

/** Una richiesta in corso. `since` la distingue dalle altre con lo stesso id. */
interface Run { companyId: string; id: string; since: Date }

/** Toglie la creazione dal conto, una volta sola: se la richiesta non è più quella, non cambia nulla. */
async function refund({ companyId, id, since }: Run, month: string): Promise<void> {
  await prisma.$transaction([
    prisma.aiCreation.delete({ where: { companyId_id: { companyId, id }, delivered: false, runningSince: since } }),
    prisma.usage.update({ where: { companyId_month: { companyId, month } }, data: { aiCreations: { decrement: 1 } } }),
  ]).catch((err) => {
    if (!changedMeanwhile(err)) throw err;
  });
}

/** Restituisce le creazioni rimaste a metà quando il server si è fermato e cancella gli id vecchi. */
export async function settleStale(companyId: string): Promise<void> {
  const stale = { companyId, runningSince: { lt: new Date(Date.now() - STALE_MS) } };
  for (const c of await prisma.aiCreation.findMany({ where: { ...stale, delivered: false } })) {
    await refund({ companyId, id: c.id, since: c.runningSince! }, c.month);
  }
  await prisma.aiCreation.updateMany({ where: { ...stale, delivered: true }, data: { runningSince: null } });
  await prisma.aiCreation.deleteMany({ where: { companyId, runningSince: null, createdAt: { lt: new Date(Date.now() - KEEP_MS) } } });
}

/** Apre una richiesta: la prima di un id conta una creazione, le altre no. Errori 403 come consumeAiCreation, 409 se l'id è in uso o finito. */
export async function openCreation(companyId: string, id: string): Promise<Run> {
  await settleStale(companyId);
  const since = new Date();
  const known = () => prisma.aiCreation.findUnique({ where: { companyId_id: { companyId, id } } });
  if (!(await known())) {
    try {
      await consumeAiCreation(companyId, () => prisma.aiCreation.create({ data: { companyId, id, month: thisMonth(), runningSince: since } }));
      return { companyId, id, since };
    } catch (err) {
      if (!(await known())) throw err; // altrimenti una richiesta uguale è arrivata un attimo prima
    }
  }
  const { count } = await prisma.aiCreation.updateMany({
    where: { companyId, id, runningSince: null, requests: { lt: MAX_REQUESTS } },
    data: { requests: { increment: 1 }, runningSince: since },
  });
  if (count) return { companyId, id, since };
  throw new AppError(409, "conflict", (await known())?.runningSince ? "L'IA sta già scrivendo questa creazione" : "Per questa creazione non si possono fare altre richieste: iniziane una nuova");
}

/** Il modello ha dato qualcosa. Da chiamare prima di mandare la risposta: false se intanto la creazione è stata restituita. */
export async function keepCreation({ companyId, id, since }: Run): Promise<boolean> {
  const { count } = await prisma.aiCreation.updateMany({ where: { companyId, id, runningSince: since }, data: { delivered: true, runningSince: null } });
  return count === 1;
}

/** Il modello non ha dato nulla. true se la creazione torna disponibile; false se era una correzione e la prima risposta c'è già stata. */
export async function dropCreation(run: Run): Promise<boolean> {
  const { companyId, id, since } = run;
  const row = await prisma.aiCreation.findUnique({ where: { companyId_id: { companyId, id } } });
  if (row && !row.delivered) await refund(run, row.month);
  else await prisma.aiCreation.updateMany({ where: { companyId, id, runningSince: since }, data: { runningSince: null } });
  return !row?.delivered;
}
