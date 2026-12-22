import { config } from "../config.js";
import type { Db } from "../db/client.js";
import { DEMO_DOMAIN } from "../routes/demo.js";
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
 *  d) della demo pubblica, creati da più di 24 ore.
 * Cancella anche le righe DeletedInvite e le richieste azienda rifiutate più vecchie di retentionDays
 * e i contatori del rate limit scaduti.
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
    select: { candidateId: true, roomId: true, startedAt: true },
  });
  const abandonedIds = open
    .filter((s) => {
      // Partite v2: tempi delle 5 stanze più il budget di pausa
      const limitSec = sessionMaxSec(s.roomId) ?? FALLBACK_LIMIT_SEC;
      return s.startedAt!.getTime() < cutoff.getTime() - limitSec * 1000;
    })
    .map((s) => s.candidateId);
  const abandoned = abandonedIds.length
    ? await db.candidate.deleteMany({ where: { id: { in: abandonedIds } } })
    : { count: 0 };

  // Anche l'azienda deve essere quella della demo: un'azienda vera può invitare qualunque indirizzo
  const demo = await db.candidate.deleteMany({
    where: {
      email: { endsWith: DEMO_DOMAIN },
      company: { email: config.demoCompanyEmail },
      createdAt: { lt: new Date(now.getTime() - DAY_MS) },
    },
  });

  await db.deletedInvite.deleteMany({ where: { deletedAt: { lt: cutoff } } });
  await db.companyRequest.deleteMany({ where: { status: "rejected", reviewedAt: { lt: cutoff } } });
  await db.rateLimitHit.deleteMany({ where: { resetAt: { lt: now } } });
  return finished.count + neverStarted.count + abandoned.count + demo.count;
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
