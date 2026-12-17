import { config } from "../config.js";
import type { Db } from "../db/client.js";

const SIX_HOURS = 6 * 60 * 60 * 1000;

/**
 * Cancella i candidati la cui sessione è finita da più di retentionDays (cascade su sessione, risposte, eventi)
 * e le righe DeletedInvite più vecchie di retentionDays.
 * Restituisce solo il numero di candidati cancellati (DeletedInvite non è contato).
 */
export async function purgeExpired(db: Db, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - config.retentionDays * 24 * 60 * 60 * 1000);
  const res = await db.candidate.deleteMany({
    where: { session: { is: { finishedAt: { lt: cutoff } } } },
  });
  await db.deletedInvite.deleteMany({ where: { deletedAt: { lt: cutoff } } });
  return res.count;
}

export function startRetentionJob(db: Db): NodeJS.Timeout {
  const run = () => {
    purgeExpired(db).catch((err) => console.error("Pulizia dati scaduti fallita:", err));
  };
  run();
  const timer = setInterval(run, SIX_HOURS);
  timer.unref();
  return timer;
}
