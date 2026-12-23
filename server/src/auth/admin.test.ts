import Fastify from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { registerErrorHandler } from "../middleware/errors.js";
import { registerRateLimit } from "../middleware/rate-limit.js";
import { adminAuthRoutes } from "./admin-routes.js";
import { loginRoutes } from "./login-routes.js";
import { hashPassword } from "./password.js";
import { registerAuth, signToken } from "./plugin.js";

const suffix = `${Date.now()}`;
const email = `test-admin-${suffix}@example.com`;
const password = "password-admin-lunga";
let app: Awaited<ReturnType<typeof build>>;

async function build() {
  const a = Fastify();
  registerErrorHandler(a);
  await registerRateLimit(a);
  await registerAuth(a);
  await a.register(adminAuthRoutes, { prefix: "/api/admin" });
  await a.register(loginRoutes, { prefix: "/api" });
  a.get("/solo-admin", { preHandler: a.authenticateAdmin }, async () => ({ ok: true }));
  await a.ready();
  return a;
}

beforeAll(async () => {
  app = await build();
  await prisma.admin.create({ data: { email, passwordHash: await hashPassword(password) } });
});

afterAll(async () => {
  await prisma.admin.deleteMany({ where: { email: { startsWith: `test-admin-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("admin", () => {
  it("login ok e me", async () => {
    const res = await app.inject({ method: "POST", url: "/api/login", payload: { email: email.toUpperCase(), password } });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(typeof body.admin).toBe("string");
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    const me = await app.inject({ method: "GET", url: "/api/admin/me", headers: { authorization: `Bearer ${body.admin}` } });
    expect(me.statusCode).toBe(200);
    expect(me.json().admin.email).toBe(email);
  });

  it("password errata o email inesistente 401", async () => {
    const bad = await app.inject({ method: "POST", url: "/api/login", payload: { email, password: "sbagliata-123" } });
    expect(bad.statusCode).toBe(401);
    const none = await app.inject({ method: "POST", url: "/api/login", payload: { email: `nessuno-${suffix}@example.com`, password } });
    expect(none.statusCode).toBe(401);
  });

  it("me senza token o con token di altro ruolo 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/admin/me" })).statusCode).toBe(401);
    const other = signToken(app, "qualcuno", "candidate");
    const res = await app.inject({ method: "GET", url: "/api/admin/me", headers: { authorization: `Bearer ${other}` } });
    expect(res.statusCode).toBe(401);
  });

  it("amministratore cancellato o con password cambiata: il token non vale più, su nessuna rotta", async () => {
    const row = await prisma.admin.create({ data: { email: `test-admin-${suffix}-ex@example.com`, passwordHash: "x" } });
    const headers = { authorization: `Bearer ${signToken(app, row.id, "admin", "x")}` };
    const status = async () => (await app.inject({ method: "GET", url: "/solo-admin", headers })).statusCode;
    expect(await status()).toBe(200);
    await prisma.admin.update({ where: { id: row.id }, data: { passwordHash: "y" } });
    expect(await status()).toBe(401);
    await prisma.admin.update({ where: { id: row.id }, data: { passwordHash: "x" } });
    await prisma.admin.delete({ where: { id: row.id } });
    expect(await status()).toBe(401);
  });

  it("sesto login in un minuto 429", async () => {
    let last = await app.inject({ method: "POST", url: "/api/login", payload: { email, password: "sbagliata-1" } });
    for (let i = 0; i < 5; i++) last = await app.inject({ method: "POST", url: "/api/login", payload: { email, password: "sbagliata-2" } });
    expect(last.statusCode).toBe(429);
  });
});
