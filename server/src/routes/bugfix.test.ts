// Regressioni: tempo mostrato, richieste parallele, consenso, inviti scaduti, limiti di frequenza.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { outbox } from "../mail/mailer.js";
import { prisma } from "../db/client.js";
import { GAME_MAX_SEC } from "../services/game.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const suffix = `${Date.now()}bf`;
const prefix = `test-bf-${suffix}`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let adminAuth: Record<string, string> = {};

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
async function makeAccount(name: string) {
  const a = await prisma.candidateAccount.create({ data: { name, email: `${prefix}-${name}@example.com`, passwordHash: "x" } });
  return { id: a.id, headers: bearer(signToken(app, a.id, "candidate")) };
}
const statuses = (res: { statusCode: number }[]) => res.map((r) => r.statusCode).sort();

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `${prefix}-co@example.com`);
  const admin = await prisma.admin.create({ data: { email: `${prefix}-admin@example.com`, passwordHash: "x" } });
  adminAuth = bearer(signToken(app, admin.id, "admin"));
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: prefix } } });
  await prisma.admin.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("partita", () => {
  it("stanza rimasta aperta con tutti gli enigmi risolti: si chiude come risolta, anche a tempo scaduto", async () => {
    const { play } = await createCandidate(app, auth);
    const sessionId = await consentAndStart(app, play);
    await solveRoom(app, play, "stagista");
    // stato lasciato da due risposte giuste in parallelo
    const where = { sessionId_roomId: { sessionId, roomId: "stagista" } };
    await prisma.roomState.update({ where, data: { status: "playing", finishedAt: null, startedAt: new Date(Date.now() - 3600_000) } });
    await prisma.roomState.updateMany({ where: { sessionId, roomId: "junior-dev" }, data: { status: "locked" } });
    const rooms = (await get(app, play)).json().rooms;
    expect(rooms.slice(0, 3).map((r: any) => r.status)).toEqual(["solved", "available", "locked"]);
    const last = await prisma.puzzleState.findFirstOrThrow({ where: { sessionId }, orderBy: { solvedAt: "desc" } });
    expect((await prisma.roomState.findUniqueOrThrow({ where })).finishedAt).toEqual(last.solvedAt);
  });

  it("remainingSec non supera il tempo globale residuo (stanza, pausa, ripresa)", async () => {
    const { play } = await createCandidate(app, auth);
    const sessionId = await consentAndStart(app, play);
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: new Date(Date.now() - (GAME_MAX_SEC - 30) * 1000) } });
    const room = await get(app, `${play}/rooms/stagista`);
    const paused = await post(app, `${play}/rooms/stagista/pause`);
    const resumed = await post(app, `${play}/rooms/stagista/resume`);
    for (const res of [room, paused, resumed]) {
      expect(res.statusCode).toBe(200);
      expect(res.json().remainingSec).toBeGreaterThan(0);
      expect(res.json().remainingSec).toBeLessThanOrEqual(30);
    }
  });

  it("un nuovo consenso prima dell'avvio aggiorna versione e data", async () => {
    const { id, play } = await createCandidate(app, auth);
    const version = (await get(app, play)).json().consent.version;
    await post(app, `${play}/consent`, { accepted: true, version });
    await prisma.session.update({ where: { candidateId: id }, data: { consentVersion: "vecchia", consentedAt: new Date(0) } });
    expect((await post(app, `${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
    const s = await prisma.session.findUniqueOrThrow({ where: { candidateId: id } });
    expect(s.consentVersion).toBe(version);
    expect(s.consentedAt.getTime()).toBeGreaterThan(0);
  });
});

describe("candidati", () => {
  it("l'email d'invito porta il link all'informativa", async () => {
    const { id } = await createCandidate(app, auth);
    expect((await post(app, `/api/candidates/${id}/send`, undefined, auth)).statusCode).toBe(200);
    expect(outbox.at(-1)!.text).toContain(`${config.webUrl}/privacy`);
  });

  it("invio di un invito scaduto e non iniziato: 409", async () => {
    const { id } = await createCandidate(app, auth);
    await prisma.candidate.update({ where: { id }, data: { inviteExpiresAt: new Date(0) } });
    const res = await post(app, `/api/candidates/${id}/send`, undefined, auth);
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("due DELETE insieme non danno 500", async () => {
    const { id } = await createCandidate(app, auth);
    const del = () => app.inject({ method: "DELETE", url: `/api/candidates/${id}`, headers: auth });
    for (const res of await Promise.all([del(), del()])) expect([204, 404]).toContain(res.statusCode);
  });
});

describe("richiesta azienda", () => {
  const body = { companyName: "Azienda Prova" };

  it("account cancellato: 401", async () => {
    const a = await makeAccount("cancellato");
    await prisma.candidateAccount.delete({ where: { id: a.id } });
    expect((await post(app, "/api/candidate/company/request", body, a.headers)).statusCode).toBe(401);
  });

  it("POST paralleli: una sola richiesta pending", async () => {
    const a = await makeAccount("parallelo");
    const send = () => post(app, "/api/candidate/company/request", body, a.headers);
    expect(statuses(await Promise.all([send(), send(), send()]))).toEqual([201, 409, 409]);
    expect(await prisma.companyRequest.count({ where: { accountId: a.id } })).toBe(1);
  });

  it("due approvazioni insieme per lo stesso account: mai 500", async () => {
    const a = await makeAccount("approva");
    const make = () => prisma.companyRequest.create({ data: { accountId: a.id, companyName: "Doppia" } });
    const rows = [await make(), await make()];
    const res = await Promise.all(rows.map((r) => post(app, `/api/admin/company-requests/${r.id}/approve`, undefined, adminAuth)));
    expect(statuses(res)).toEqual([200, 409]);
  });
});

describe("registrazione e limiti", () => {
  it("due register insieme con la stessa email: 201 e 409", async () => {
    const send = () => post(app, "/api/candidate/register", { name: "Doppio", email: `${prefix}-doppio@example.com`, password: "una-password-lunga" });
    expect(statuses(await Promise.all([send(), send()]))).toEqual([201, 409]);
  });

  it("verifica: il limite è per codice, non globale", async () => {
    const a = await makeAccount("verifica");
    const verify = (code: string) => post(app, "/api/candidate/verify", { code }, a.headers);
    for (let i = 0; i < 30; i++) expect((await verify("stesso")).statusCode).toBe(400);
    expect((await verify("stesso")).statusCode).toBe(429);
    expect((await verify("altro")).statusCode).toBe(400);
  });

  it("reinvio verifica: un nuovo token non azzera il limite", async () => {
    const a = await makeAccount("reinvio");
    const resend = (h: Record<string, string>) => post(app, "/api/candidate/verify/resend", undefined, h);
    for (let i = 0; i < 3; i++) expect((await resend(a.headers)).statusCode).toBe(200);
    const other = bearer(app.jwt.sign({ sub: a.id, role: "candidate" }, { expiresIn: "1h" }));
    expect((await resend(other)).statusCode).toBe(429);
  });

  it("cambio password: un nuovo token non azzera il limite", async () => {
    const company = await prisma.company.findUniqueOrThrow({ where: { email: `${prefix}-co@example.com` } });
    const change = (h: Record<string, string>) =>
      post(app, "/api/auth/password", { currentPassword: "sbagliata", newPassword: "nuova-password-lunga" }, h);
    for (let i = 0; i < 5; i++) expect((await change(auth)).statusCode).toBe(400);
    const other = bearer(app.jwt.sign({ sub: company.id, role: "company" }, { expiresIn: "1h" }));
    expect((await change(other)).statusCode).toBe(429);
  });
});
