// Regole degli abbonamenti (docs/proposte/abbonamenti.md): limiti, sospensione, mese italiano, storico.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { roleRoomIds } from "../rooms/catalog.js";
import { ROOM_TEMPLATES } from "../rooms/custom/templates.js";
import { consentAndStart, createCandidate, get, post, registerCompany } from "../routes/test-helpers.js";
import { PLANS, consumeAiCreation, romeDay, romeDayEnd, withinPlan } from "./plans.js";

const prefix = `test-plans-${Date.now()}`;
const GAMES = "/api/company/custom-games";
const ROOMS = "/api/company/custom-rooms";
const DRAFT = ROOM_TEMPLATES[0]!.draft;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string>;
let admin: Record<string, string>;
let id = "";
let n = 0;

const set = (data: Parameters<typeof prisma.company.update>[0]["data"]) => prisma.company.update({ where: { id }, data });
const patch = (payload: unknown, headers = admin, company = id) =>
  app.inject({ method: "PATCH", url: `/api/admin/companies/${company}/plan`, payload: payload as object, headers });
const plan = async () => (await get(app, "/api/company/plan", auth)).json();
const invite = (extra = {}) => post(app, "/api/candidates", { name: "Ada Neri", email: "ada@example.com", ...extra }, auth);
const newGame = () => post(app, GAMES, { name: "Gioco", role: "sviluppatore", roomIds: roleRoomIds("sviluppatore").slice(0, 1) }, auth);
const newRoom = () => post(app, ROOMS, { draft: DRAFT }, auth);
const useInvites = async (count: number) => {
  const { resetsOn } = await plan();
  const month = new Date(Date.parse(resetsOn) - 86_400_000).toISOString().slice(0, 7);
  await prisma.usage.upsert({ where: { companyId_month: { companyId: id, month } }, create: { companyId: id, month, invites: count }, update: { invites: count } });
};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const row = await prisma.admin.create({ data: { email: `${prefix}-admin@example.com`, passwordHash: "x" } });
  admin = { authorization: `Bearer ${signToken(app, row.id, "admin")}` };
});
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
  const email = `${prefix}-${n++}@example.com`;
  auth = await registerCompany(app, email);
  id = (await prisma.company.findUniqueOrThrow({ where: { email } })).id;
  await set({ plan: "starter" });
});
afterEach(() => { vi.useRealTimers(); });
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await prisma.admin.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("limiti", () => {
  it("il listino del sito è uguale a quello del server", async () => {
    const url = new URL("../../../web/src/company/plans.ts", import.meta.url).href;
    const web = (await import(url)) as { PLANS: Record<string, unknown>[] };
    expect(web.PLANS.map(({ recommended: _, ...p }) => p)).toEqual(PLANS);
  });

  it("un'azienda nuova parte da Starter, attiva, senza scadenza e senza IA", async () => {
    const fresh = await prisma.company.create({ data: { name: "Nuova", email: `${prefix}-fresh@example.com`, passwordHash: "x" } });
    expect(fresh).toMatchObject({ plan: "starter", planStatus: "active", planRenewsAt: null, planRequested: null, aiEnabled: false });
  });

  it("inviti: 403 al limite con consumo e data; cancellare un candidato non restituisce il posto", async () => {
    await useInvites(49);
    const c = await createCandidate(app, auth);
    expect((await plan()).usage.invites).toEqual({ used: 50, max: 50 });
    const res = await invite();
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ error: "plan_limit", limit: { resource: "invites", used: 50, max: 50, resetsOn: (await plan()).resetsOn } });
    await app.inject({ method: "DELETE", url: `/api/candidates/${c.id}`, headers: auth });
    expect((await invite()).statusCode).toBe(403);
    expect(await prisma.candidate.count({ where: { companyId: id } })).toBe(0);
  });

  it("gruppo di inviti: se non ci stanno tutti non se ne crea nessuno e si dice quanti posti restano", async () => {
    await useInvites(47);
    const res = await invite({ groupSize: 5 });
    expect(res.json()).toMatchObject({ error: "plan_limit", limit: { used: 47, max: 50 } });
    expect(res.json().message).toContain("restano 3 posti");
    expect(await prisma.candidate.count({ where: { companyId: id } })).toBe(0);
    // ne conta uno per volta, non l'intero gruppo
    expect((await invite({ groupSize: 3 })).statusCode).toBe(201);
    expect((await plan()).usage.invites.used).toBe(48);
  });

  it("richieste contemporanee non superano il limite", async () => {
    await useInvites(48);
    const codes = (await Promise.all(Array.from({ length: 8 }, () => invite()))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 201)).toHaveLength(2);
    expect(codes.filter((c) => c === 403)).toHaveLength(6);
    const games = (await Promise.all(Array.from({ length: 6 }, newGame))).map((r) => r.statusCode);
    expect(games.filter((c) => c === 201)).toHaveLength(3);
    expect(games.filter((c) => c === 403)).toHaveLength(3);
    const rooms = (await Promise.all(Array.from({ length: 8 }, newRoom))).map((r) => r.statusCode);
    expect(rooms.filter((c) => c === 201)).toHaveLength(5);
    expect(rooms.filter((c) => c === 403)).toHaveLength(3);
    expect((await plan()).usage).toMatchObject({ invites: { used: 50 }, games: { used: 3 }, rooms: { used: 5 } });
  });

  it("se la creazione fallisce il posto non si perde", async () => {
    const broken = () => prisma.candidate.create({ data: { companyId: "manca", name: "x", email: "x@example.com", inviteToken: "x", inviteExpiresAt: new Date() } });
    await expect(withinPlan(id, "invites", broken)).rejects.toThrow();
    expect((await plan()).usage.invites.used).toBe(0);
  });

  it("giochi: contano quelli attivi, archiviarne uno libera il posto", async () => {
    const first = (await newGame()).json();
    await newGame();
    await newGame();
    const res = await newGame();
    expect([res.statusCode, res.json().limit]).toEqual([403, { resource: "games", used: 3, max: 3, resetsOn: null }]);
    await app.inject({ method: "DELETE", url: `${GAMES}/${first.id}`, headers: auth });
    expect((await newGame()).statusCode).toBe(201);
  });

  it("stanze: una nuova versione non conta e si può fare anche al limite", async () => {
    const first = (await newRoom()).json();
    for (let i = 0; i < 4; i++) expect((await newRoom()).statusCode).toBe(201);
    expect((await newRoom()).json().limit).toEqual({ resource: "rooms", used: 5, max: 5, resetsOn: null });
    await prisma.customRoom.update({ where: { id: first.id }, data: { publishedAt: new Date() } });
    const next = await app.inject({ method: "PUT", url: `${ROOMS}/${first.id}`, payload: { draft: DRAFT }, headers: auth });
    expect([next.statusCode, next.json().version]).toEqual([200, 2]);
    expect((await plan()).usage.rooms.used).toBe(5);
  });

  it("Enterprise non ha limiti di inviti", async () => {
    await set({ plan: "enterprise" });
    await useInvites(5000);
    expect((await invite({ groupSize: 900 })).statusCode).toBe(201);
    expect((await plan()).usage.invites).toEqual({ used: 5001, max: null });
  });

  it("piano più piccolo: niente si cancella, si ferma solo l'aggiunta", async () => {
    await set({ plan: "pro" });
    for (let i = 0; i < 5; i++) await newGame();
    expect((await patch({ plan: "starter" })).statusCode).toBe(204);
    expect((await get(app, GAMES, auth)).json().games).toHaveLength(5);
    expect((await newGame()).json()).toMatchObject({ error: "plan_limit", limit: { used: 5, max: 3 } });
  });
});

