import { config } from "../config.js";
import type { Db } from "../db/client.js";
import { purgeDemo } from "../routes/demo.js";
import { sessionMaxSec } from "../services/game.js";

const SIX_HOURS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Limite di riserva (secondi) per sessioni di una stanza non più in catalogo. */
const FALLBACK_LIMIT_SEC = 24 * 60 * 60;

/**
 * Cancella (cascade su sessione, risposte, eventi) i candidati:
 *  a) con sessione finita da più di retentionDays;
 *  b) mai partiti (nessuna Session o startedAt null) con invito scaduto da più di retentionDays;
 *  c) con sessione avviata e mai chiusa (finishedAt null) il cui startedAt è più vecchio di
 *     retentionDays + limite di tempo della stanza (la sessione non può più essere in corso);
 *  d) della demo pubblica, creati da più di 24 ore (da più di 2 ore quando si raggiunge il tetto: routes/demo.ts).
 * Cancella anche le righe DeletedInvite, il registro degli accessi e le richieste azienda rifiutate più vecchi
 * di retentionDays, gli inviti nel team mai accettati e scaduti da 30 giorni, i messaggi non spediti dopo 7 giorni e i contatori del rate limit scaduti.
 * Restituisce solo il totale dei candidati cancellati.
 */
export async function purgeExpired(db: Db, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - config.retentionDays * DAY_MS);

  const finished = await db.candidate.deleteMany({
    where: { session: { is: { finishedAt: { lt: cutoff } } } },
  });

  const neverStarted = await db.candidate.deleteMany({
    where: {
      inviteExpiresAt: { lt: cutoff },
      OR: [{ session: { is: null } }, { session: { is: { startedAt: null } } }],
    },
  });

  const open = await db.session.findMany({
    where: { finishedAt: null, startedAt: { lt: cutoff } },
    select: { candidateId: true, roomId: true, startedAt: true, extraTimePct: true },
  });
  const abandonedIds = open
    .filter((s) => {
      // Partite v2: tempi delle stanze (con il tempo in più) più il budget di pausa
      const limitSec = sessionMaxSec(s) ?? FALLBACK_LIMIT_SEC;
      return s.startedAt!.getTime() < cutoff.getTime() - limitSec * 1000;
    })
    .map((s) => s.candidateId);
  const abandoned = abandonedIds.length
    ? await db.candidate.deleteMany({ where: { id: { in: abandonedIds } } })
    : { count: 0 };

  const demo = await purgeDemo(db, new Date(now.getTime() - DAY_MS));

  await db.deletedInvite.deleteMany({ where: { deletedAt: { lt: cutoff } } });
  await db.accessLog.deleteMany({ where: { at: { lt: cutoff } } });
  await db.companyRequest.deleteMany({ where: { status: "rejected", reviewedAt: { lt: cutoff } } });
  await db.companyMember.deleteMany({ where: { joinedAt: null, inviteExpiresAt: { lt: new Date(now.getTime() - 30 * DAY_MS) } } });
  await db.pendingMail.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 7 * DAY_MS) } } });
  await db.rateLimitHit.deleteMany({ where: { resetAt: { lt: now } } });
  return finished.count + neverStarted.count + abandoned.count + demo;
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
