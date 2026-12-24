import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { getRoom, roleRoomIds } from "../rooms/catalog.js";
import { adminRoutes } from "./routes.js";

const suffix = `${Date.now()}adm`;
// Due enigmi di una stanza del catalogo che nessun altro test di questo file usa
const puzzleMetaIds = getRoom(roleRoomIds("sviluppatore")[0]!)!.puzzles.map((p) => p.id);
const SECRET_NAME = "Zeffirino Segretissimo";
const SECRET_EMAIL = `zeffirino-${suffix}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let adminAuth: Record<string, string> = {};
let companyAuth: Record<string, string> = {};
let companyId = "";
let before: any;

const get = (url: string, headers: Record<string, string>) => app.inject({ method: "GET", url, headers });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();

  before = (await get("/api/admin/overview?days=30", await makeAdminAuth())).json();

  const company = await prisma.company.create({
    data: { name: `Azienda ${suffix}`, email: `adm-${suffix}@example.com`, passwordHash: "x" },
  });
  companyId = company.id;
  companyAuth = { authorization: `Bearer ${signToken(app, company.id, "company")}` };

  const now = Date.now();
  // 3 inviti: uno concluso (tutti gli enigmi risolti), uno scaduto, uno solo invitato
  const mk = async (n: number) =>
    prisma.candidate.create({
      data: {
        companyId,
        name: n === 1 ? SECRET_NAME : `Nome ${n}`,
        email: n === 1 ? SECRET_EMAIL : `c${n}-${suffix}@example.com`,
        inviteToken: `tok-${suffix}-${n}`,
        inviteExpiresAt: new Date(now + 86400000),
      },
    });
  const [c1, c2] = [await mk(1), await mk(2)];
  await mk(3);
  const startedAt = new Date(now - 3600_000);
  const s1 = await prisma.session.create({
    data: {
      candidateId: c1.id, roomId: "dev-1", consentVersion: "v", consentedAt: startedAt, startedAt,
      finishedAt: new Date(startedAt.getTime() + 600_000), endReason: "finished",
    },
  });
  await prisma.puzzleState.createMany({
    data: ["p1", "p2", "p3", "p4", "p5"].map((puzzleId) => ({ sessionId: s1.id, puzzleId, solvedAt: startedAt })),
  });
  await prisma.event.create({
    data: { sessionId: s1.id, eventId: "e1", t: 1, type: "session_meta", data: JSON.stringify({ device: "tablet" }) },
  });
  await prisma.session.create({
    data: {
      candidateId: c2.id, roomId: "dev-1", consentVersion: "v", consentedAt: startedAt, startedAt,
      finishedAt: new Date(startedAt.getTime() + 1200_000), endReason: "timeout",
    },
  });
  const account = await prisma.candidateAccount.create({
    data: { name: "Ernestina Riservata", email: `ern-${suffix}@example.com`, passwordHash: "x" },
  });
  await prisma.review.create({ data: { authorType: "company", companyId, rating: 4, comment: "Utile" } });
  await prisma.review.create({ data: { authorType: "candidate", candidateAccountId: account.id, rating: 5, comment: "Chiaro" } });
});

async function makeAdminAuth() {
  const admin = await prisma.admin.create({ data: { email: `admin-${suffix}@example.com`, passwordHash: "x" } });
  adminAuth = { authorization: `Bearer ${signToken(app, admin.id, "admin")}` };
  return adminAuth;
}

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `adm-${suffix}` } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: `ern-${suffix}` } } });
  await prisma.admin.deleteMany({ where: { email: { startsWith: `admin-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("amministrazione", () => {
  it("questionario: medie solo da 5 risposte in su", async () => {
    const ask = async () => (await get("/api/admin/overview?days=30", adminAuth)).json().feedback;
    const existing = await prisma.feedback.count();
    if (existing < 5) expect(await ask()).toBeNull();
    for (let n = 0; n < 5; n++) {
      const candidate = await prisma.candidate.create({
        data: { companyId, name: "Q", email: `q${n}-${suffix}@example.com`, inviteToken: `q-${suffix}-${n}`, inviteExpiresAt: new Date() },
      });
      const session = await prisma.session.create({ data: { candidateId: candidate.id, roomId: "dev-1", consentVersion: "v", consentedAt: new Date() } });
      await prisma.feedback.create({ data: { sessionId: session.id, clarity: 4, difficulty: 2, controls: 5 } });
      if (existing + n + 1 < 5) expect(await ask()).toBeNull();
    }
    const feedback = await ask();
    expect(feedback.count).toBeGreaterThanOrEqual(5);
    if (existing === 0) expect(feedback).toEqual({ count: 5, clarity: 4, difficulty: 2, controls: 5 });
    await prisma.candidate.deleteMany({ where: { email: { startsWith: "q", endsWith: `-${suffix}@example.com` } } });
  });

  it("overview: totali e serie", async () => {
    const res = await get("/api/admin/overview?days=30", adminAuth);
    expect(res.statusCode).toBe(200);
    const o = res.json();
    expect(o.totals.companies - before.totals.companies).toBe(1);
    expect(o.totals.invites - before.totals.invites).toBe(3);
    expect(o.totals.started - before.totals.started).toBe(2);
    expect(o.totals.completed - before.totals.completed).toBe(1);
    expect(o.totals.reviews - before.totals.reviews).toBe(2);
    expect(o.series).toHaveLength(30);
    const today = new Date().toISOString().slice(0, 10);
    expect(o.series[29].date).toBe(today);
    expect(o.series[29].invites - before.series[29].invites).toBe(3);
    expect(o.avgScorePct).not.toBeNull();
    expect(o.devices.tablet - before.devices.tablet).toBe(1);
    expect((await get("/api/admin/overview?days=7", adminAuth)).json().series).toHaveLength(7);
    expect((await get("/api/admin/overview?days=3", adminAuth)).statusCode).toBe(400);
  });

  it("aziende: conteggi e dettaglio", async () => {
    const list = (await get(`/api/admin/companies?q=${suffix}`, adminAuth)).json().companies;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: companyId, invites: 3, started: 2, completed: 1, rating: 4 });
    const detail = (await get(`/api/admin/companies/${companyId}`, adminAuth)).json();
    expect(detail.series).toHaveLength(30);
    expect(detail.rooms[0]).toMatchObject({ roomId: "dev-1", started: 2, completed: 1, avgScorePct: 1 });
    expect((await get("/api/admin/companies/inesistente", adminAuth)).statusCode).toBe(404);
  });

  it("recensioni: etichetta Candidato e riepilogo", async () => {
    const res = await get("/api/admin/reviews?author=candidate", adminAuth);
    const body = res.json();
    expect(body.reviews.length).toBeGreaterThan(0);
    for (const r of body.reviews) expect(r.authorLabel).toBe("Candidato");
    const all = (await get("/api/admin/reviews?rating=4", adminAuth)).json();
    expect(all.reviews.some((r: any) => r.authorLabel === `Azienda ${suffix}`)).toBe(true);
    expect(all.summary.distribution["4"]).toBe(all.summary.count);
  });

  // Crea `n` partite chiuse dell'azienda `owner` con lo stesso enigma visto e non risolto
  const play = async (owner: string, tag: string, n: number, puzzleId: string) => {
    for (let i = 0; i < n; i++) {
      const at = new Date();
      await prisma.candidate.create({
        data: {
          companyId: owner, name: "P", email: `${tag}${i}-${suffix}@example.com`, inviteToken: `${tag}-${suffix}-${i}`, inviteExpiresAt: at,
          session: {
            create: {
              roomId: "dev-1", consentVersion: "v", consentedAt: at, startedAt: at, finishedAt: at, endReason: "finished",
              puzzles: { create: { puzzleId, wrongAttempts: 2, hintsUsed: 1 } },
            },
          },
        },
      });
    }
  };
  const overview = async () => (await get("/api/admin/overview", adminAuth)).json();

  it("la demo pubblica non entra nei numeri e si conta a parte", async () => {
    const original = config.demoCompanyEmail;
    config.demoCompanyEmail = `adm-${suffix}-demo@example.com`;
    try {
      const start = await overview(); // l'azienda della demo non esiste ancora
      expect(start.demo).toEqual({ started24h: 0 });
      const demo = await prisma.company.create({ data: { name: "Demo", email: config.demoCompanyEmail, passwordHash: "x" } });
      await play(demo.id, "demo", 5, puzzleMetaIds[1]!);
      const end = await overview();
      expect(end.demo).toEqual({ started24h: 5 });
      for (const k of ["totals", "series", "devices", "rooms", "avgScorePct", "avgDurationSec", "puzzlesToReview"]) {
        expect(end[k]).toEqual(start[k]);
      }
    } finally {
      await prisma.company.deleteMany({ where: { email: config.demoCompanyEmail } });
      config.demoCompanyEmail = original;
    }
  });

  it("prove interrotte contate a parte; enigma da rivedere solo da 5 partite", async () => {
    const id = puzzleMetaIds[0]!;
    const find = (o: any) => o.puzzlesToReview.find((p: any) => p.puzzleId === id);
    const start = await overview();
    await play(companyId, "few", 4, id);
    const four = await overview();
    // Stanza dev-1 lasciata a metà: interrotte, non concluse
    expect(four.totals.interrupted - start.totals.interrupted).toBe(4);
    expect(four.totals.completed).toBe(start.totals.completed);
    if (!find(start)) expect(find(four)).toBeUndefined();
    await play(companyId, "fifth", 1, id);
    const five = await overview();
    expect(find(five)).toMatchObject({ seen: expect.any(Number), solvedRate: expect.any(Number), title: expect.any(String), room: expect.any(String) });
    expect(five.puzzlesToReview.length).toBeLessThanOrEqual(15);
    expect(Object.keys(find(five)).sort()).toEqual(["avgHints", "avgWrong", "puzzleId", "room", "seen", "solvedRate", "title"]);
    expect(JSON.stringify(five.puzzlesToReview)).not.toContain(suffix);
    await prisma.candidate.deleteMany({ where: { companyId, name: "P" } });
  });

  it("nessun dato personale dei candidati nelle risposte", async () => {
    for (const url of ["/api/admin/overview", "/api/admin/companies", `/api/admin/companies/${companyId}`, "/api/admin/reviews"]) {
      const text = (await get(url, adminAuth)).body;
      expect(text).not.toContain(SECRET_NAME);
      expect(text).not.toContain(SECRET_EMAIL);
      expect(text).not.toContain("Ernestina");
      expect(text).not.toContain(`ern-${suffix}`);
    }
  });

  it("candidati di tutte le aziende: elenco, filtri e conteggio", async () => {
    // Seconda azienda creata qui (dopo il test overview, che conta gli inviti)
    const other = await prisma.company.create({
      data: { name: `Beta ${suffix}`, email: `adm-${suffix}-b@example.com`, passwordHash: "x" },
    });
    await prisma.candidate.create({
      data: {
        companyId: other.id, name: "Altro Candidato", email: `other-${suffix}@example.com`,
        inviteToken: `tok-${suffix}-b`, inviteExpiresAt: new Date(Date.now() + 86400000),
      },
    });

    const all = (await get(`/api/admin/candidates?q=${suffix}`, adminAuth)).json();
    // q trova per email dei 3 candidati della prima azienda e per nome azienda/email dell'altro
    expect(all.pageSize).toBe(50);
    const ids = new Set(all.candidates.map((c: any) => c.companyId));
    expect(ids.has(companyId)).toBe(true);
    expect(ids.has(other.id)).toBe(true);
    expect(all.total).toBe(4);

    const one = (await get(`/api/admin/candidates?companyId=${companyId}`, adminAuth)).json();
    expect(one.total).toBe(3);
    expect(one.candidates.every((c: any) => c.companyId === companyId)).toBe(true);
    const finished = one.candidates.find((c: any) => c.email === SECRET_EMAIL);
    expect(finished).toMatchObject({ companyName: `Azienda ${suffix}`, status: "finished", language: null });
    expect(finished.scorePct).toBeGreaterThan(0);
    expect(one.candidates.find((c: any) => c.status === "expired").scorePct).not.toBeUndefined();

    // q per nome azienda, senza distinzione maiuscole/minuscole
    const byCompany = (await get(`/api/admin/candidates?q=BETA%20${suffix.toUpperCase()}`, adminAuth)).json();
    expect(byCompany.total).toBe(1);
    expect(byCompany.candidates[0].companyId).toBe(other.id);

    const st = (await get(`/api/admin/candidates?companyId=${companyId}&status=invited`, adminAuth)).json();
    expect(st.total).toBe(1);
    expect((await get(`/api/admin/candidates?companyId=${companyId}&page=2`, adminAuth)).json().candidates).toHaveLength(0);
    expect((await get("/api/admin/candidates?status=boh", adminAuth)).statusCode).toBe(400);

    const detail = (await get(`/api/admin/companies/${companyId}`, adminAuth)).json();
    expect(detail.candidatesCount).toBe(3);
  });

  it("candidati: gioco composto, stanze risolte e stanze della demo", async () => {
    const game = await prisma.customGame.create({
      data: { companyId, name: "Gioco su misura", role: "sviluppatore", roomIds: JSON.stringify(["stagista", "junior-dev", "mid-dev"]) },
    });
    const gameId = "sviluppatore:stagista,junior-dev,mid-dev";
    const c = await prisma.candidate.create({
      data: {
        companyId, name: "Composto", email: `comp-${suffix}@example.com`, inviteToken: `tok-${suffix}-comp`,
        inviteExpiresAt: new Date(Date.now() + 86400000), customGameId: game.id, gameId,
      },
    });
    const row = async () => (await get(`/api/admin/candidates?q=comp-${suffix}`, adminAuth)).json().candidates[0];
    expect(await row()).toMatchObject({ customGame: { id: game.id, name: "Gioco su misura" }, roomsSolved: 0, roomsTotal: 3, levelReached: 0 });
    expect(Object.keys((await row()).customGame)).toEqual(["id", "name"]);

    const at = new Date();
    await prisma.session.create({
      data: {
        candidateId: c.id, roomId: gameId, consentVersion: "v", consentedAt: at, startedAt: at, finishedAt: at, endReason: "timeout",
        rooms: { create: [{ roomId: "stagista", puzzleIds: "[]", status: "solved" }, { roomId: "junior-dev", puzzleIds: "[]", status: "timeout" }, { roomId: "mid-dev", puzzleIds: "[]", status: "timeout" }] },
      },
    });
    expect(await row()).toMatchObject({ status: "expired", roomsSolved: 1, roomsTotal: 3 });

    // Conclusa dal candidato con una stanza aperta e non finita: interrotta, fuori dalle completate
    const totals = async () => (await get("/api/admin/overview", adminAuth)).json().totals.completed;
    const byStatus = async (status: string) =>
      (await get(`/api/admin/candidates?companyId=${companyId}&status=${status}`, adminAuth)).json().candidates.map((x: any) => x.name);
    const completedBefore = await totals();
    const session = { candidateId: c.id };
    await prisma.session.update({ where: session, data: { endReason: "finished" } });
    expect(await row()).toMatchObject({ status: "finished", endedEarly: false });
    expect(await totals()).toBe(completedBefore + 1);
    await prisma.roomState.updateMany({ where: { session, roomId: "junior-dev" }, data: { status: "playing" } });
    expect(await row()).toMatchObject({ status: "finished", endedEarly: true });
    expect(await totals()).toBe(completedBefore);
    expect(await byStatus("interrupted")).toEqual(["Composto"]);
    expect(await byStatus("finished")).toEqual([SECRET_NAME]);
    // Partita vecchia con un enigma non risolto: stessa regola
    const old = { session: { candidate: { companyId }, roomId: "dev-1" }, puzzleId: "p5" };
    await prisma.puzzleState.updateMany({ where: old, data: { solvedAt: null } });
    expect(await byStatus("finished")).toEqual([]);
    expect((await get(`/api/admin/companies?q=${suffix}`, adminAuth)).json().companies.find((x: any) => x.id === companyId).completed).toBe(0);

    // La demo (email demo e azienda demo insieme) non si crea qui: basta che il suo gioco abbia 2 stanze
    expect(roleRoomIds("demo-sviluppatore")).toHaveLength(2);
  });

  it("token azienda o assente: 401", async () => {
    expect((await get("/api/admin/candidates", companyAuth)).statusCode).toBe(401);
    expect((await get("/api/admin/candidates", {})).statusCode).toBe(401);
    expect((await get("/api/admin/overview", companyAuth)).statusCode).toBe(401);
    expect((await get("/api/admin/reviews", {})).statusCode).toBe(401);
  });
});
