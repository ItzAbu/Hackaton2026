// Versione 3: modalità, metriche di processo e questionario, dal gioco alla vista dell'azienda.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const prefix = `test-v3-${Date.now()}`;
const votes = { clarity: 4, difficulty: 2, controls: 5 };
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
const ev = (type: string, t: number, data = {}, extra = {}) => ({ id: randomUUID(), t, type, data, ...extra });
const detail = async (id: string) => (await get(app, `/api/candidates/${id}`, auth)).json();
const listed = async (id: string) => (await get(app, "/api/candidates", auth)).json().candidates.find((c: any) => c.id === id);

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `${prefix}@example.com`);
});
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("versione 3", () => {
  it("eventi e questionario non cambiano il punteggio; il questionario non arriva all'azienda", async () => {
    const { id, play } = await createCandidate(app, auth);
    expect((await post(app, `${play}/feedback`, votes)).statusCode).toBe(403);
    expect(await listed(id)).toMatchObject({ mode: null });
    const sessionId = await consentAndStart(app, play);
    await solveRoom(app, play, "stagista");
    expect((await post(app, `${play}/feedback`, votes)).statusCode).toBe(409);
    expect((await post(app, `${play}/finish`)).statusCode).toBe(200);
    // partita più lunga, così le modalità hanno una durata
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: new Date(Date.now() - 600_000) } });

    const before = await detail(id);
    expect(before.session).toMatchObject({ mode: null, modesUsed: [] });
    expect(before.metrics.techIssues).toBeNull();
    expect(before.metrics.anomalies).toMatchObject({ fullscreenExitCount: null, fullscreenAwayMs: null });
    const puzzleId = before.puzzles[0].puzzleId;

    const sent = await post(app, `${play}/events`, {
      sessionId,
      events: [
        ev("mode_change", 0, { mode: "desktop" }),
        ev("mode_change", 60_000, { mode: "vr" }),
        ev("first_action", 70_000, { msSinceOpen: 4000 }, { roomId: "stagista", puzzleId }),
        ev("fullscreen_exit", 80_000),
        ev("fullscreen_enter", 82_000, { msAway: 2000 }),
        ev("tech_issue", 90_000, { kind: "xr_exit" }),
      ],
    });
    expect(sent.json()).toEqual({ accepted: 6, duplicates: 0, discarded: 0 });

    for (const bad of [{}, { ...votes, clarity: 0 }, { ...votes, controls: 6 }, { ...votes, difficulty: 2.5 }, { ...votes, note: "x" }]) {
      expect((await post(app, `${play}/feedback`, bad)).statusCode).toBe(400);
    }
    const both = await Promise.all([post(app, `${play}/feedback`, votes), post(app, `${play}/feedback`, votes)]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([204, 409]);
    expect(await prisma.feedback.findMany({ where: { sessionId } })).toEqual([{ sessionId, ...votes }]);

    const after = await detail(id);
    expect(after.score).toEqual(before.score);
    expect(after.puzzles.map((p: any) => p.points)).toEqual(before.puzzles.map((p: any) => p.points));
    expect(after.session).toMatchObject({ mode: "vr", modesUsed: ["desktop", "vr"] });
    expect(after.metrics.process.avgFirstActionMs).toBe(4000);
    expect(after.metrics.anomalies).toMatchObject({ fullscreenExitCount: 1, fullscreenAwayMs: 2000 });
    expect(after.metrics.techIssues).toEqual({ lowFps: 0, network: 0, xrExit: 1 });
    const row = await listed(id);
    expect(row.mode).toBe("vr");
    expect(JSON.stringify([after, row])).not.toMatch(/feedback|clarity|"difficulty"|"controls"/);

    // cancellazione su richiesta: il questionario sparisce con la sessione
    expect((await app.inject({ method: "DELETE", url: `/api/candidates/${id}`, headers: auth })).statusCode).toBe(204);
    expect(await prisma.feedback.count({ where: { sessionId } })).toBe(0);
    expect((await post(app, `${play}/feedback`, votes)).statusCode).toBe(410);
  });

  it("consenso precedente: la partita continua, eventi v3 scartati, questionario 403", async () => {
    const { id, play } = await createCandidate(app, auth);
    const sessionId = await consentAndStart(app, play);
    await prisma.session.update({ where: { id: sessionId }, data: { consentVersion: "2026-12-17-v2" } });
    await solveRoom(app, play, "stagista");
    const sent = await post(app, `${play}/events`, { sessionId, events: [ev("focus_lost", 1), ev("mode_change", 2, { mode: "vr" })] });
    expect(sent.statusCode).toBe(200);
    expect(sent.json()).toEqual({ accepted: 1, duplicates: 0, discarded: 1 });
    expect((await post(app, `${play}/finish`)).statusCode).toBe(200);
    const res = await post(app, `${play}/feedback`, votes);
    expect([res.statusCode, res.json().error]).toEqual([403, "consent_required"]);
    expect((await detail(id)).session.mode).toBeNull();
  });
});
