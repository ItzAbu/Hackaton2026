import Fastify from "fastify";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { signToken } from "./plugin.js";
import { outbox } from "../mail/mailer.js";
import { registerErrorHandler } from "../middleware/errors.js";
import { registerRateLimit } from "../middleware/rate-limit.js";
import { candidateRoutes } from "../routes/candidates.js";
import { candidateAuthRoutes } from "./candidate-routes.js";
import { loginRoutes } from "./login-routes.js";
import { registerAuth } from "./plugin.js";
import { authRoutes } from "./routes.js";

const suffix = `${Date.now()}`;
const email = `test-cand-${suffix}@example.com`;
const password = "una-password-lunga";
let app: Awaited<ReturnType<typeof build>>;
let token = "";
let companyToken = "";
let accountId = "";

async function build() {
  const a = Fastify();
  registerErrorHandler(a);
  await registerRateLimit(a);
  await registerAuth(a);
  await a.register(authRoutes, { prefix: "/api/auth" });
  await a.register(loginRoutes, { prefix: "/api" });
  await a.register(candidateRoutes, { prefix: "/api/candidates" });
  await a.register(candidateAuthRoutes, { prefix: "/api/candidate" });
  await a.ready();
  return a;
}

const post = (url: string, payload: unknown, headers?: Record<string, string>) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });
const auth = () => ({ authorization: `Bearer ${token}` });

beforeAll(async () => {
  app = await build();
});

afterAll(async () => {
  await prisma.candidate.deleteMany({ where: { email: { startsWith: `test-cand-${suffix}` } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: `test-cand-${suffix}` } } });
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-cand-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("account candidato", () => {
  it("register 201, me e email di verifica", async () => {
    const res = await post("/api/candidate/register", { name: "Mario", email: email.toUpperCase(), password });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.account.email).toBe(email);
    expect(body.account.emailVerified).toBe(false);
    expect(body.emailSent).toBe(true);
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    token = body.token;
    accountId = body.account.id;
    const me = await app.inject({ method: "GET", url: "/api/candidate/me", headers: auth() });
    expect(me.statusCode).toBe(200);
    expect(me.json().account.email).toBe(email);
    const mail = outbox.filter((m) => m.to === email).pop();
    expect(mail?.text).toContain("/candidate/verify?code=");
  });

  it("email duplicata 409", async () => {
    const res = await post("/api/candidate/register", { name: "Mario", email, password });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("corpo errato 400", async () => {
    const res = await post("/api/candidate/register", { name: "", email: "x", password: "corta" });
    expect(res.statusCode).toBe(400);
  });

  it("codice sbagliato 400", async () => {
    const res = await post("/api/candidate/verify", { code: randomBytes(24).toString("base64url") });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
  });

  it("verifica con il codice dell'email", async () => {
    const mail = outbox.filter((m) => m.to === email).pop()!;
    const code = /code=([A-Za-z0-9_-]+)/.exec(mail.text)![1];
    const res = await post("/api/candidate/verify", { code });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ verified: true });
    const me = await app.inject({ method: "GET", url: "/api/candidate/me", headers: auth() });
    expect(me.json().account.emailVerified).toBe(true);
    // il codice è monouso
    const again = await post("/api/candidate/verify", { code });
    expect(again.statusCode).toBe(400);
    // reinvio su account già verificato
    const resend = await post("/api/candidate/verify/resend", {}, auth());
    expect(resend.statusCode).toBe(409);
  });

  it("login ok e password errata 401", async () => {
    const ok = await post("/api/login", { email, password });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().candidate).toBeTruthy();
    const bad = await post("/api/login", { email, password: "sbagliata-123" });
    expect(bad.statusCode).toBe(401);
    const none = await post("/api/login", { email: `nessuno-${suffix}@example.com`, password });
    expect(none.statusCode).toBe(401);
  });

  it("token candidato rifiutato sulle API azienda e viceversa", async () => {
    const r1 = await app.inject({ method: "GET", url: "/api/candidates", headers: auth() });
    expect(r1.statusCode).toBe(401);
    // Registrazione diretta delle aziende chiusa: azienda creata nel DB e token firmato
    const co = await prisma.company.create({ data: { name: "Test Srl", email: `test-cand-${suffix}-co@example.com`, passwordHash: "x" } });
    companyToken = signToken(app, co.id, "company");
    const r2 = await app.inject({ method: "GET", url: "/api/candidate/me", headers: { authorization: `Bearer ${companyToken}` } });
    expect(r2.statusCode).toBe(401);
  });

  it("DELETE /me cancella l'account e scollega gli inviti", async () => {
    const company = await prisma.company.findUnique({ where: { email: `test-cand-${suffix}-co@example.com` } });
    const invite = await prisma.candidate.create({
      data: {
        companyId: company!.id,
        name: "Mario",
        email,
        inviteToken: randomBytes(24).toString("base64url"),
        inviteExpiresAt: new Date(Date.now() + 86400000),
        accountId,
      },
    });
    const res = await app.inject({ method: "DELETE", url: "/api/candidate/me", headers: auth() });
    expect(res.statusCode).toBe(204);
    expect(await prisma.candidateAccount.findUnique({ where: { id: accountId } })).toBeNull();
    const after = await prisma.candidate.findUnique({ where: { id: invite.id } });
    expect(after).not.toBeNull();
    expect(after!.accountId).toBeNull();
  });
});
