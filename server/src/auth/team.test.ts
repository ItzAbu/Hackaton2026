// Team dell'azienda: permessi di ogni rotta, inviti a uso singolo, token dei membri e tentativi di aggirare i ruoli.
import type { FastifyInstance, RouteOptions } from "fastify";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Tutte le rotte registrate da buildApp, senza cambiare il server per i test
const routes = vi.hoisted(() => [] as RouteOptions[]);
vi.mock("fastify", async (original) => {
  const mod = await original<typeof import("fastify")>();
  const create = (opts?: any) => {
    const app = mod.default(opts) as unknown as FastifyInstance;
    app.addHook("onRoute", (r) => void routes.push(r));
    return app;
  };
  return { ...mod, default: create };
});

import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { outbox } from "../mail/mailer.js";
import { purgeExpired } from "../telemetry/retention.js";
import { hashPassword } from "./password.js";
import { COMPANY_ROUTES, canUse, routeKey, type TeamRole } from "./permissions.js";
import { signToken } from "./plugin.js";

const DAY = 24 * 60 * 60 * 1000;
const suffix = `${Date.now()}team`;
const mail = (name: string) => `${name}-${suffix}@example.com`;
const password = "una-password-lunga";
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
type Headers = Record<string, string>;

let app: FastifyInstance;
let passwordHash = "";
let admin: Headers;

const call = (method: string, url: string, headers: Headers = {}, payload?: unknown) =>
  app.inject({ method: method as "GET", url: `/api${url}`, headers, payload: payload as any });
const login = (email: string, pwd = password) => call("POST", "/login", {}, { email, password: pwd });
const status = async (res: Promise<{ statusCode: number }>) => (await res).statusCode;
const outcome = async (res: ReturnType<typeof call>) => {
  const r = await res;
  return [r.statusCode, r.json().error];
};
const tokenOf = (inviteUrl: string) => new URL(inviteUrl).searchParams.get("token")!;

async function makeUser(name: string) {
  const row = await prisma.candidateAccount.create({ data: { name, email: mail(name), passwordHash } });
  return { id: row.id, email: row.email, headers: bearer(signToken(app, row.id, "candidate", passwordHash)) };
}

/** Azienda con il suo account proprietario. */
async function makeCompany(name: string) {
  const owner = await makeUser(name);
  const { id } = await prisma.company.create({
    data: { name: `${name} Srl`, email: owner.email, passwordHash, ownerAccountId: owner.id, plan: "enterprise" },
  });
  return { id, email: owner.email, user: owner.headers, owner: bearer(signToken(app, id, "company", passwordHash)) };
}
type Company = Awaited<ReturnType<typeof makeCompany>>;

async function invite(c: Company, email: string, role = "recruiter") {
  const res = await call("POST", "/company/members", c.owner, { email, role });
  if (res.statusCode !== 201) throw new Error(`invito ${res.statusCode} ${res.body}`);
  return { id: res.json().member.id as string, token: tokenOf(res.json().inviteUrl) };
}
const accept = (user: Headers, token: string) => call("POST", "/candidate/team/accept", user, { token });