describe("mese in ora italiana", () => {
  it.each([
    ["inverno", "2026-12-31T22:59:59Z", "2026-12", "2026-12-31T23:00:00Z", "2027-01"],
    ["estate", "2027-06-30T21:59:59Z", "2027-06", "2027-06-30T22:00:00Z", "2027-07"],
  ])("%s: il conto riparte a mezzanotte italiana", async (_, before, m1, after, m2) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(before) });
    await prisma.usage.create({ data: { companyId: id, month: m1, invites: 50 } });
    const one = () => withinPlan(id, "invites");
    await expect(one()).rejects.toMatchObject({ code: "plan_limit", details: { limit: { resetsOn: `${m2}-01` } } });
    vi.setSystemTime(new Date(after));
    await one();
    expect((await prisma.usage.findMany({ where: { companyId: id }, orderBy: { month: "asc" } })).map((u) => [u.month, u.invites])).toEqual([[m1, 50], [m2, 1]]);
  });
});

describe("creazioni con la nostra IA", () => {
  it("spenta di base; accesa conta e si ferma al limite anche con richieste insieme", async () => {
    await expect(consumeAiCreation(id)).rejects.toMatchObject({ status: 403, code: "ai_not_enabled" });
    await set({ aiEnabled: true });
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => consumeAiCreation(id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(10);
    await expect(consumeAiCreation(id)).rejects.toMatchObject({ status: 403, code: "plan_limit", details: { limit: { resource: "aiCreations", used: 10, max: 10 } } });
    expect((await plan()).usage).toMatchObject({ aiCreations: { used: 10 }, invites: { used: 0 } });
  });
});

describe("azienda sospesa", () => {
  it("si fermano solo le cose nuove; chi è già invitato gioca, i dati si leggono e si cancellano", async () => {
    const c = await createCandidate(app, auth);
    const other = await createCandidate(app, auth);
    const room = (await newRoom()).json();
    await set({ aiEnabled: true });
    expect((await patch({ planStatus: "suspended" })).statusCode).toBe(204);
    for (const res of [await invite(), await newGame(), await newRoom()]) expect([res.statusCode, res.json().error]).toEqual([403, "plan_suspended"]);
    await expect(consumeAiCreation(id)).rejects.toMatchObject({ code: "plan_suspended" });

    await consentAndStart(app, c.play);
    for (const url of ["/api/candidates", `/api/candidates/${c.id}`, "/api/company/reports?role=sviluppatore", GAMES, ROOMS]) {
      expect((await get(app, url, auth)).statusCode, url).toBe(200);
    }
    expect((await app.inject({ method: "PUT", url: `${ROOMS}/${room.id}`, payload: { draft: DRAFT }, headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "DELETE", url: `/api/candidates/${other.id}`, headers: auth })).statusCode).toBe(204);
  });

  it("la scadenza passata non blocca da sola", async () => {
    await set({ planRenewsAt: new Date("2020-01-01") });
    expect((await invite()).statusCode).toBe(201);
  });
});

it("la demo pubblica non ha limiti, neanche con l'azienda che la ospita sospesa", async () => {
  await post(app, "/api/demo", {});
  const demo = await prisma.company.findUniqueOrThrow({ where: { email: config.demoCompanyEmail } });
  const { plan: oldPlan, planStatus } = demo;
  await prisma.company.update({ where: { id: demo.id }, data: { plan: "starter", planStatus: "suspended" } });
  try {
    const res = await post(app, "/api/demo", {});
    expect(res.statusCode).toBe(201);
    await consentAndStart(app, `/api/play/${res.json().token}`);
    expect(await prisma.usage.count({ where: { companyId: demo.id } })).toBe(0);
  } finally {
    await prisma.company.update({ where: { id: demo.id }, data: { plan: oldPlan, planStatus } });
  }
});

describe("amministratore", () => {
  it("cambia l'abbonamento; lo storico dice che cosa, chi e quando, solo per ciò che cambia", async () => {
    const started = Date.now();
    expect((await patch({ plan: "pro", planStatus: "active", planRenewsAt: "2027-04-30", aiEnabled: true })).statusCode).toBe(204);
    expect((await patch({ planRenewsAt: null })).statusCode).toBe(204);
    const detail = (await get(app, `/api/admin/companies/${id}`, admin)).json();
    expect(detail.company).toMatchObject({ plan: "pro", planStatus: "active", planRenewsAt: null, aiEnabled: true, usage: { invites: { used: 0, max: 250 } } });
    const rows = detail.planChanges as { field: string; before: string; after: string; changedBy: string; createdAt: string }[];
    expect(rows.map((r) => [r.field, r.before, r.after]).sort()).toEqual([
      ["aiEnabled", "false", "true"], ["plan", "starter", "pro"], ["planRenewsAt", "2027-04-30", null], ["planRenewsAt", null, "2027-04-30"],
    ].sort());
    expect(rows.every((r) => r.changedBy === `${prefix}-admin@example.com` && Date.parse(r.createdAt) >= started - 1000)).toBe(true);
  });

  it("richiesta di un piano: la fa l'azienda, la chiude l'amministratore", async () => {
    const ask = (plan: string) => post(app, "/api/company/plan/request", { plan }, auth);
    expect((await ask("starter")).statusCode).toBe(409);
    expect((await ask("oro")).statusCode).toBe(400);
    expect((await ask("pro")).json()).toMatchObject({ plan: "starter", planRequested: "pro" });
    await patch({ planRequested: null });
    expect((await plan()).planRequested).toBeNull();
    await ask("pro");
    await patch({ plan: "pro" });
    expect(await plan()).toMatchObject({ plan: "pro", planRequested: null });
  });

  it("dati non validi, azienda inesistente, altri ruoli", async () => {
    for (const bad of [{ plan: "oro" }, { planStatus: "x" }, { planRenewsAt: "2027-02-30" }, { planRequested: "pro" }, { passwordHash: "x" }]) {
      expect((await patch(bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    expect((await patch({ plan: "pro" }, admin, "manca")).statusCode).toBe(404);
    expect((await patch({ plan: "pro" }, auth)).statusCode).toBe(401);
    expect((await get(app, "/api/admin/subscriptions", auth)).statusCode).toBe(401);
    expect((await get(app, "/api/company/plan", admin)).statusCode).toBe(401);
  });

  it("riepilogo: abbonamenti attivi per piano, valore annuo e rinnovi entro 30 giorni", async () => {
    const read = async () => (await get(app, "/api/admin/subscriptions", admin)).json();
    const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
    const base = await read();
    const pro = (s: any) => s.plans.find((p: any) => p.plan === "pro");
    await patch({ plan: "pro", planRenewsAt: inDays(20) });
    const now = await read();
    expect(pro(now).active).toBe(pro(base).active + 1);
    expect(now.yearlyValueEur).toBe(base.yearlyValueEur - 490 + 1490);
    expect(now.renewals).toContainEqual({ id, name: "Test Srl", plan: "pro", planRenewsAt: inDays(20) });
    await patch({ planRenewsAt: inDays(40) });
    expect((await read()).renewals.some((r: any) => r.id === id)).toBe(false);
    await patch({ planRenewsAt: inDays(-3), planStatus: "suspended" });
    const suspended = await read();
    expect([pro(suspended).active, pro(suspended).suspended]).toEqual([pro(base).active, pro(base).suspended + 1]);
  });
});

it("fine del giorno in Italia, anche nei giorni del cambio dell'ora", () => {
  const ends = {
    "2027-01-31": "2027-01-31T22:59:59.999Z",
    "2027-03-27": "2027-03-27T22:59:59.999Z",
    "2027-03-28": "2027-03-28T21:59:59.999Z", // ora legale dalle 2 di notte
    "2027-10-30": "2027-10-30T21:59:59.999Z",
    "2027-10-31": "2027-10-31T22:59:59.999Z", // ora solare dalle 3 di notte
    "2027-12-31": "2027-12-31T22:59:59.999Z",
  };
  for (const [day, end] of Object.entries(ends)) {
    expect(romeDayEnd(day).toISOString()).toBe(end);
    expect(romeDay(new Date(end))).toBe(day);
    expect(romeDay(new Date(Date.parse(end) + 1))).not.toBe(day);
  }
});
