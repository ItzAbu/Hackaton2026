// Rinnovo dell'invito: link nuovo per 7 giorni, quello vecchio non apre più.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { consentAndStart, createCandidate, get, post, registerCompany } from "./test-helpers.js";

const suffix = `${Date.now()}r`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `test-renew-${suffix}@example.com`, "Test rinnovo Srl");
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-renew-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

const renew = (id: string, headers = auth) => post(app, `/api/candidates/${id}/renew`, undefined, headers);
const apiPath = (inviteUrl: string) => `/api/play/${inviteUrl.split("/play/")[1]}`;
const expire = (id: string) => prisma.candidate.update({ where: { id }, data: { inviteExpiresAt: new Date(Date.now() - 1000) } });
const listed = async (id: string) => (await get(app, "/api/candidates", auth)).json().candidates.find((c: any) => c.id === id);
const invitesUsed = async () => (await get(app, "/api/company/plan", auth)).json().usage.invites.used;

describe("rinnovo dell'invito", () => {
  it("link nuovo per 7 giorni, il vecchio dà 404, non conta come invito in più", async () => {
    const { id, play } = await createCandidate(app, auth);
    await expire(id);
    expect(Date.parse((await listed(id)).inviteExpiresAt)).toBeLessThan(Date.now());
    const used = await invitesUsed();
    const res = await renew(id);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ id, name: "Giulia Rossi", email: "giulia@example.com", status: "invited" });
    expect(body.roomsTotal).toBeGreaterThan(0);
    expect(body.timeSec).toBeGreaterThan(0);
    expect(Date.parse(body.expiresAt) - Date.now()).toBeGreaterThan(6.9 * 86_400_000);
    expect((await get(app, play)).statusCode).toBe(404);
    expect((await get(app, apiPath(body.inviteUrl))).statusCode).toBe(200);
    expect(await listed(id)).toMatchObject({ inviteUrl: body.inviteUrl, inviteExpiresAt: body.expiresAt });
    expect(await invitesUsed()).toBe(used);
  });

  it("409 se la prova è iniziata o conclusa, e il link resta", async () => {
    const { id, play } = await createCandidate(app, auth);
    await consentAndStart(app, play, "python");
    expect((await renew(id)).statusCode).toBe(409);
    await prisma.session.update({ where: { candidateId: id }, data: { finishedAt: new Date() } });
    expect((await renew(id)).statusCode).toBe(409);
    expect((await get(app, play)).statusCode).toBe(200);
  });

  it("404 per un'altra azienda, per un candidato cancellato e senza accesso 401", async () => {
    const { id, play } = await createCandidate(app, auth);
    const other = await registerCompany(app, `test-renew-${suffix}-altra@example.com`, "Altra Srl");
    expect((await renew(id, other)).statusCode).toBe(404);
    expect((await renew(id, {})).statusCode).toBe(401);
    expect((await get(app, play)).statusCode).toBe(200);
    await prisma.candidate.delete({ where: { id } });
    expect((await renew(id)).statusCode).toBe(404);
  });

  it("403 con l'abbonamento sospeso", async () => {
    const own = await registerCompany(app, `test-renew-${suffix}-sosp@example.com`, "Sospesa Srl");
    const { id } = await createCandidate(app, own);
    await prisma.company.update({ where: { email: `test-renew-${suffix}-sosp@example.com` }, data: { planStatus: "suspended" } });
    expect((await renew(id, own)).json().error).toBe("plan_suspended");
  });

  it("due rinnovi insieme lasciano valido un solo link", async () => {
    const { id } = await createCandidate(app, auth);
    await expire(id);
    const all = await Promise.all([renew(id), renew(id)]);
    const ok = all.filter((r) => r.statusCode === 200);
    expect(all.every((r) => [200, 409].includes(r.statusCode))).toBe(true);
    const codes = await Promise.all(ok.map((r) => get(app, apiPath(r.json().inviteUrl)).then((p) => p.statusCode)));
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
  });

  it("rinnovo e avvio insieme: o parte la partita o cambia il link, mai tutti e due", async () => {
    for (let i = 0; i < 8; i++) {
      const { id, play } = await createCandidate(app, auth);
      await post(app, `${play}/consent`, { accepted: true, version: (await get(app, play)).json().consent.version });
      const [start, renewed] = await Promise.all([post(app, `${play}/start`, { language: "python" }), renew(id)]);
      expect([start.statusCode === 200, renewed.statusCode === 200].filter(Boolean)).toHaveLength(1);
    }
  });
});
