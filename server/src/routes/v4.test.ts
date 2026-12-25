// Versione 4: decisione umana, richieste del candidato, registro degli accessi, tempo in più.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { closedHash, hashPassword } from "../auth/password.js";
import { signToken } from "../auth/plugin.js";
import { prisma } from "../db/client.js";
import { outbox } from "../mail/mailer.js";
import { ROLE_ROOM_IDS, getRoom } from "../rooms/catalog.js";
import { PAUSE_BUDGET_SEC, roleMaxSec, roleTimeSec, roomTimeSec, sessionMaxSec } from "../services/game.js";
import { closeIfTimedOut } from "../services/session.js";
import { purgeExpired } from "../telemetry/retention.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const suffix = `${Date.now()}v4`;
const email = `test-v4-${suffix}@example.com`;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let other: Record<string, string> = {};

const call = (method: string, url: string, payload?: unknown, headers = auth) => app.inject({ method: method as any, url, payload: payload as any, headers });
const api = (id: string, path = "") => `/api/candidates/${id}${path}`;
const ago = (sec: number) => new Date(Date.now() - sec * 1000);
const detail = async (id: string) => (await get(app, api(id), auth)).json();
const listed = async (id: string) => (await get(app, "/api/candidates", auth)).json().candidates.find((c: any) => c.id === id);
const entries = async (id: string) => (await get(app, api(id, "/access"), auth)).json().entries as { actor: string; action: string; at: string }[];
const actions = async (id: string) => (await entries(id)).map((e) => e.action);

/** Candidato con il consenso dato, non ancora partito. */
async function consented() {
  const c = await createCandidate(app, auth);
  const version = (await get(app, c.play)).json().consent.version;
  expect((await post(app, `${c.play}/consent`, { accepted: true, version })).statusCode).toBe(204);
  return c;
}
async function finished() {
  const c = await createCandidate(app, auth);
  await consentAndStart(app, c.play);
  expect((await post(app, `${c.play}/finish`)).statusCode).toBe(200);
  return c;
}
const DEMO_EMAIL = `v4-${suffix}@demo.invalid`;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, email, "Test V4 Srl");
  other = await registerCompany(app, `test-v4-${suffix}-altra@example.com`, "Altra Srl");
});