/** Collega già entrato nel team. */
async function join(c: Company, name: string, role: string) {
  const user = await makeUser(name);
  const { id, token } = await invite(c, user.email, role);
  const res = await accept(user.headers, token);
  if (res.statusCode !== 200) throw new Error(`accettazione ${res.statusCode} ${res.body}`);
  return { id, user, member: bearer(res.json().token) };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  passwordHash = await hashPassword(password);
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

describe("tabella dei permessi", () => {
  const methods = (r: RouteOptions) => [r.method].flat().filter((m) => m !== "HEAD");
  const usesCompany = (r: RouteOptions) =>
    [r.onRequest, r.preParsing, r.preValidation, r.preHandler].flat().includes(app.authenticate as never);

  it("ogni rotta con accesso azienda ha una regola scritta, e ogni regola ha la sua rotta", () => {
    const keys = [...new Set(routes.filter(usesCompany).flatMap((r) => methods(r).map((m) => routeKey(m, r.url))))];
    expect(keys.length).toBeGreaterThan(40);
    expect(keys.filter((k) => !COMPANY_ROUTES[k])).toEqual([]);
    expect(Object.keys(COMPANY_ROUTES).filter((k) => !keys.includes(k))).toEqual([]);
  });

  it("nell'area azienda nessuna rotta resta senza controllo dell'accesso", () => {
    const open = routes.filter((r) => /^\/api\/(company|candidates|auth)(\/|$)/.test(r.url) && !usesCompany(r));
    expect([...new Set(open.map((r) => routeKey(String(r.method), r.url)))]).toEqual(["POST /api/auth/register"]);
  });

  it("una rotta senza regola è solo dell'owner", () => {
    expect((["owner", "recruiter", "viewer"] as TeamRole[]).map((r) => canUse(r, "GET /api/company/nuova"))).toEqual([true, false, false]);
  });

  it("i divieti valgono su ogni rotta vera, anche con HEAD, barra finale e lettere codificate", async () => {
    const c = await makeCompany("griglia");
    const people = { recruiter: (await join(c, "griglia-r", "recruiter")).member, viewer: (await join(c, "griglia-v", "viewer")).member };
    for (const [key, least] of Object.entries(COMPANY_ROUTES)) {
      const [method, url] = key.split(" ") as [string, string];
      const path = url.replace(/^\/api/, "").replace(/:\w+/g, "x");
      for (const role of ["recruiter", "viewer"] as const) {
        const res = await call(method, path, people[role]);
        const denied = res.statusCode === 403 && res.json().message.includes("ruolo nel team");
        expect([key, role, denied]).toEqual([key, role, least === "owner" || (least === "recruiter" && role === "viewer")]);
      }
    }
    expect(await status(call("HEAD", "/candidates/x/qr", people.viewer))).toBe(403);
    expect(await status(call("HEAD", "/company/room-templates", people.viewer))).toBe(403);
    expect(await status(call("POST", "/candidates/", people.viewer, { name: "X", email: mail("x") }))).toBe(403);
    expect(await status(call("GET", "/company/room%2Dtemplates", people.viewer))).toBe(403);
    expect(await status(call("DELETE", "/c%61ndidates/x", people.recruiter))).toBe(403);
    // Il metodo vero, non quello scritto in un header
    expect(await status(call("POST", "/company/members", { ...people.recruiter, "x-http-method-override": "GET" }, { email: mail("x"), role: "viewer" }))).toBe(403);
  });
});

describe("che cosa vede e fa ogni ruolo", () => {
  it("link d'invito e QR code mai a viewer; il recruiter lavora e il registro porta la sua email", async () => {
    const c = await makeCompany("ruoli");
    const r = await join(c, "ruoli-r", "recruiter");
    const v = await join(c, "ruoli-v", "viewer");
    const created = await call("POST", "/candidates", r.member, { name: "Giulia Rossi", email: mail("giulia"), extraTimePct: 25 });
    expect(created.statusCode).toBe(201);
    const { id, inviteUrl } = created.json();
    const token = inviteUrl.split("/play/")[1];

    for (const url of ["/candidates", `/candidates/${id}`]) {
      const seen = await call("GET", url, v.member);
      expect(seen.statusCode).toBe(200);
      expect(seen.body).not.toContain(token);
      expect(seen.json().candidate ?? seen.json().candidates[0]).toMatchObject({ id, inviteUrl: null });
      expect((await call("GET", url, r.member)).body).toContain(token);
      expect((await call("GET", url, c.owner)).body).toContain(token);
    }
    expect(await status(call("GET", `/candidates/${id}/qr`, v.member))).toBe(403);
    expect(await status(call("GET", `/candidates/${id}/qr`, r.member))).toBe(200);
    expect(await status(call("DELETE", `/candidates/${id}`, r.member))).toBe(403);

    await prisma.session.create({
      data: { candidateId: id, roomId: "sviluppatore", consentVersion: "x", consentedAt: new Date(), startedAt: new Date(), finishedAt: new Date(), endReason: "finished" },
    });
    const decision = await call("PUT", `/candidates/${id}/decision`, r.member, { outcome: "hold", reason: "Da risentire" });
    expect(decision.json().decision.decidedBy).toBe(r.user.email);
    const { entries } = (await call("GET", `/candidates/${id}/access`, c.owner)).json();
    expect(new Set(entries.map((e: any) => `${e.action} ${e.actor}`))).toEqual(
      new Set([`extra_time ${r.user.email}`, `view ${v.user.email}`, `view ${r.user.email}`, `view ${c.email}`, `decision ${r.user.email}`]),
    );
    expect(await status(call("DELETE", `/candidates/${id}`, c.owner))).toBe(204);
  });

  it("GET /auth/me dice chi è; i token azienda già emessi valgono come owner", async () => {
    const c = await makeCompany("me");
    const v = await join(c, "me-v", "viewer");
    expect((await call("GET", "/auth/me", v.member)).json()).toEqual({
      company: { id: c.id, name: "me Srl", email: c.email }, member: { email: v.user.email, role: "viewer" },
    });
    for (const old of [app.jwt.sign({ sub: c.id }), app.jwt.sign({ sub: c.id, role: "company" }), signToken(app, c.id, "company", passwordHash)]) {
      expect((await call("GET", "/auth/me", bearer(old))).json().member).toEqual({ email: c.email, role: "owner" });
      expect(await status(call("GET", "/company/plan", bearer(old)))).toBe(200);
    }
  });

  it("un token di membro vale solo con la sua azienda, la sua riga, la sua impronta e nell'area azienda", async () => {
    const [c, other] = [await makeCompany("falsi"), await makeCompany("falsi2")];
    const v = await join(c, "falsi-v", "viewer");
    const pending = await invite(c, mail("falsi-attesa"));
    const payload = app.jwt.decode<any>(v.member.authorization.slice(7))!;
    const as = (changes: object) => status(call("GET", "/auth/me", bearer(app.jwt.sign({ ...payload, iat: undefined, exp: undefined, ...changes }))));
    expect(await as({})).toBe(200);
    expect(await as({ sub: other.id })).toBe(401);
    expect(await as({ member: "inesistente" })).toBe(401);
    expect(await as({ member: "" })).toBe(401);
    expect(await as({ member: pending.id })).toBe(401);
    expect(await as({ pwd: undefined })).toBe(401); // l'impronta per i membri è obbligatoria
    expect(await as({ role: "candidate" })).toBe(401);
    // Senza il segreto non si toglie il campo member per diventare owner
    const [head, , signature] = v.member.authorization.slice(7).split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, member: undefined, pwd: undefined })).toString("base64url");
    expect(await status(call("GET", "/auth/me", bearer(`${head}.${forged}.${signature}`)))).toBe(401);
    // E un token di membro non apre le altre aree
    expect(await status(call("GET", "/candidate/me", v.member))).toBe(401);
    expect(await status(call("GET", "/admin/overview", v.member))).toBe(401);
    expect(await status(call("POST", "/candidate/team/preview", v.member, { token: "x" }))).toBe(401);
  });
});

