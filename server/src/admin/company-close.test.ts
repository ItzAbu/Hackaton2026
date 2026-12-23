// Chiusura e riapertura di un'azienda: tutti i punti in cui l'azienda o i suoi inviti vengono autorizzati
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { hashPassword } from "../auth/password.js";
import { signToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { outbox } from "../mail/mailer.js";
import { consentAndStart, createCandidate, get, post, solveRoom } from "../routes/test-helpers.js";

const suffix = `${Date.now()}close`;
const mail = (name: string) => `${name}-${suffix}@example.com`;
const password = "una-password-lunga";
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
let app: Awaited<ReturnType<typeof buildApp>>;
let admin: Record<string, string>;

const act = (action: "close" | "reopen", id: string, headers = admin) => post(app, `/api/admin/companies/${id}/${action}`, undefined, headers);
const login = (email: string, pwd = password) => post(app, "/api/login", { email, password: pwd });

/** Azienda con il suo account proprietario e i token appena emessi. */
async function makeOwned(name: string) {
  const passwordHash = await hashPassword(password);
  const account = await prisma.candidateAccount.create({ data: { name, email: mail(name), passwordHash } });
  const company = await prisma.company.create({ data: { name: `${name} Srl`, email: mail(name), passwordHash, ownerAccountId: account.id } });
  const tokens = (await login(mail(name))).json();
  return { id: company.id, accountId: account.id, company: bearer(tokens.company), user: bearer(tokens.candidate) };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const row = await prisma.admin.create({ data: { email: mail("admin"), passwordHash: "x" } });
  admin = bearer(signToken(app, row.id, "admin"));
});

afterAll(async () => {
  const where = { email: { endsWith: `-${suffix}@example.com` } };
  await prisma.company.deleteMany({ where });
  await prisma.candidateAccount.deleteMany({ where });
  await prisma.admin.deleteMany({ where });
  await app.close();
  await prisma.$disconnect();
});