// Più di 30 inviti nel file: ogni prova riparte dai contatori a zero
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-v4-${suffix}` } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { contains: suffix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("permessi e demo", () => {
  const routes: [string, string, unknown?][] = [
    ["PUT", "/decision", { outcome: "hold", reason: "Da rivedere" }],
    ["DELETE", "/decision"],
    ["POST", "/requests/review/close"],
    ["GET", "/access"],
    ["PATCH", "", { extraTimePct: 25 }],
  ];

  it("senza accesso 401, altra azienda e candidato inesistente 404, demo 409; niente cambia", async () => {
    const { id, play } = await finished();
    await post(app, `${play}/requests`, { kind: "review" });
    await call("PUT", api(id, "/decision"), { outcome: "stop", reason: "Motivo vero" });
    const demo = await createCandidate(app, auth, "Prova", DEMO_EMAIL);
    for (const [method, path, body] of routes) {
      const codes = [
        await call(method, api(id, path), body, {}),
        await call(method, api(id, path), body, other),
        await call(method, api("inesistente", path), body),
        await call(method, api(demo.id, path), body),
      ].map((r) => r.statusCode);
      expect(codes, `${method} ${path}`).toEqual([401, 404, 404, 409]);
    }
    const { candidate } = await detail(id);
    expect(candidate).toMatchObject({ extraTimePct: 0, decision: { outcome: "stop" }, requests: [{ status: "open" }] });
    expect(await prisma.accessLog.count({ where: { candidateId: demo.id } })).toBe(0);
  });

  it("chi gioca dalla demo non può fare richieste", async () => {
    const demo = await createCandidate(app, auth, "Prova", `b-${DEMO_EMAIL}`);
    await consentAndStart(app, demo.play);
    expect((await post(app, `${demo.play}/requests`, { kind: "deletion" })).statusCode).toBe(409);
    expect((await get(app, `${demo.play}/requests`)).statusCode).toBe(409);
  });
});

describe("decisione", () => {
  it("409 finché la prova non è conclusa, 400 su dati sbagliati, poi si salva, si sovrascrive e si toglie", async () => {
    const c = await createCandidate(app, auth);
    const put = (body: unknown) => call("PUT", api(c.id, "/decision"), body);
    const good = { outcome: "advance", reason: "  Ottima lettura del codice  " };
    expect((await put(good)).statusCode).toBe(409);
    const sessionId = await consentAndStart(app, c.play);
    expect((await put(good)).statusCode).toBe(409);
    // Tempo finito senza che nessuno abbia più aperto la partita: la prova è conclusa
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: ago(roleMaxSec("sviluppatore", 0) + 10) } });
    for (const bad of [{ ...good, outcome: "reject" }, { ...good, reason: " ab " }, { ...good, reason: "x".repeat(501) }, { outcome: "stop" }, { ...good, decidedBy: "io" }]) {
      expect((await put(bad)).statusCode).toBe(400);
    }
    const first = await put(good);
    expect(first.statusCode).toBe(200);
    expect(first.json().decision).toMatchObject({ outcome: "advance", reason: "Ottima lettura del codice", decidedBy: email });
    expect(Date.now() - Date.parse(first.json().decision.decidedAt)).toBeLessThan(10_000);
    const second = (await put({ outcome: "hold", reason: "Serve un colloquio" })).json().decision;
    expect((await detail(c.id)).candidate.decision).toEqual(second);
    expect((await listed(c.id)).decision).toBe("hold");
    // Il candidato non la riceve
    expect((await get(app, c.play)).body).not.toContain("Serve un colloquio");
    for (let i = 0; i < 2; i++) expect((await call("DELETE", api(c.id, "/decision"))).statusCode).toBe(204);
    expect((await detail(c.id)).candidate.decision).toBeNull();
    expect((await listed(c.id)).decision).toBeNull();
    // La seconda cancellazione non ha tolto nulla: una riga sola
    expect((await actions(c.id)).filter((a) => a !== "view")).toEqual(["decision_removed", "decision", "decision"]);
  });

  it("due decisioni insieme: ne resta una", async () => {
    const { id } = await finished();
    const all = await Promise.all(["advance", "stop"].map((outcome) => call("PUT", api(id, "/decision"), { outcome, reason: "Insieme" })));
    expect(all.map((r) => r.statusCode)).toEqual([200, 200]);
    expect(await prisma.decision.count({ where: { candidateId: id } })).toBe(1);
  });
});

describe("richieste del candidato", () => {
  it("serve il consenso; revisione solo a prova conclusa; cancellazione anche prima", async () => {
    const c = await createCandidate(app, auth);
    const ask = (kind: unknown) => post(app, `${c.play}/requests`, { kind });
    expect((await ask("deletion")).json().error).toBe("consent_required");
    const { play } = await consented();
    expect((await post(app, `${play}/requests`, { kind: "deletion" })).statusCode).toBe(201);
    await consentAndStart(app, c.play);
    expect((await ask("altro")).statusCode).toBe(400);
    expect((await post(app, `${c.play}/requests`, { kind: "review", text: "ciao" })).statusCode).toBe(400);
    expect((await ask("review")).statusCode).toBe(409);
    await post(app, `${c.play}/finish`);
    const res = await ask("review");
    expect(res.statusCode).toBe(201);
    expect(res.json().request).toMatchObject({ kind: "review", status: "open", closedAt: null });
    const again = await ask("review");
    expect([again.statusCode, again.json()]).toEqual([200, res.json()]);
    expect((await get(app, `${c.play}/requests`)).json().requests).toEqual([res.json().request]);
    expect((await post(app, `/api/play/${"x".repeat(32)}/requests`, { kind: "review" })).statusCode).toBe(404);
  });

  it("invii insieme: una sola richiesta aperta per tipo", async () => {
    const { id, play } = await finished();
    const all = await Promise.all([1, 2, 3, 4].map(() => post(app, `${play}/requests`, { kind: "review" })));
    expect(all.map((r) => r.statusCode).sort()).toEqual([200, 200, 200, 201]);
    expect(await prisma.candidateRequest.count({ where: { candidateId: id } })).toBe(1);
    // L'indice unico tiene anche se il controllo iniziale non vede l'altra richiesta (due istanze del server)
    await expect(prisma.candidateRequest.create({ data: { candidateId: id, kind: "review" } })).rejects.toMatchObject({ code: "P2002" });
    const find = vi.spyOn(prisma.candidateRequest, "findFirst").mockResolvedValueOnce(null);
    expect((await post(app, `${play}/requests`, { kind: "review" })).statusCode).toBe(200);
    find.mockRestore();
  });

  it("l'azienda la vede e la chiude una volta; il candidato può farne altre, che si richiudono", async () => {
    const { id, play } = await finished();
    const close = () => call("POST", api(id, "/requests/review/close"));
    expect((await close()).statusCode).toBe(409);
    await post(app, `${play}/requests`, { kind: "deletion" });
    expect((await close()).statusCode).toBe(409);
    for (let i = 0; i < 2; i++) {
      expect((await post(app, `${play}/requests`, { kind: "review" })).statusCode).toBe(201);
      const codes = (await Promise.all([close(), close()])).map((r) => r.statusCode);
      expect(codes.sort()).toEqual([200, 409]);
    }
    expect((await call("POST", api(id, "/requests/deletion/close"))).statusCode).toBe(404);
    const { requests } = (await detail(id)).candidate;
    expect(requests.map((r: any) => `${r.kind} ${r.status}`).sort()).toEqual(["deletion open", "review done", "review done"]);
    expect(requests.find((r: any) => r.status === "done").closedAt).toEqual(expect.any(String));
    expect((await listed(id)).requests).toEqual(requests);
    expect((await actions(id)).filter((a) => a === "request_closed")).toHaveLength(2);
  });

  it("dal portale: stesse regole, solo per i propri inviti", async () => {
    const mk = async (name: string, emailVerifiedAt: Date | null) => {
      const a = await prisma.candidateAccount.create({ data: { name, email: `${name}-${suffix}@example.com`, passwordHash: await hashPassword("una-password-lunga"), emailVerifiedAt } });
      return { id: a.id, email: a.email, headers: { authorization: `Bearer ${signToken(app, a.id, "candidate")}` } };
    };
    const mine = await mk("mio", new Date());
    const stranger = await mk("estraneo", new Date());
    const c = await createCandidate(app, auth, "Mio Nome", mine.email);
    const ask = (kind: string, headers: Record<string, string> = mine.headers) => post(app, `/api/candidate/invites/${c.id}/requests`, { kind }, headers);
    expect((await ask("deletion")).statusCode).toBe(403);
    await consentAndStart(app, c.play);
    expect((await ask("review")).statusCode).toBe(409);
    await post(app, `${c.play}/finish`);
    expect((await ask("review", {})).statusCode).toBe(401);
    expect((await ask("review", auth)).statusCode).toBe(401);
    expect((await ask("review", stranger.headers)).statusCode).toBe(404);
    const res = await ask("review");
    expect(res.statusCode).toBe(201);
    // Stessa richiesta dal link d'invito
    expect((await post(app, `${c.play}/requests`, { kind: "review" })).statusCode).toBe(200);
    await call("PUT", api(c.id, "/decision"), { outcome: "stop", reason: "Motivo riservato" });
    const invites = await get(app, "/api/candidate/invites", mine.headers);
    expect(invites.json().invites[0].requests).toEqual([res.json().request]);
    expect(invites.body).not.toMatch(/decision|Motivo riservato/);
    // Con l'email non verificata l'invito non è suo finché non lo riscatta
    await prisma.candidateAccount.update({ where: { id: mine.id }, data: { emailVerifiedAt: null } });
    expect((await ask("deletion")).statusCode).toBe(404);
  });
});

describe("registro degli accessi", () => {
  it("view una volta all'ora per persona, anche con aperture insieme; le altre azioni sempre", async () => {
    const { id } = await createCandidate(app, auth);
    await Promise.all([1, 2, 3].map(() => get(app, api(id), auth)));
    await get(app, api(id), other);
    expect(await entries(id)).toEqual([{ actor: email, action: "view", at: expect.any(String) }]);
    await prisma.accessLog.updateMany({ where: { candidateId: id }, data: { at: ago(3590) } });
    await get(app, api(id), auth);
    expect(await actions(id)).toHaveLength(1);
    // Le righe vecchie hanno l'id della loro ora
    await prisma.accessLog.deleteMany({ where: { candidateId: id } });
    await prisma.accessLog.create({ data: { candidateId: id, actor: email, action: "view", at: ago(3700) } });
    await get(app, api(id), auth);
    await post(app, api(id, "/send"), undefined, auth);
    expect(outbox.at(-1)?.text).toContain("Durata massima: 50 minuti");
    await post(app, api(id, "/renew"), undefined, auth);
    expect(await actions(id)).toEqual(["renew", "send", "view", "view"]);
  });

  it("al massimo 200 righe, dalla più recente", async () => {
    const { id } = await createCandidate(app, auth);
    await prisma.accessLog.createMany({ data: Array.from({ length: 205 }, (_, i) => ({ candidateId: id, actor: email, action: "send", at: ago(i) })) });
    const all = await entries(id);
    expect(all).toHaveLength(200);
    expect(all.map((e) => e.at)).toEqual(all.map((e) => e.at).sort().reverse());
  });

  it("un errore del registro non blocca la richiesta", async () => {
    const { id } = await finished();
    const create = vi.spyOn(prisma.accessLog, "create").mockRejectedValue(new Error("registro rotto"));
    const find = vi.spyOn(prisma.accessLog, "findFirst").mockRejectedValue(new Error("registro rotto"));
    expect((await get(app, api(id), auth)).statusCode).toBe(200);
    expect((await call("PUT", api(id, "/decision"), { outcome: "hold", reason: "Da rivedere" })).statusCode).toBe(200);
    expect(create).toHaveBeenCalled();
    expect(find).toHaveBeenCalled();
    create.mockRestore();
    find.mockRestore();
    expect(await actions(id)).toEqual([]);
  });
});

describe("cancellazione e conservazione", () => {
  it("cancellare il candidato toglie decisione, richieste e registro", async () => {
    const { id, play } = await finished();
    await post(app, `${play}/requests`, { kind: "deletion" });
    await call("PUT", api(id, "/decision"), { outcome: "stop", reason: "Non prosegue" });
    const where = { candidateId: id };
    const left = () => Promise.all([prisma.decision.count({ where }), prisma.candidateRequest.count({ where }), prisma.accessLog.count({ where })]);
    expect(await left()).toEqual([1, 1, 1]);
    expect((await call("DELETE", api(id))).statusCode).toBe(204);
    expect(await left()).toEqual([0, 0, 0]);
    expect((await post(app, `${play}/requests`, { kind: "review" })).statusCode).toBe(410);
  });

  it("il registro dura 180 giorni", async () => {
    const { id } = await createCandidate(app, auth);
    await prisma.accessLog.createMany({ data: [181, 179].map((d) => ({ candidateId: id, actor: email, action: "send", at: new Date(Date.now() - d * DAY) })) });
    await purgeExpired(prisma);
    expect(await actions(id)).toEqual(["send"]);
  });

  it("partite mai chiuse: il limite comprende il tempo in più", async () => {
    const maxNormal = roleMaxSec("sviluppatore", 0);
    const startedAt = new Date(Date.now() - 180 * DAY - (maxNormal + 60) * 1000);
    const ids = await Promise.all([0, 50].map(async (extraTimePct) => {
      const c = await createCandidate(app, auth);
      const sessionId = await consentAndStart(app, c.play);
      await prisma.session.update({ where: { id: sessionId }, data: { startedAt, extraTimePct } });
      return c.id;
    }));
    await purgeExpired(prisma);
    const left = await prisma.candidate.findMany({ where: { id: { in: ids } }, select: { id: true } });
    expect(left).toEqual([{ id: ids[1] }]);
  });
});

describe("tempo in più", () => {
  const extra = (id: string, extraTimePct: unknown) => call("PATCH", api(id), { extraTimePct });
  const create = (extraTimePct: unknown) => post(app, "/api/candidates", { name: "Giulia Rossi", email: "giulia@example.com", extraTimePct }, auth);

  it("si arrotonda solo sulla stanza e la partita è la somma", () => {
    expect([0, 25, 50].map((p) => roomTimeSec("stagista", p))).toEqual([360, 450, 540]);
    for (const pct of [0, 25, 50]) {
      const sum = ROLE_ROOM_IDS.reduce((n, id) => n + roomTimeSec(id, pct), 0);
      expect(roleTimeSec("sviluppatore", pct)).toBe(sum);
      expect(sessionMaxSec({ roomId: "sviluppatore", extraTimePct: pct })).toBe(sum + PAUSE_BUDGET_SEC);
    }
    expect(sessionMaxSec({ roomId: "dev-1", extraTimePct: 50 })).toBe(getRoom("dev-1")!.timeLimitSec * 1.5);
    expect(sessionMaxSec({ roomId: "sparita", extraTimePct: 50 })).toBeUndefined();
  });

  it("alla creazione e con PATCH, solo 0, 25 o 50 e solo prima dell'avvio", async () => {
    for (const bad of [10, -25, "25", null, 100]) expect((await create(bad)).statusCode).toBe(400);
    const made = (await create(50)).json();
    expect(made).toMatchObject({ extraTimePct: 50, timeSec: 4500 });
    expect(await actions(made.id)).toEqual(["extra_time"]);
    const { id, play } = await consented();
    for (const bad of [{ extraTimePct: 30 }, {}, { extraTimePct: 25, motivo: "x" }]) expect((await call("PATCH", api(id), bad)).statusCode).toBe(400);
    const res = await extra(id, 25);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id, extraTimePct: 25, timeSec: 3750, status: "consented" });
    expect("/api/play/" + res.json().inviteUrl.split("/play/")[1]).toBe(play);
    await extra(id, 25);
    expect(await actions(id)).toEqual(["extra_time"]);
    expect((await listed(id)).extraTimePct).toBe(25);
    expect((await detail(id)).candidate.extraTimePct).toBe(25);
    await post(app, api(id, "/send"), undefined, auth);
    expect(outbox.at(-1)?.text).toContain("Durata massima: 63 minuti");
    // Il rinnovo non lo toglie
    const renewed = (await post(app, api(id, "/renew"), undefined, auth)).json();
    expect(renewed).toMatchObject({ extraTimePct: 25, timeSec: 3750 });
    const newPlay = "/api/play/" + renewed.inviteUrl.split("/play/")[1];
    expect((await get(app, newPlay)).json().rooms.map((r: any) => r.timeLimitSec)).toEqual([450, 600, 750, 900, 1050]);
    await consentAndStart(app, newPlay);
    expect((await extra(id, 50)).statusCode).toBe(409);
    await post(app, `${newPlay}/finish`);
    expect((await extra(id, 0)).statusCode).toBe(409);
    expect((await listed(id)).extraTimePct).toBe(25);
  });

  it("modifica e avvio insieme: la partita usa sempre il tempo che l'azienda vede", async () => {
    for (let i = 0; i < 6; i++) {
      const { id, play } = await consented();
      const [start, patch] = await Promise.all([post(app, `${play}/start`, { language: "python" }), extra(id, 50)]);
      expect(start.statusCode).toBe(200);
      const c = await prisma.candidate.findUniqueOrThrow({ where: { id }, include: { session: true } });
      expect(c.extraTimePct).toBe(patch.statusCode === 200 ? 50 : 0);
      expect(c.session!.extraTimePct).toBe(c.extraTimePct);
    }
  });

  /** Partita avviata con il 50% in più; `passed` sposta indietro l'apertura della stanza. */
  async function started() {
    const c = await consented();
    await extra(c.id, 50);
    const sessionId = await consentAndStart(app, c.play);
    const passed = async (roomId: string, sec: number) => {
      const r = await prisma.roomState.findFirstOrThrow({ where: { sessionId, roomId } });
      await prisma.roomState.update({ where: { id: r.id }, data: { startedAt: ago(sec) } });
    };
    return { ...c, sessionId, passed };
  }
  const room = (play: string, id: string) => get(app, `${play}/rooms/${id}`);

  it("la stanza resta aperta oltre il tempo normale e si chiude alla fine di quello in più", async () => {
    const { play, passed, sessionId } = await started();
    expect((await room(play, "stagista")).json()).toMatchObject({ timeLimitSec: 540, remainingSec: 540 });
    await passed("stagista", 530);
    const open = (await room(play, "stagista")).json();
    expect(open.remainingSec).toBeGreaterThanOrEqual(8);
    expect(open.remainingSec).toBeLessThanOrEqual(10);
    // In pausa e alla ripresa il conto è lo stesso
    for (const step of ["pause", "resume"]) {
      const res = (await post(app, `${play}/rooms/stagista/${step}`)).json();
      expect(res.remainingSec).toBeGreaterThanOrEqual(6);
      expect(res.remainingSec).toBeLessThanOrEqual(10);
      expect(res.pauseLeftSec).toBeGreaterThanOrEqual(298);
    }
    await prisma.session.update({ where: { id: sessionId }, data: { pauseUsedSec: 0 } });
    await passed("stagista", 541);
    expect((await room(play, "stagista")).json().error).toBe("room_closed");
    const rs = await prisma.roomState.findFirstOrThrow({ where: { sessionId, roomId: "stagista" } });
    expect(rs.status).toBe("timeout");
    expect(rs.finishedAt!.getTime() - rs.startedAt!.getTime()).toBe(540_000);
    expect((await get(app, play)).json().rooms[1]).toMatchObject({ status: "available", timeLimitSec: 720 });
  });

  it("la partita resta aperta oltre la durata normale e si chiude alla fine di quella allungata", async () => {
    const { id, play, sessionId } = await started();
    const start = (sec: number) => prisma.session.update({ where: { id: sessionId }, data: { startedAt: ago(sec) } });
    await start(roleMaxSec("sviluppatore", 50) - 60);
    expect((await listed(id)).status).toBe("playing");
    // L'ultima parte della partita: il tempo mostrato è quello che resta in tutto
    expect((await room(play, "stagista")).json().remainingSec).toBeLessThanOrEqual(60);
    expect((await room(play, "stagista")).json().remainingSec).toBeGreaterThan(50);
    await start(roleMaxSec("sviluppatore", 50) + 5);
    expect((await listed(id)).status).toBe("expired");
    const s = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(s.finishedAt!.getTime() - s.startedAt!.getTime()).toBe((4500 + PAUSE_BUDGET_SEC) * 1000);
    expect((await detail(id)).session.timeLimitSec).toBe(4500);
  });

  it("partita vecchia a stanza unica: vale il tempo della sessione", async () => {
    const c = await createCandidate(app, auth);
    const s = await prisma.session.create({
      data: { candidateId: c.id, roomId: "dev-1", consentVersion: "v", consentedAt: ago(1700), startedAt: ago(1700), extraTimePct: 50 },
    });
    expect((await closeIfTimedOut(prisma, s)).finishedAt).toBeNull();
    expect((await closeIfTimedOut(prisma, s, new Date(s.startedAt!.getTime() + 1_801_000))).finishedAt!.getTime()).toBe(s.startedAt!.getTime() + 1_800_000);
  });

  it("stessi punti con e senza; il confronto con il tempo previsto non si calcola", async () => {
    const results = [];
    for (const pct of [0, 50]) {
      const c = await consented();
      await extra(c.id, pct);
      await consentAndStart(app, c.play);
      const { room: first } = await solveRoom(app, c.play, "stagista");
      const sessionId = (await get(app, c.play)).json().session.sessionId;
      await post(app, `${c.play}/events`, { sessionId, events: first.puzzles.map((p: any, i: number) => ({ id: crypto.randomUUID(), t: i * 1000, type: "puzzle_open", roomId: "stagista", puzzleId: p.id })) });
      await post(app, `${c.play}/finish`);
      results.push(await detail(c.id));
    }
    const [normal, longer] = results;
    expect(longer.score.total).toBe(normal.score.total);
    expect(longer.score.max).toBe(normal.score.max);
    expect(normal.metrics.speedVsExpected).not.toBeNull();
    expect(longer.metrics.speedVsExpected).toBeNull();
  });
});

describe("i dati si possono cancellare sempre", () => {
  const consented = async (headers: Parameters<typeof createCandidate>[1] = auth) => {
    const c = await createCandidate(app, headers);
    await post(app, `${c.play}/consent`, { accepted: true, version: (await get(app, c.play)).json().consent.version });
    return c;
  };

  it("invito scaduto: senza consenso no, con il consenso la richiesta passa", async () => {
    const none = await createCandidate(app, auth);
    const { id, play } = await consented();
    await prisma.candidate.updateMany({ where: { id: { in: [id, none.id] } }, data: { inviteExpiresAt: ago(60) } });
    expect((await get(app, play)).statusCode).toBe(410);
    expect((await get(app, `${none.play}/requests`)).json().error).toBe("consent_required");
    expect((await post(app, `${play}/requests`, { kind: "deletion" })).statusCode).toBe(201);
    expect((await get(app, `${play}/requests`)).json()).toMatchObject({ requests: [{ kind: "deletion", status: "open" }] });
  });

  it("azienda chiusa: la richiesta arriva all'amministratore, che cancella; ad azienda attiva no", async () => {
    const other = await registerCompany(app, `v4-chiusa-${suffix}@example.com`);
    const { id, play } = await consented(other);
    const admin = await prisma.admin.create({ data: { email: `v4-admin-${suffix}@example.com`, passwordHash: await hashPassword("Password-prova-1") } });
    const headers = { authorization: `Bearer ${signToken(app, admin.id, "admin", admin.passwordHash)}` };
    const list = async () => (await get(app, "/api/admin/candidates?deletion=1", headers)).json().candidates.find((c: any) => c.id === id);
    const remove = (h: Record<string, string> = headers) => call("DELETE", `/api/admin/candidates/${id}`, undefined, h);
    expect(await list()).toBeUndefined();
    await post(app, `${play}/requests`, { kind: "deletion" });
    expect(await list()).toMatchObject({ companyClosed: false, deletionRequested: true });
    expect((await remove()).statusCode).toBe(409);

    const { companyId } = await prisma.candidate.findUniqueOrThrow({ where: { id } });
    const company = await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    await prisma.company.update({ where: { id: companyId }, data: { passwordHash: closedHash(company.passwordHash) } });
    expect((await get(app, `${play}/requests`)).json().companyName).toBe("SkillEscape");
    expect(await list()).toMatchObject({ companyClosed: true });
    expect((await remove(auth)).statusCode).not.toBe(204);
    expect((await remove()).statusCode).toBe(204);
    expect((await get(app, play)).statusCode).toBe(410);
    expect(await prisma.candidateRequest.count({ where: { candidateId: id } })).toBe(0);
    expect((await remove()).statusCode).toBe(404);
  });

  it("cancellato mentre arrivano altre richieste: mai 500", async () => {
    for (let i = 0; i < 5; i++) {
      const { id, play } = await finished();
      const all = await Promise.all([
        call("DELETE", api(id)), call("PUT", api(id, "/decision"), { outcome: "hold", reason: "Da rivedere" }), post(app, `${play}/requests`, { kind: "review" }),
      ]);
      expect(all.map((r) => r.statusCode).filter((c) => c >= 500)).toEqual([]);
    }
  });

  it("tempo in più nel dettaglio già prima dell'avvio; niente caratteri nulli; altra azienda 404", async () => {
    const { id } = await consented();
    const before = (await detail(id)).session.timeLimitSec;
    await call("PATCH", api(id), { extraTimePct: 50 });
    expect((await detail(id)).session.timeLimitSec).toBe(before * 1.5);
    const done = await finished();
    expect((await call("PUT", api(done.id, "/decision"), { outcome: "hold", reason: "abc\u0000def" })).statusCode).toBe(400);
    expect((await get(app, "/api/play/%00/report")).statusCode).toBe(404);
    const other = await registerCompany(app, `v4-altra-${suffix}@example.com`);
    expect((await get(app, api(id), other)).statusCode).toBe(404);
    expect((await call("DELETE", api(id), undefined, other)).statusCode).toBe(404);
  });
});