describe("gestione del team", () => {
  it("invito: email in minuscolo, solo l'hash nel database, link solo qui; doppioni e email dell'azienda 409", async () => {
    const c = await makeCompany("inviti");
    const res = await call("POST", "/company/members", c.owner, { email: ` ${mail("Collega").toUpperCase()} `, role: "viewer" });
    expect(res.statusCode).toBe(201);
    const email = mail("collega");
    const { member, inviteUrl, emailSent } = res.json();
    expect(member).toMatchObject({ email, role: "viewer", status: "invited", joinedAt: null });
    expect(new Date(member.inviteExpiresAt).getTime() - Date.now()).toBeGreaterThan(6.9 * DAY);
    expect(emailSent).toBe(false); // nei test l'SMTP non c'è
    expect(outbox.filter((m) => m.to === email && m.text.includes(inviteUrl))).toHaveLength(1);
    const row = await prisma.companyMember.findUniqueOrThrow({ where: { id: member.id } });
    expect(row.inviteTokenHash).toBe(sha256(tokenOf(inviteUrl)));
    expect(JSON.stringify(row)).not.toContain(tokenOf(inviteUrl));

    const list = await call("GET", "/company/members", c.owner);
    expect(list.json()).toEqual({ members: [member] });

    expect(await outcome(call("POST", "/company/members", c.owner, { email: email.toUpperCase(), role: "recruiter" }))).toEqual([409, "conflict"]);
    expect(await outcome(call("POST", "/company/members", c.owner, { email: c.email.toUpperCase(), role: "viewer" }))).toEqual([409, "conflict"]);
    for (const bad of [{ email: mail("x"), role: "owner" }, { email: mail("x") }, { email: "x", role: "viewer" }, { email: mail("x"), role: "viewer", companyId: "altra" }]) {
      expect(await status(call("POST", "/company/members", c.owner, bad))).toBe(400);
    }
    const twice = await Promise.all([1, 2].map(() => status(call("POST", "/company/members", c.owner, { email: mail("doppio"), role: "viewer" }))));
    expect(twice.sort()).toEqual([201, 409]);
  });

  it("al massimo 50 persone, anche con due inviti insieme", async () => {
    const c = await makeCompany("tetto");
    await prisma.companyMember.createMany({
      data: Array.from({ length: 49 }, (_, i) => ({ companyId: c.id, email: mail(`tetto${i}`), role: "viewer", inviteTokenHash: sha256(`${suffix}${i}`), inviteExpiresAt: new Date(Date.now() + DAY) })),
    });
    const res = await Promise.all(["a", "b"].map((n) => status(call("POST", "/company/members", c.owner, { email: mail(`tetto-${n}`), role: "viewer" }))));
    expect(res.sort()).toEqual([201, 409]);
    expect(await prisma.companyMember.count({ where: { companyId: c.id } })).toBe(50);
  });

  it("i membri di un'altra azienda non si toccano: 404", async () => {
    const [c, other] = [await makeCompany("mia"), await makeCompany("altrui")];
    const v = await join(other, "altrui-v", "viewer");
    expect(await status(call("PATCH", `/company/members/${v.id}`, c.owner, { role: "recruiter" }))).toBe(404);
    expect(await status(call("POST", `/company/members/${v.id}/renew`, c.owner))).toBe(404);
    expect(await status(call("DELETE", `/company/members/${v.id}`, c.owner))).toBe(404);
    expect((await call("GET", "/auth/me", v.member)).json().member.role).toBe("viewer");
    expect((await call("GET", "/company/members", c.owner)).json().members).toEqual([]);
  });

  it("cambio di ruolo, rimozione e uscita valgono subito, con lo stesso token", async () => {
    const c = await makeCompany("subito");
    const r = await join(c, "subito-r", "recruiter");
    expect(await status(call("GET", "/company/ai", r.member))).toBe(200);
    expect(await status(call("PATCH", `/company/members/${r.id}`, r.member, { role: "recruiter" }))).toBe(403);
    expect(await status(call("PATCH", `/company/members/${r.id}`, c.owner, { role: "owner" }))).toBe(400);
    expect((await call("PATCH", `/company/members/${r.id}`, c.owner, { role: "viewer" })).json().member).toMatchObject({ role: "viewer", status: "active", inviteExpiresAt: null });
    expect(await status(call("GET", "/company/ai", r.member))).toBe(403);

    expect(await status(call("DELETE", `/company/members/${r.id}`, c.owner))).toBe(204);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(401);
    expect(await status(call("POST", "/candidate/company/session", r.user.headers))).toBe(404);
    expect(Object.keys((await login(r.user.email)).json())).toEqual(["candidate"]);
    // Rientrato con un nuovo invito: il token di prima resta spento
    const again = await invite(c, r.user.email, "recruiter");
    const back = bearer((await accept(r.user.headers, again.token)).json().token);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(401);
    expect(await status(call("GET", "/auth/me", back))).toBe(200);
    // Esce da solo
    expect(await status(call("DELETE", "/candidate/team", r.user.headers))).toBe(204);
    expect(await status(call("GET", "/auth/me", back))).toBe(401);
    expect(await status(call("DELETE", "/candidate/team", r.user.headers))).toBe(404);
  });

  it("oltre 30 inviti all'ora per azienda: 429, anche con un altro accesso", async () => {
    const c = await makeCompany("raffica");
    const { id } = await invite(c, mail("raffica-1"));
    for (let i = 0; i < 29; i++) expect(await status(call("POST", `/company/members/${id}/renew`, c.owner))).toBe(200);
    const other = bearer(app.jwt.sign({ sub: c.id, role: "company" }));
    expect(await status(call("POST", `/company/members/${id}/renew`, other))).toBe(429);
    expect(await status(call("POST", "/company/members", other, { email: mail("raffica-2"), role: "viewer" }))).toBe(429);
  });
});

