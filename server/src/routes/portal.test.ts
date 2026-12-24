import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { prisma } from "../db/client.js";
import { registerCompany as createCompany } from "./test-helpers.js";
import { outbox } from "../mail/mailer.js";
import { companyReviewRoutes } from "./company-review.js";
import { portalRoutes } from "./portal.js";

const suffix = `${Date.now()}p`;
let app: Awaited<ReturnType<typeof buildApp>>;
let companyAuth: Record<string, string> = {};
let otherCompanyAuth: Record<string, string> = {};
let verified = { id: "", headers: {} as Record<string, string> };
let unverified = { id: "", headers: {} as Record<string, string> };
let other = { id: "", headers: {} as Record<string, string> };
const emailV = `Portal-V-${suffix}@Example.com`; // con maiuscole di proposito
const emailU = `portal-u-${suffix}@example.com`;

const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });

async function registerCompany(name: string) {
  return createCompany(app, `test-portal-${suffix}-${name}@example.com`, `Test ${name} Srl`);
}

async function makeAccount(email: string, verifiedAt: Date | null) {
  const a = await prisma.candidateAccount.create({ data: { name: "Mario", email: email.toLowerCase(), passwordHash: "x", emailVerifiedAt: verifiedAt } });
  return { id: a.id, headers: { authorization: `Bearer ${signToken(app, a.id, "candidate")}` } };
}

