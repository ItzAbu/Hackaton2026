import Fastify from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { registerErrorHandler } from "../middleware/errors.js";
import { registerRateLimit } from "../middleware/rate-limit.js";
import { registerAuth } from "./plugin.js";
import { authRoutes } from "./routes.js";
import { loginRoutes } from "./login-routes.js";
import { post, registerCompany } from "../routes/test-helpers.js";

const suffix = `${Date.now()}`;
const prefix = `test-settings-${suffix}`;
const oldPassword = "una-password-lunga";
const newPassword = "una-password-nuova-123";
let app: Awaited<ReturnType<typeof build>>;

async function build() {
  const a = Fastify();
  registerErrorHandler(a);
  await registerRateLimit(a);
  await registerAuth(a);
  await a.register(authRoutes, { prefix: "/api/auth" });
  await a.register(loginRoutes, { prefix: "/api" });
  await a.ready();
  return a;
}

const patch = (url: string, payload: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "PATCH", url, payload: payload as any, headers });

beforeAll(async () => {
  app = await build();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("impostazioni azienda", () => {
  it("PATCH /me cambia il nome (con spazi tolti) e rifiuta il nome vuoto", async () => {
    const auth = await registerCompany(app, `${prefix}-name@example.com`, "Vecchio Nome");
    const ok = await patch("/api/auth/me", { name: "  Nuovo Nome Srl " }, auth);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().company.name).toBe("Nuovo Nome Srl");
    const row = await prisma.company.findUnique({ where: { email: `${prefix}-name@example.com` } });
    expect(row?.name).toBe("Nuovo Nome Srl");
    const empty = await patch("/api/auth/me", { name: "   " }, auth);
    expect(empty.statusCode).toBe(400);
  });

  it("POST /password cambia la password: la vecchia non entra più, la nuova sì", async () => {
    const email = `${prefix}-pwd@example.com`;
    const auth = await registerCompany(app, email);
    const wrong = await post(app, "/api/auth/password", { currentPassword: "sbagliata-123", newPassword }, auth);
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().error).toBe("invalid_password");
    const short = await post(app, "/api/auth/password", { currentPassword: oldPassword, newPassword: "corta" }, auth);
    expect(short.statusCode).toBe(400);
    const changed = await post(app, "/api/auth/password", { currentPassword: oldPassword, newPassword }, auth);
    expect(changed.statusCode).toBe(204);
    const oldLogin = await post(app, "/api/login", { email, password: oldPassword });
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = await post(app, "/api/login", { email, password: newPassword });
    expect(newLogin.statusCode).toBe(200);
  });

  it("senza token 401 su entrambi gli endpoint", async () => {
    expect((await patch("/api/auth/me", { name: "Qualcuno" })).statusCode).toBe(401);
    expect((await post(app, "/api/auth/password", { currentPassword: oldPassword, newPassword })).statusCode).toBe(401);
  });
});