describe("accettazione dell'invito", () => {
  it("serve l'accesso con l'email dell'invito; anteprima, ingresso, poi il link è usato", async () => {
    const c = await makeCompany("entra");
    const [user, stranger] = [await makeUser("entra-r"), await makeUser("estraneo")];
    const { id, token } = await invite(c, user.email);
    for (const step of ["preview", "accept"]) {
      const url = `/candidate/team/${step}`;
      expect(await status(call("POST", url, {}, { token }))).toBe(401);
      expect(await status(call("POST", url, c.owner, { token }))).toBe(401);
      const wrong = await call("POST", url, stranger.headers, { token });
      expect([wrong.statusCode, wrong.json().error]).toEqual([403, "forbidden"]);
      expect(wrong.body).not.toMatch(new RegExp(`entra Srl|${user.email}`));
      expect(await status(call("POST", url, user.headers, { token: "x".repeat(32) }))).toBe(404);
      expect(await status(call("POST", url, user.headers, { token: sha256(token) }))).toBe(404);
      expect(await status(call("POST", url, user.headers, { token: { not: "" } }))).toBe(400);
    }
    expect((await call("POST", "/candidate/team/preview", user.headers, { token })).json()).toEqual({ companyName: "entra Srl", role: "recruiter", email: user.email });

    const res = await accept(user.headers, token);
    expect(res.statusCode).toBe(200);
    const exp = (h: Headers) => app.jwt.decode<{ exp: number }>(h.authorization.slice(7))!.exp;
    expect(exp(bearer(res.json().token))).toBe(exp(user.headers)); // scade con il token utente
    expect((await call("GET", "/company/members", bearer(res.json().token))).json().members[0]).toMatchObject({ id, status: "active", inviteExpiresAt: null });

    for (const step of ["preview", "accept"]) {
      expect(await outcome(call("POST", `/candidate/team/${step}`, user.headers, { token }))).toEqual([410, "invite_expired"]);
    }
    expect(await status(call("POST", `/company/members/${id}/renew`, c.owner))).toBe(409);
  });

  it("due accettazioni insieme: una sola entra; rinnovato, annullato e scaduto non aprono", async () => {
    const c = await makeCompany("uno");
    const user = await makeUser("uno-r");
    const first = await invite(c, user.email);
    const second = tokenOf((await call("POST", `/company/members/${first.id}/renew`, c.owner)).json().inviteUrl);
    expect(await status(accept(user.headers, first.token))).toBe(404);
    await prisma.companyMember.update({ where: { id: first.id }, data: { inviteExpiresAt: new Date(Date.now() - 1000) } });
    expect(await outcome(accept(user.headers, second))).toEqual([410, "invite_expired"]);
    const third = tokenOf((await call("POST", `/company/members/${first.id}/renew`, c.owner)).json().inviteUrl);
    expect((await Promise.all([accept(user.headers, third), accept(user.headers, third)])).map((r) => r.statusCode).sort()).toEqual([200, 410]);

    const gone = await invite(c, mail("uno-via"));
    await call("DELETE", `/company/members/${gone.id}`, c.owner);
    expect(await status(accept((await makeUser("uno-via")).headers, gone.token))).toBe(404);
  });

  it("un account in due team insieme: ne passa uno", async () => {
    const [a, b] = [await makeCompany("due-a"), await makeCompany("due-b")];
    const user = await makeUser("due-r");
    const tokens = [(await invite(a, user.email)).token, (await invite(b, user.email)).token];
    expect((await Promise.all(tokens.map((t) => accept(user.headers, t)))).map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(await prisma.companyMember.count({ where: { accountId: user.id } })).toBe(1);
  });

  it("chi gestisce un'azienda non entra nel team di un altro, neanche con l'azienda senza account collegato", async () => {
    const [a, b] = [await makeCompany("capo-a"), await makeCompany("capo-b")];
    expect(await outcome(accept(b.user, (await invite(a, b.email)).token))).toEqual([409, "conflict"]);
    const old = await makeUser("capo-vecchio");
    await prisma.company.create({ data: { name: "Vecchia Srl", email: old.email, passwordHash } });
    expect(await outcome(accept(old.headers, (await invite(a, old.email)).token))).toEqual([409, "conflict"]);
  });

  it("team e richiesta azienda si escludono: l'approvazione non dà mai due aziende", async () => {
    const c = await makeCompany("scelta");
    const r = await join(c, "scelta-r", "recruiter");
    const ask = (h: Headers) => call("POST", "/candidate/company/request", h, { companyName: "Mia Srl" });
    expect(await outcome(ask(r.user.headers))).toEqual([409, "conflict"]);

    const u = await makeUser("scelta-u");
    const { token } = await invite(c, u.email);
    expect(await status(ask(u.headers))).toBe(201);
    expect(await outcome(accept(u.headers, token))).toEqual([409, "conflict"]);
    const { id } = await prisma.companyRequest.findFirstOrThrow({ where: { accountId: u.id } });
    expect(await status(call("POST", `/admin/company-requests/${id}/approve`, admin))).toBe(200);
    expect(await outcome(accept(u.headers, token))).toEqual([409, "conflict"]);
    expect((await call("POST", "/candidate/company/session", u.headers)).json().company.name).toBe("Mia Srl");

    // Insieme: uno solo dei due passa. Dopo un rifiuto si può entrare
    const w = await makeUser("scelta-w");
    const inv = await invite(c, w.email);
    const [joined, asked] = await Promise.all([accept(w.headers, inv.token), ask(w.headers)]);
    expect([joined.statusCode === 200, asked.statusCode === 201].filter(Boolean)).toHaveLength(1);
    const z = await makeUser("scelta-z");
    const last = await invite(c, z.email);
    const req = (await ask(z.headers)).json().request.id;
    expect(await status(call("POST", `/admin/company-requests/${req}/reject`, admin, {}))).toBe(200);
    expect(await status(accept(z.headers, last.token))).toBe(200);
  });

  it("oltre 30 tentativi all'ora per account: 429", async () => {
    const user = await makeUser("prove");
    for (let i = 0; i < 30; i++) expect(await status(accept(user.headers, "z".repeat(32)))).toBe(404);
    expect(await status(accept(user.headers, "z".repeat(32)))).toBe(429);
    expect(await status(call("POST", "/candidate/team/preview", user.headers, { token: "z".repeat(32) }))).toBe(429);
  });
});

describe("accesso dei membri", () => {
  it("login e session aprono l'azienda ai membri attivi, non agli invitati; senza password giusta la risposta è la stessa", async () => {
    const c = await makeCompany("porta");
    const v = await join(c, "porta-v", "viewer");
    const waiting = await makeUser("porta-attesa");
    await invite(c, waiting.email);
    expect(Object.keys((await login(waiting.email)).json())).toEqual(["candidate"]);
    expect(await status(call("POST", "/candidate/company/session", waiting.headers))).toBe(404);

    const tokens = (await login(v.user.email.toUpperCase())).json();
    expect(Object.keys(tokens).sort()).toEqual(["candidate", "company"]);
    const session = await call("POST", "/candidate/company/session", v.user.headers);
    expect((await call("GET", "/candidate/company", v.user.headers)).json().team).toMatchObject({ role: "viewer", closed: false });
    expect(session.json().company).toEqual({ id: c.id, name: "porta Srl" });
    for (const token of [tokens.company, session.json().token]) {
      expect((await call("GET", "/auth/me", bearer(token))).json().member).toEqual({ email: v.user.email, role: "viewer" });
      expect(await status(call("POST", "/auth/password", bearer(token), { currentPassword: password, newPassword: "password-nuova-1" }))).toBe(403);
    }
    const [member, plain, nobody] = [await login(v.user.email, "sbagliata"), await login(waiting.email, "sbagliata"), await login(mail("nessuno"), "sbagliata")];
    expect([member, plain, nobody].map((r) => r.statusCode)).toEqual([401, 401, 401]);
    expect(new Set([member.body, plain.body, nobody.body]).size).toBe(1);
  });

  it("il token cade se cambia la SUA password, non quella dell'azienda", async () => {
    const c = await makeCompany("chiavi");
    const r = await join(c, "chiavi-r", "recruiter");
    expect(await status(call("POST", "/auth/password", c.owner, { currentPassword: password, newPassword: "password-nuova-1" }))).toBe(200);
    expect(await status(call("GET", "/auth/me", c.owner))).toBe(401);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(200);
    await call("POST", "/password/forgot", {}, { email: r.user.email });
    const code = /code=(\S+)/.exec(outbox.filter((m) => m.to === r.user.email).at(-1)!.text)![1];
    expect(await status(call("POST", "/password/reset", {}, { code, newPassword: "password-nuova-2" }))).toBe(204);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(401);
    expect(Object.keys((await login(r.user.email, "password-nuova-2")).json()).sort()).toEqual(["candidate", "company"]);
  });

  it("azienda chiusa: nessun accesso e nessun ingresso; riaperta, torna tutto", async () => {
    const c = await makeCompany("chiusa");
    const r = await join(c, "chiusa-r", "recruiter");
    const late = await makeUser("chiusa-dopo");
    const { token } = await invite(c, late.email);
    expect(await status(call("POST", `/admin/companies/${c.id}/close`, admin))).toBe(200);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(401);
    expect(Object.keys((await login(r.user.email)).json())).toEqual(["candidate"]);
    expect(await outcome(call("POST", "/candidate/company/session", r.user.headers))).toEqual([403, "company_closed"]);
    for (const step of ["preview", "accept"]) {
      expect(await outcome(call("POST", `/candidate/team/${step}`, late.headers, { token }))).toEqual([403, "company_closed"]);
    }
    expect(await status(call("POST", `/admin/companies/${c.id}/reopen`, admin))).toBe(200);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(200);
    expect(await status(accept(late.headers, token))).toBe(200);
  });

  it("account eliminato: sparisce dal team; azienda cancellata: spariscono i membri, l'account resta", async () => {
    const c = await makeCompany("fine");
    const [r, v] = [await join(c, "fine-r", "recruiter"), await join(c, "fine-v", "viewer")];
    expect(await status(call("DELETE", "/candidate/me", r.user.headers))).toBe(204);
    expect(await status(call("GET", "/auth/me", r.member))).toBe(401);
    expect((await call("GET", "/company/members", c.owner)).json().members.map((m: any) => m.email)).toEqual([v.user.email]);
    // Chi si registra di nuovo con la stessa email non ritrova il posto
    await makeUser("fine-r");
    expect(Object.keys((await login(r.user.email)).json())).toEqual(["candidate"]);
    await prisma.company.delete({ where: { id: c.id } });
    expect(await status(call("GET", "/auth/me", v.member))).toBe(401);
    expect(await status(call("POST", "/candidate/company/session", v.user.headers))).toBe(404);
    expect(await prisma.companyMember.count({ where: { companyId: c.id } })).toBe(0);
    expect(await status(call("GET", "/candidate/me", v.user.headers))).toBe(200);
  });

  it("gli inviti mai accettati si cancellano 30 giorni dopo la scadenza, i membri mai", async () => {
    const c = await makeCompany("pulizia");
    const v = await join(c, "pulizia-v", "viewer");
    const [old, recent] = [await invite(c, mail("pulizia-31")), await invite(c, mail("pulizia-29"))];
    const expired = (id: string, days: number) => prisma.companyMember.update({ where: { id }, data: { inviteExpiresAt: new Date(Date.now() - days * DAY) } });
    await expired(old.id, 31);
    await expired(recent.id, 29);
    await purgeExpired(prisma);
    const left = await prisma.companyMember.findMany({ where: { companyId: c.id }, select: { id: true } });
    expect(left.map((m) => m.id).sort()).toEqual([v.id, recent.id].sort());
  });
});
