import { createHash } from "node:crypto";
import Fastify from "fastify";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { registerErrorHandler } from "./errors.js";
import { DbRateLimitStore, hashKey } from "./rate-limit-store.js";
import { registerRateLimit } from "./rate-limit.js";

const suffix = `${Date.now()}`;
const incr = (store: DbRateLimitStore, key: string, win: number) =>
  new Promise<{ current: number; ttl: number }>((res, rej) => store.incr(key, (e, r) => (e ? rej(e) : res(r!)), win));

afterAll(async () => {
  await prisma.rateLimitHit.deleteMany({ where: { key: { startsWith: "t-rl:" } } });
});

describe("DbRateLimitStore", () => {
  it("conta, non salva la chiave in chiaro e riparte dopo la finestra", async () => {
    const store = new DbRateLimitStore();
    const key = `t-rl:mario-${suffix}@example.com`;
    expect((await incr(store, key, 150)).current).toBe(1);
    expect((await incr(store, key, 150)).current).toBe(2);
    const rows = await prisma.rateLimitHit.findMany({ where: { key: hashKey(key) } });
    expect(rows).toHaveLength(1);
    expect(rows[0].key).not.toContain("mario");
    // Senza il segreto del server l'hash non si ricostruisce
    expect(rows[0].key).not.toContain(createHash("sha256").update(key).digest("hex"));
    await new Promise((r) => setTimeout(r, 200));
    expect((await incr(store, key, 150)).current).toBe(1);
  });

  it("richieste insieme contano una alla volta: passano tutte quelle entro il limite", async () => {
    const store = new DbRateLimitStore();
    const key = `t-rl:insieme-${suffix}`;
    await incr(store, key, 60_000);
    const seen = await Promise.all(Array.from({ length: 10 }, () => incr(store, key, 60_000)));
    expect(seen.map((r) => r.current).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("due istanze dell'app condividono il contatore del login: la sesta prova riceve 429", async () => {
    const mk = async () => {
      const app = Fastify();
      registerErrorHandler(app);
      await registerRateLimit(app);
      app.post("/x", { config: { rateLimit: { max: 5, timeWindow: "1 minute", keyGenerator: () => `t-rl:login-${suffix}` } } }, async () => ({ ok: true }));
      await app.ready();
      return app;
    };
    const [a, b] = [await mk(), await mk()];
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await (i % 2 ? b : a).inject({ method: "POST", url: "/x" })).statusCode);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("senza database risponde 503 (fail-closed)", async () => {
    const store = new DbRateLimitStore();
    const orig = prisma.rateLimitHit.update;
    (prisma.rateLimitHit as any).update = () => Promise.reject(new Error("db giù"));
    try {
      await expect(incr(store, `t-rl:x-${suffix}`, 1000)).rejects.toMatchObject({ statusCode: 503 });
    } finally {
      (prisma.rateLimitHit as any).update = orig;
    }
  });
});
