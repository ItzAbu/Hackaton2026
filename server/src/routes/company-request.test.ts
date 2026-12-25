import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { prisma } from "../db/client.js";
import { outbox } from "../mail/mailer.js";
import { savePending } from "../mail/pending.js";

const suffix = `${Date.now()}cr`;
let app: Awaited<ReturnType<typeof buildApp>>;
let adminAuth: Record<string, string> = {};
const users: Record<string, { id: string; email: string; headers: Record<string, string> }> = {};

const call = (method: "GET" | "POST", url: string, headers: Record<string, string>, payload?: unknown) =>
  app.inject({ method, url, headers, payload: payload as any });

async function makeUser(name: string) {
  const email = `test-cr-${suffix}-${name}@example.com`;
  const a = await prisma.candidateAccount.create({ data: { name: `Utente ${name}`, email, passwordHash: "x" } });
  users[name] = { id: a.id, email, headers: { authorization: `Bearer ${signToken(app, a.id, "candidate")}` } };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const admin = await prisma.admin.create({ data: { email: `admin-cr-${suffix}@example.com`, passwordHash: "x" } });
  adminAuth = { authorization: `Bearer ${signToken(app, admin.id, "admin")}` };
  await makeUser("a");
  await makeUser("b");
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-cr-${suffix}` } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: `test-cr-${suffix}` } } });
  await prisma.admin.deleteMany({ where: { email: `admin-cr-${suffix}@example.com` } });
  await app.close();
  await prisma.$disconnect();
});

describe("richiesta azienda", () => {
  it("register aziende 403", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/register", payload: { company: "X Srl", email: `test-cr-${suffix}-x@example.com`, password: "una-password-lunga" } });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe("forbidden");
  });

  it("senza richiesta: request null, session 404", async () => {
    const res = await call("GET", "/api/candidate/company", users.a.headers);
    expect(res.json()).toEqual({ request: null, company: null, team: null });
    expect((await call("POST", "/api/candidate/company/session", users.a.headers)).statusCode).toBe(404);
  });

  let requestId = "";
  it("richiesta 201, poi la doppia richiesta 409", async () => {
    const bad = await call("POST", "/api/candidate/company/request", users.a.headers, { companyName: "A" });
    expect(bad.statusCode).toBe(400);
    const res = await call("POST", "/api/candidate/company/request", users.a.headers, { companyName: "Acme Srl", website: "https://acme.example.com" });
    expect(res.statusCode).toBe(201);
    expect(res.json().request.status).toBe("pending");
    requestId = res.json().request.id;
    const dup = await call("POST", "/api/candidate/company/request", users.a.headers, { companyName: "Acme Srl" });
    expect(dup.statusCode).toBe(409);
  });

  it("token utente rifiutato sulle rotte admin", async () => {
    expect((await call("GET", "/api/admin/company-requests", users.a.headers)).statusCode).toBe(401);
    expect((await call("POST", `/api/admin/company-requests/${requestId}/approve`, users.a.headers)).statusCode).toBe(401);
  });

  it("l'admin vede la richiesta e la approva; il token azienda funziona", async () => {
    const list = await call("GET", "/api/admin/company-requests?status=pending", adminAuth);
    expect(list.statusCode).toBe(200);
    const row = list.json().requests.find((r: any) => r.id === requestId);
    expect(row.applicantEmail).toBe(users.a.email);
    expect(list.json().pendingCount).toBeGreaterThan(0);

    const ov = await call("GET", "/api/admin/overview?days=7", adminAuth);
    expect(ov.json().totals.pendingCompanyRequests).toBeGreaterThan(0);

    const res = await call("POST", `/api/admin/company-requests/${requestId}/approve`, adminAuth);
    expect(res.statusCode).toBe(200);
    expect(res.json().request.status).toBe("approved");
    expect(res.json().company.name).toBe("Acme Srl");
    expect(outbox.some((m) => m.to === users.a.email && m.text.includes("/candidate/company"))).toBe(true);
    expect((await call("POST", `/api/admin/company-requests/${requestId}/approve`, adminAuth)).statusCode).toBe(409);

    const info = await call("GET", "/api/candidate/company", users.a.headers);
    expect(info.json().company.name).toBe("Acme Srl");
    expect((await call("POST", "/api/candidate/company/request", users.a.headers, { companyName: "Altra Srl" })).statusCode).toBe(409);

    const session = await call("POST", "/api/candidate/company/session", users.a.headers);
    expect(session.statusCode).toBe(200);
    const token = session.json().token;
    const list2 = await call("GET", "/api/candidates", { authorization: `Bearer ${token}` });
    expect(list2.statusCode).toBe(200);
  });

  it("messaggi non spediti: solo l'admin li legge e li toglie, e contano nel menu", async () => {
    await savePending({ to: users.a.email, subject: "Prova", text: "testo con link" });
    expect((await call("GET", "/api/admin/pending-mail", users.a.headers)).statusCode).toBe(401);
    const list = await call("GET", "/api/admin/pending-mail", adminAuth);
    expect(list.headers["cache-control"]).toBe("no-store");
    const mine = list.json().messages.find((m: { to: string }) => m.to === users.a.email);
    expect(mine).toMatchObject({ subject: "Prova", text: "testo con link" });
    expect((await call("GET", "/api/admin/company-requests", adminAuth)).json().mailCount).toBeGreaterThan(0);
    expect((await app.inject({ method: "DELETE", url: `/api/admin/pending-mail/${mine.id}`, headers: users.a.headers })).statusCode).toBe(401);
    expect((await app.inject({ method: "DELETE", url: `/api/admin/pending-mail/${mine.id}`, headers: adminAuth })).statusCode).toBe(204);
    expect(await prisma.pendingMail.count({ where: { id: mine.id } })).toBe(0);
  });

  it("rifiuto con nota ed email; poi si può riprovare", async () => {
    const created = await call("POST", "/api/candidate/company/request", users.b.headers, { companyName: "Beta Srl" });
    const id = created.json().request.id;
    const res = await call("POST", `/api/admin/company-requests/${id}/reject`, adminAuth, { note: "Dati incompleti" });
    expect(res.statusCode).toBe(200);
    expect(res.json().request.status).toBe("rejected");
    expect(res.json().request.adminNote).toBe("Dati incompleti");
    expect(outbox.some((m) => m.to === users.b.email && m.text.includes("Dati incompleti"))).toBe(true);
    expect((await call("POST", `/api/admin/company-requests/${id}/reject`, adminAuth, {})).statusCode).toBe(409);
    expect((await call("GET", "/api/candidate/company", users.b.headers)).json().request.status).toBe("rejected");
    expect((await call("POST", "/api/candidate/company/request", users.b.headers, { companyName: "Beta Srl 2" })).statusCode).toBe(201);
  });

  it("il token azienda scade insieme al token utente da cui nasce", async () => {
    const iat = Math.floor(Date.now() / 1000) - 11 * 3600;
    const old = app.jwt.sign({ sub: users.a.id, role: "candidate", iat });
    const res = await call("POST", "/api/candidate/company/session", { authorization: `Bearer ${old}` });
    expect(res.statusCode).toBe(200);
    const exp = (token: string) => app.jwt.decode<{ exp: number }>(token)!.exp;
    expect(exp(res.json().token)).toBe(exp(old));
  });

  it("nome azienda con a capo: 400", async () => {
    const res = await call("POST", "/api/candidate/company/request", users.b.headers, { companyName: "Beta\nSrl" });
    expect(res.statusCode).toBe(400);
  });

  it("chi gestisce un'azienda non può cancellare l'account; gli altri sì, con le loro richieste", async () => {
    const del = (headers: Record<string, string>) => app.inject({ method: "DELETE", url: "/api/candidate/me", headers });
    const owner = await del(users.a.headers);
    expect(owner.statusCode).toBe(409);
    expect(owner.json()).toMatchObject({ error: "conflict", message: expect.stringContaining("gestisce un'azienda") });
    expect(await prisma.company.count({ where: { ownerAccountId: users.a.id } })).toBe(1);
    expect((await del(users.b.headers)).statusCode).toBe(204);
    expect(await prisma.companyRequest.count({ where: { accountId: users.b.id } })).toBe(0);
  });
});
