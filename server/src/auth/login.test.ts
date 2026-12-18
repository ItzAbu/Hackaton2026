import Fastify from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
});