describe("chiusura di un'azienda", () => {
  it("solo l'admin; azienda inesistente 404", async () => {
    const o = await makeOwned("solo");
    expect((await act("close", o.id, {})).statusCode).toBe(401);
    expect((await act("close", o.id, o.company)).statusCode).toBe(401);
    expect((await act("close", "inesistente")).statusCode).toBe(404);
    expect((await get(app, "/api/auth/me", o.company)).statusCode).toBe(200);
  });

  it("accesso, token già emessi, inviti e creazione si fermano; la riapertura ripristina tutto", async () => {
    const o = await makeOwned("giro");
    const oldToken = bearer(app.jwt.sign({ sub: o.id, role: "company" })); // senza impronta, come prima del 23/12
    const waiting = await createCandidate(app, o.company, "Attesa", mail("attesa"));
    const consented = await createCandidate(app, o.company, "Consenso", mail("consenso"));
    const version = (await get(app, consented.play)).json().consent.version;
    expect((await post(app, `${consented.play}/consent`, { accepted: true, version })).statusCode).toBe(204);
    const playing = await createCandidate(app, o.company, "Gioca", mail("gioca"));
    await consentAndStart(app, playing.play);

    expect((await act("close", o.id)).json()).toEqual({ closed: true });
    expect((await act("close", o.id)).statusCode).toBe(200); // ripetere non rompe la riapertura

    // Token già emessi, con e senza impronta
    for (const headers of [o.company, oldToken]) {
      expect((await get(app, "/api/auth/me", headers)).statusCode).toBe(401);
      expect((await get(app, "/api/candidates", headers)).statusCode).toBe(401);
      expect((await post(app, "/api/candidates", { name: "X", email: mail("x") }, headers)).statusCode).toBe(401);
      expect((await post(app, "/api/company/custom-games", {}, headers)).statusCode).toBe(401);
      expect((await post(app, "/api/company/custom-rooms", {}, headers)).statusCode).toBe(401);
    }
    // Accesso: al proprietario resta la sola area utente, da cui non si apre l'azienda
    expect(Object.keys((await login(mail("giro"))).json())).toEqual(["candidate"]);
    const session = await post(app, "/api/candidate/company/session", undefined, o.user);
    expect([session.statusCode, session.json().error]).toEqual([403, "company_closed"]);
    expect((await get(app, "/api/candidate/company", o.user)).json().company).toMatchObject({ id: o.id, closed: true });

    // Inviti non iniziati: fermi, anche con il consenso già dato
    for (const res of [await get(app, waiting.play), await post(app, `${consented.play}/start`, { language: "python" })]) {
      expect([res.statusCode, res.json().error]).toEqual([403, "company_closed"]);
      expect(res.json().message).toContain("non si può più iniziare");
    }
    const claimed = await post(app, "/api/candidate/invites/claim", { link: waiting.play.split("/").pop() }, o.user);
    expect(claimed.json().invite).toMatchObject({ status: "company_closed", playUrl: null });
    // Un invito mai giocato non dà diritto alla recensione
    expect((await app.inject({ method: "PUT", url: "/api/candidate/review", headers: o.user, payload: { rating: 5 } })).statusCode).toBe(403);

    // La partita in corso continua fino alla fine
    const roomId = (await get(app, playing.play)).json().session.currentRoomId;
    expect((await solveRoom(app, playing.play, roomId)).last.roomSolved).toBe(true);
    expect((await post(app, `${playing.play}/finish`)).statusCode).toBe(200);

    // Nessun dato cancellato, e l'admin vede lo stato ma mai l'hash
    expect(await prisma.candidate.count({ where: { companyId: o.id } })).toBe(3);
    const detail = await get(app, `/api/admin/companies/${o.id}`, admin);
    expect(detail.json().company).toMatchObject({ closed: true, demo: false });
    expect(detail.body).not.toContain("passwordHash");

    expect((await act("reopen", o.id)).json()).toEqual({ closed: false });
    const tokens = (await login(mail("giro"))).json();
    expect((await get(app, "/api/candidates", bearer(tokens.company))).json().candidates).toHaveLength(3);
    expect((await get(app, waiting.play)).statusCode).toBe(200);
    expect((await post(app, `${consented.play}/start`, { language: "python" })).statusCode).toBe(200);
  });

  it("azienda senza account utente: lo dice solo a chi sa la password, e il recupero password non la riapre", async () => {
    const email = mail("vecchia");
    const { id } = await prisma.company.create({ data: { name: "Vecchia Srl", email, passwordHash: await hashPassword(password) } });
    await post(app, "/api/password/forgot", { email });
    const linkBefore = outbox.filter((m) => m.to === email);
    expect(linkBefore).toHaveLength(1);
    await act("close", id);
    const right = await login(email);
    expect([right.statusCode, right.json().error]).toEqual([403, "company_closed"]);
    expect((await login(email, "password-sbagliata")).statusCode).toBe(401);

    const code = /code=(\S+)/.exec(linkBefore[0]!.text)![1];
    expect((await post(app, "/api/password/reset", { code, newPassword: "password-nuova-1" })).statusCode).toBe(400);
    await post(app, "/api/password/forgot", { email });
    expect(outbox.filter((m) => m.to === email)).toHaveLength(1);
  });

  it("il proprietario cambia password: l'azienda resta chiusa e, riaperta, usa la password nuova", async () => {
    const o = await makeOwned("reset");
    await act("close", o.id);
    await post(app, "/api/password/forgot", { email: mail("reset") });
    const code = /code=(\S+)/.exec(outbox.filter((m) => m.to === mail("reset")).at(-1)!.text)![1];
    expect((await post(app, "/api/password/reset", { code, newPassword: "password-nuova-1" })).statusCode).toBe(204);
    expect(Object.keys((await login(mail("reset"), "password-nuova-1")).json())).toEqual(["candidate"]);
    await act("reopen", o.id);
    expect(Object.keys((await login(mail("reset"), "password-nuova-1")).json()).sort()).toEqual(["candidate", "company"]);
  });

  it("chi la gestiva può eliminare l'account; l'azienda e i suoi dati restano, sempre chiusa", async () => {
    const o = await makeOwned("elimina");
    await createCandidate(app, o.company, "Resta", mail("resta"));
    const del = () => app.inject({ method: "DELETE", url: "/api/candidate/me", headers: o.user });
    expect((await del()).statusCode).toBe(409);
    await act("close", o.id);
    expect((await del()).statusCode).toBe(204);
    expect(await prisma.candidateAccount.count({ where: { id: o.accountId } })).toBe(0);
    expect(await prisma.candidate.count({ where: { companyId: o.id } })).toBe(1);
    expect((await login(mail("elimina"))).json().error).toBe("company_closed");
    expect((await get(app, "/api/auth/me", o.company)).statusCode).toBe(401);
  });

  it("l'azienda della demo pubblica non si può chiudere", async () => {
    const demoEmail = config.demoCompanyEmail;
    config.demoCompanyEmail = mail("demo");
    try {
      const { id } = await prisma.company.create({ data: { name: "Demo", email: mail("demo"), passwordHash: "x" } });
      const res = await act("close", id);
      expect([res.statusCode, res.json().message]).toEqual([403, expect.stringContaining("demo pubblica")]);
      expect((await get(app, `/api/admin/companies/${id}`, admin)).json().company).toMatchObject({ closed: false, demo: true });
      const demo = await post(app, "/api/demo", {});
      expect((await get(app, `/api/play/${demo.json().token}`)).statusCode).toBe(200);
    } finally {
      config.demoCompanyEmail = demoEmail;
    }
  });
});
