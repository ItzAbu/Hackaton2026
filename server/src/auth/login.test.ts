import Fastify from "fastify";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../db/client.js";
import { registerErrorHandler } from "../middleware/errors.js";
import { registerRateLimit } from "../middleware/rate-limit.js";
import { loginRoutes } from "./login-routes.js";
import { hashPassword } from "./password.js";
import { registerAuth } from "./plugin.js";

const suffix = `${Date.now()}`;
const mail = (name: string) => `test-login-${name}-${suffix}@example.com`;
const password = "password-principale";
const companyPassword = "password-azienda";
const app = Fastify();
const ids: Record<string, string> = {};

const login = (email: string, pwd: string) => app.inject({ method: "POST", url: "/api/login", payload: { email, password: pwd } });
// ruolo -> id contenuto nel token
const subjects = (body: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(body).map(([key, token]) => {
      const payload = app.jwt.verify<{ sub: string; role: string }>(token);
      expect(payload.role).toBe(key);
      return [key, payload.sub];
    }),
  );

beforeAll(async () => {
  registerErrorHandler(app);
  await registerRateLimit(app);
  await registerAuth(app);
  await app.register(loginRoutes, { prefix: "/api" });
  await app.ready();

  const passwordHash = await hashPassword(password);
  const companyHash = await hashPassword(companyPassword);
  ids.admin = (await prisma.admin.create({ data: { email: mail("admin"), passwordHash } })).id;
  ids.candidate = (await prisma.candidateAccount.create({ data: { name: "C", email: mail("cand"), passwordHash } })).id;
  ids.company = (await prisma.company.create({ data: { name: "A", email: mail("company"), passwordHash } })).id;
  ids.owner = (await prisma.candidateAccount.create({ data: { name: "O", email: mail("owner"), passwordHash } })).id;
  ids.owned = (await prisma.company.create({ data: { name: "B", email: mail("owner"), passwordHash: companyHash, ownerAccountId: ids.owner } })).id;
});

afterAll(async () => {
  const where = { email: { endsWith: `-${suffix}@example.com` } };
  await prisma.company.deleteMany({ where });
  await prisma.candidateAccount.deleteMany({ where });
  await prisma.admin.deleteMany({ where });
  await app.close();
  await prisma.$disconnect();
});

describe("login unico", () => {
  it("admin, candidato e azienda senza account: un solo token", async () => {
    for (const [name, key] of [["admin", "admin"], ["cand", "candidate"], ["company", "company"]] as const) {
      const res = await login(mail(name).toUpperCase(), password);
      expect(res.statusCode).toBe(200);
      expect(subjects(res.json())).toEqual({ [key]: ids[key] });
    }
  });

  it("proprietario di azienda: due token con la password dell'account, solo azienda con la sua", async () => {
    expect(subjects((await login(mail("owner"), password)).json())).toEqual({ candidate: ids.owner, company: ids.owned });
    expect(subjects((await login(mail("owner"), companyPassword)).json())).toEqual({ company: ids.owned });
  });

  it("password errata o email inesistente 401", async () => {
    for (const name of ["admin", "cand", "nessuno"]) {
      const res = await login(mail(name), "sbagliata-123");
      expect(res.statusCode).toBe(401);
      expect(res.body).toContain("Email o password non corretti");
    }
  });

  it("sesto tentativo in un minuto 429", async () => {
    for (let i = 0; i < 5; i++) expect((await login(mail("limite"), "sbagliata")).statusCode).toBe(401);
    expect((await login(mail("limite"), "sbagliata")).statusCode).toBe(429);
  });

  it("oltre 100 tentativi al minuto dallo stesso IP: 429, uguale per email esistenti o no", async () => {
    const from = (email: string, remoteAddress: string) =>
      app.inject({ method: "POST", url: "/api/login", payload: { email, password: "x" }, remoteAddress });
    // Email non valide: consumano il limite senza confronti di password
    for (let i = 0; i < 100; i++) expect((await from(`non-valida-${i}`, "203.0.113.9")).statusCode).toBe(400);
    const [known, unknown] = [await from(mail("company"), "203.0.113.9"), await from(mail("mai-vista"), "203.0.113.9")];
    expect([known.statusCode, unknown.statusCode]).toEqual([429, 429]);
    expect(known.body).toBe(unknown.body);
    expect((await from(mail("mai-vista"), "203.0.113.10")).statusCode).toBe(401);
  }, 60_000);

  it("al massimo tre confronti insieme, gli altri login aspettano; oltre 100 in coda 429", async () => {
    let now = 0;
    let peak = 0;
    const spy = vi.spyOn(bcrypt, "compare").mockImplementation(async () => {
      peak = Math.max(peak, ++now);
      await new Promise((r) => setTimeout(r, 20));
      now--;
      return false;
    });
    try {
      const codes = await Promise.all(
        Array.from({ length: 110 }, (_, i) =>
          app.inject({ method: "POST", url: "/api/login", payload: { email: mail(`coda${i}`), password: "x" }, remoteAddress: `198.51.100.${i % 5}` }),
        ),
      ).then((all) => all.map((r) => r.statusCode));
      expect(peak).toBe(3);
      expect(codes.filter((c) => c === 401).length).toBeGreaterThanOrEqual(100);
      expect(codes.every((c) => c === 401 || c === 429)).toBe(true);
    } finally {
      spy.mockRestore();
    }
    // La coda si svuota: il login torna a funzionare
    expect((await login(mail("cand"), password)).statusCode).toBe(200);
  }, 60_000);
});
