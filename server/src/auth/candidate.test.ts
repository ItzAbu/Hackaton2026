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
const mailCode = (to: string) => /code=([A-Za-z0-9_-]+)/.exec(outbox.filter((m) => m.to === to).pop()!.text)![1];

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
    const res = await post("/api/candidate/register", { name: "Vinci su http://truffa.example", email: email.toUpperCase(), password });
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
    expect(mail?.text).not.toContain("truffa");
  });

  it("email duplicata 409", async () => {
    const res = await post("/api/candidate/register", { name: "Mario", email, password });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("corpo errato 400", async () => {
    const res = await post("/api/candidate/register", { name: "", email: "x", password: "corta" });
    expect(res.statusCode).toBe(400);
    for (const name of ["Mario\nRossi", "Mario\u0000", "Mario\u2028Rossi"]) {
      expect((await post("/api/candidate/register", { name, email: `test-cand-${suffix}-riga@example.com`, password })).statusCode).toBe(400);
    }
  });

  it("codice sbagliato 400", async () => {
    const res = await post("/api/candidate/verify", { code: randomBytes(24).toString("base64url") }, auth());
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
  });

  it("chi apre il link senza essere l'account registrato non lo verifica", async () => {
    const code = mailCode(email);
    // la vittima apre il link senza accesso
    expect((await post("/api/candidate/verify", { code })).statusCode).toBe(401);
    // la vittima è collegata con un altro account
    const other = await post("/api/candidate/register", { name: "Altra", email: `test-cand-${suffix}-altra@example.com`, password });
    const otherAuth = { authorization: `Bearer ${other.json().token}` };
    const res = await post("/api/candidate/verify", { code }, otherAuth);
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
    const rows = await prisma.candidateAccount.findMany({ where: { email: { startsWith: `test-cand-${suffix}` } } });
    expect(rows.map((r) => r.emailVerifiedAt)).toEqual([null, null]);
  });

  it("codice scaduto 400, con il reinvio il vecchio codice non vale più", async () => {
    const old = mailCode(email);
    await prisma.candidateAccount.update({ where: { id: accountId }, data: { verifyExpiresAt: new Date(Date.now() - 1000) } });
    expect((await post("/api/candidate/verify", { code: old }, auth())).statusCode).toBe(400);
    expect((await post("/api/candidate/verify/resend", {}, auth())).statusCode).toBe(200);
    expect(mailCode(email)).not.toBe(old);
    expect((await post("/api/candidate/verify", { code: old }, auth())).statusCode).toBe(400);
  });

  it("verifica con il codice dell'email", async () => {
    const code = mailCode(email);
    const res = await post("/api/candidate/verify", { code }, auth());
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ verified: true });
    const me = await app.inject({ method: "GET", url: "/api/candidate/me", headers: auth() });
    expect(me.json().account.emailVerified).toBe(true);
    // link riaperto: account già verificato
    const again = await post("/api/candidate/verify", { code }, auth());
    expect(again.statusCode).toBe(409);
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