async function invite(headers: Record<string, string>, email: string) {
  const res = await post("/api/candidates", { name: "Mario Bianchi", email: email.toLowerCase() }, headers);
  expect(res.statusCode).toBe(201);
  return { id: res.json().id as string, url: res.json().inviteUrl as string };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  companyAuth = await registerCompany("alfa");
  otherCompanyAuth = await registerCompany("beta");
  verified = await makeAccount(emailV, new Date());
  unverified = await makeAccount(emailU, null);
  other = await makeAccount(`portal-o-${suffix}@example.com`, new Date());
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-portal-${suffix}` } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { contains: `-${suffix}@` } } });
  await app.close();
  await prisma.$disconnect();
});

const get = (url: string, headers: Record<string, string>) => app.inject({ method: "GET", url, headers });
const put = (url: string, payload: unknown, headers: Record<string, string>) => app.inject({ method: "PUT", url, payload: payload as any, headers });

describe("portale candidato", () => {
  it("invito per email: visibile solo con email verificata", async () => {
    const a = await invite(companyAuth, emailV);
    const b = await invite(companyAuth, emailU);
    const v = await get("/api/candidate/invites", verified.headers);
    expect(v.statusCode).toBe(200);
    const list = v.json().invites;
    expect(list.map((i: any) => i.id)).toContain(a.id);
    const inv = list.find((i: any) => i.id === a.id);
    expect(inv.status).toBe("invited");
    expect(inv.companyName).toBe("Test alfa Srl");
    expect(inv.playUrl).toBe("/play/" + a.url.split("/play/")[1]);
    expect(inv).not.toHaveProperty("score");
    const u = await get("/api/candidate/invites", unverified.headers);
    expect(u.json().invites).toEqual([]);
    expect(b.id).toBeTruthy();
  });

  it("claim col link completo, idempotente; invito altrui 409; sconosciuto 404; cancellato 410", async () => {
    const c = await invite(companyAuth, `claim-${suffix}@example.com`);
    const r1 = await post("/api/candidate/invites/claim", { link: c.url }, unverified.headers);
    expect(r1.statusCode).toBe(200);
    expect(r1.json().invite.id).toBe(c.id);
    const r2 = await post("/api/candidate/invites/claim", { link: c.url.split("/play/")[1] }, unverified.headers);
    expect(r2.statusCode).toBe(200);
    const r3 = await post("/api/candidate/invites/claim", { link: c.url }, other.headers);
    expect(r3.statusCode).toBe(409);
    expect((await get("/api/candidate/invites", unverified.headers)).json().invites.map((i: any) => i.id)).toContain(c.id);
    const nf = await post("/api/candidate/invites/claim", { link: "a".repeat(32) }, other.headers);
    expect(nf.statusCode).toBe(404);
    const d = await invite(companyAuth, `del-${suffix}@example.com`);
    await app.inject({ method: "DELETE", url: `/api/candidates/${d.id}`, headers: companyAuth });
    const gone = await post("/api/candidate/invites/claim", { link: d.url }, other.headers);
    expect(gone.statusCode).toBe(410);
  });

  it("titolo dell'invito: 5 stanze per le selezioni, 2 per la demo", async () => {
    const real = await invite(companyAuth, `titolo-${suffix}@example.com`);
    const demo = (await post("/api/demo", {})).json().token as string;
    for (const [token, rooms] of [[real.url.split("/play/")[1], 5], [demo, 2]] as const) {
      const res = await post("/api/candidate/invites/claim", { link: `/play/${token}` }, other.headers);
      expect(res.statusCode).toBe(200);
      const list = (await get("/api/candidate/invites", other.headers)).json().invites;
      expect(list.find((i: any) => i.playUrl.endsWith(token)).roomTitle).toMatch(new RegExp(`${rooms} stanze$`));
    }
    await prisma.candidate.deleteMany({ where: { inviteToken: demo } });
  });

  it("recensione: 403 senza inviti conclusi, poi 200", async () => {
    expect((await get("/api/candidate/review", other.headers)).json()).toEqual({ review: null });
    expect((await put("/api/candidate/review", { rating: 5 }, other.headers)).statusCode).toBe(403);
    const c = await invite(companyAuth, `rev-${suffix}@example.com`);
    await post("/api/candidate/invites/claim", { link: c.url }, other.headers);
    await prisma.session.create({
      data: { candidateId: c.id, roomId: "dev-1", consentVersion: "1", consentedAt: new Date(), startedAt: new Date(Date.now() - 60000), finishedAt: new Date(), endReason: "finished" },
    });
    const list = (await get("/api/candidate/invites", other.headers)).json().invites;
    expect(list.find((i: any) => i.id === c.id)).toMatchObject({ status: "completed", playUrl: null });
    expect((await put("/api/candidate/review", { rating: 6 }, other.headers)).statusCode).toBe(400);
    const ok = await put("/api/candidate/review", { rating: 4, comment: "  bello  " }, other.headers);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().review).toMatchObject({ rating: 4, comment: "bello" });
    const again = await put("/api/candidate/review", { rating: 5, comment: "   " }, other.headers);
    expect(again.json().review).toMatchObject({ rating: 5, comment: null });
  });

  it("limite di 60 richieste al minuto per account, senza toccare gli altri", async () => {
    const a = await makeAccount(`limite-${suffix}@example.com`, new Date());
    const codes = [];
    for (let i = 0; i < 61; i++) codes.push((await get("/api/candidate/invites", a.headers)).statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(60);
    expect(codes[60]).toBe(429);
    expect((await get("/api/candidate/invites", other.headers)).statusCode).toBe(200);
  });

  it("token azienda rifiutato sul portale, token candidato rifiutato sull'area azienda", async () => {
    expect((await get("/api/candidate/invites", companyAuth)).statusCode).toBe(401);
    expect((await get("/api/company/review", verified.headers)).statusCode).toBe(401);
  });
});

describe("area aziende: recensione, QR, invio", () => {
  it("recensione azienda sempre consentita", async () => {
    expect((await get("/api/company/review", companyAuth)).json()).toEqual({ review: null });
    const r = await put("/api/company/review", { rating: 5, comment: "ottimo" }, companyAuth);
    expect(r.statusCode).toBe(200);
    expect((await get("/api/company/review", companyAuth)).json().review.rating).toBe(5);
  });

  it("QR in svg, solo per candidati propri", async () => {
    const c = await invite(companyAuth, `qr-${suffix}@example.com`);
    const res = await get(`/api/candidates/${c.id}/qr`, companyAuth);
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("image/svg+xml");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toContain("<svg");
    expect((await get(`/api/candidates/${c.id}/qr`, otherCompanyAuth)).statusCode).toBe(404);
  });

  it("invio email: finisce nell'outbox, 404 per altri, limite 5 all'ora (conta anche il tentativo respinto)", async () => {
    const c = await invite(companyAuth, `send-${suffix}@example.com`);
    const before = outbox.length;
    const res = await post(`/api/candidates/${c.id}/send`, undefined, companyAuth);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ emailSent: true });
    const mail = outbox[outbox.length - 1]!;
    expect(outbox.length).toBe(before + 1);
    expect(mail.to).toBe(`send-${suffix}@example.com`);
    expect(mail.text).toContain(c.url);
    expect(mail.text).toMatch(/Durata massima: \d+ minuti\. Stanze: \d+\./);
    for (const line of ["in una volta sola", "provare i comandi", "non entra nel punteggio", "prima di iniziare.", "/privacy"]) expect(mail.text).toContain(line);
    expect(mail.text).toContain("/candidate");
    expect((await post(`/api/candidates/${c.id}/send`, undefined, otherCompanyAuth)).statusCode).toBe(404);
    for (let i = 0; i < 3; i++) expect((await post(`/api/candidates/${c.id}/send`, undefined, companyAuth)).statusCode).toBe(200);
    expect((await post(`/api/candidates/${c.id}/send`, undefined, companyAuth)).statusCode).toBe(429);
  });
});
