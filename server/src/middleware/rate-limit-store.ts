// Store di @fastify/rate-limit sul database: i contatori valgono per tutte le istanze (Netlify Functions).
import { createHmac } from "node:crypto";
import { config } from "../config.js";
import { prisma } from "../db/client.js";

// Chiave salvata = HMAC-SHA256 con il segreto del server: senza segreto non si risale all'email provandole tutte.
// Gli IP non arrivano mai qui, nemmeno in hash: vedi ipLimit in rate-limit.ts
export function hashKey(key: string): string {
  const prefix = key.split(":")[0].slice(0, 32);
  return `${prefix}:${createHmac("sha256", config.jwtSecret).update(`rate-limit:${key}`).digest("hex")}`;
}

// Cancella le righe scadute ogni tanto (circa una richiesta su 200)
const CLEANUP_ODDS = 200;

export class DbRateLimitStore {
  constructor(_options?: unknown) {}

  incr(rawKey: string, cb: (err: Error | null, res?: { current: number; ttl: number }) => void, timeWindow: number) {
    this.hit(hashKey(rawKey), timeWindow).then(
      (res) => cb(null, res),
      // Fail-closed: se il DB non risponde la richiesta fallisce con 503, mai "senza limite".
      // Vale anche per demo/play: senza DB non funzionano comunque.
      (err) => cb(Object.assign(new Error("Servizio non disponibile, riprova tra poco", { cause: err }), { statusCode: 503 })),
    );
  }

  // shortcut: incremento e lettura sono due query; a finestra scaduta due richieste simultanee possono contare 1 invece di 2 (errore di una richiesta, solo al bordo), da passare a SQL raw se serve esattezza
  private async hit(key: string, timeWindow: number) {
    const now = new Date();
    if (Math.random() * CLEANUP_ODDS < 1) {
      prisma.rateLimitHit.deleteMany({ where: { resetAt: { lt: now } } }).catch(() => {});
    }
    // Incremento atomico sulla finestra ancora valida
    const upd = await prisma.rateLimitHit.updateMany({
      where: { key, resetAt: { gt: now } },
      data: { count: { increment: 1 } },
    });
    if (upd.count === 0) {
      // Riga assente o scaduta: nuova finestra da 1
      const resetAt = new Date(now.getTime() + timeWindow);
      await prisma.rateLimitHit.upsert({ where: { key }, create: { key, count: 1, resetAt }, update: { count: 1, resetAt } });
    }
    const row = await prisma.rateLimitHit.findUniqueOrThrow({ where: { key } });
    return { current: row.count, ttl: Math.max(1, row.resetAt.getTime() - now.getTime()) };
  }

  child(_routeOptions?: unknown) {
    return new DbRateLimitStore();
  }
}
