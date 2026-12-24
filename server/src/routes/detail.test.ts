// Eventi del candidato e dettaglio per l'azienda (contratto v2, più le partite vecchie dev-1).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { getRoom } from "../rooms/catalog.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const suffix = `${Date.now()}d`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};
let candidateId = "";
let play = "";
let sessionId = "";
let firstIds: string[] = [];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ev = (type: string, t: number, extra: Record<string, unknown> = {}) => ({ id: randomUUID(), t, type, ...extra });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `test-detail-${suffix}-alfa@example.com`, "Test alfa Srl");
  otherAuth = await registerCompany(app, `test-detail-${suffix}-beta@example.com`, "Test beta Srl");
  ({ id: candidateId, play } = await createCandidate(app, auth, "Luca Verdi", "luca@example.com"));
  sessionId = await consentAndStart(app, play, "python");
  firstIds = (await get(app, `${play}/rooms/stagista`)).json().puzzles.map((p: any) => p.id);
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-detail-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("eventi e dettaglio candidato", () => {
  it("eventi: accettati, doppio, sconosciuto, stanza non della partita", async () => {
    const dup = ev("room_enter", 0, { roomId: "stagista" });
    const events = [
      dup,
      dup,
      ev("puzzle_open", 5000, { roomId: "stagista", puzzleId: firstIds[0] }),
      ev("position_sample", 6000, { roomId: "stagista", data: { x: 1.5, z: 0.5 } }),
      ev("object_interact", 6500, { roomId: "stagista", data: { objectId: "banco", durationMs: 900 } }),
      ev("session_meta", 100, { data: { device: "desktop", screenBand: "1280-1919", avgFps: 58 } }),
      ev("boh", 10),
      ev("room_enter", 20, { roomId: "dev-1" }),
      ev("room_enter", 30, { roomId: "altra" }),
    ];
    const res = await post(app, `${play}/events`, { sessionId, events });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ accepted: 5, duplicates: 1, discarded: 3 });
  });

  it("101 eventi 413, sessionId sbagliato 400, vuoto 400", async () => {
    await wait(1100);
    const many = Array.from({ length: 101 }, (_, i) => ev("room_enter", i));
    const r1 = await post(app, `${play}/events`, { sessionId, events: many });
    expect(r1.statusCode).toBe(413);
    expect(r1.json().error).toBe("too_many_events");
    await wait(1100);
    const r2 = await post(app, `${play}/events`, { sessionId: "altra", events: [ev("room_enter", 1)] });
    expect(r2.statusCode).toBe(400);
    expect(r2.json().error).toBe("validation_error");
    await wait(1100);
    expect((await post(app, `${play}/events`, { sessionId, events: [] })).statusCode).toBe(400);
  });

  it("dettaglio a partita in corso: stanze, nessun punteggio totale", async () => {
    const res = await get(app, `/api/candidates/${candidateId}`, auth);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.candidate.status).toBe("playing");
    expect(b.score).toBeNull();
    expect(b.language).toBe("python");
    expect(b.rooms.map((r: any) => r.status)).toEqual(["playing", "locked", "locked", "locked", "locked"]);
    expect(b.puzzles.map((p: any) => p.puzzleId)).toEqual(firstIds);
  });

  it("dettaglio dopo finish: stanze, pause, punteggi sugli enigmi estratti", async () => {
    expect((await post(app, `${play}/rooms/stagista/hint`, { puzzleId: firstIds[0] })).statusCode).toBe(200);
    await solveRoom(app, play, "stagista");
    const second = (await get(app, `${play}/rooms/junior-dev`)).json().puzzles.map((p: any) => p.id);
    expect((await post(app, `${play}/rooms/junior-dev/pause`)).statusCode).toBe(200);
    expect((await post(app, `${play}/rooms/junior-dev/resume`)).statusCode).toBe(200);
    expect((await post(app, `${play}/finish`)).statusCode).toBe(200);

    const res = await get(app, `/api/candidates/${candidateId}`, auth);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.candidate.status).toBe("finished");
    expect(b.candidate.inviteExpiresAt).toEqual(expect.any(String));
    expect(b.inviteExpiresAt).toBe(b.candidate.inviteExpiresAt);
    expect(b.session.device).toEqual({ class: "desktop", screenBand: "1280-1919", avgFps: 58 });
    expect(b.session.endReason).toBe("finished");
    expect(b.session.timeLimitSec).toBe(3000);
    expect(b.session.closedOutside).toBe(false);
    await prisma.event.create({ data: { eventId: randomUUID(), sessionId, t: 9_000_000, type: "fullscreen_exit", data: "{}" } });
    expect((await get(app, `/api/candidates/${candidateId}`, auth)).json().session.closedOutside).toBe(true);
    expect(b.language).toBe("python");
    expect(b.pauses.count).toBe(1);
    expect(b.pauses.totalSec).toBeGreaterThanOrEqual(0);
    expect(b.levelReached).toBe(1);

    expect(b.rooms).toHaveLength(5);
    expect(b.rooms[0]).toMatchObject({ id: "stagista", level: 1, title: "Stagista", status: "solved", solvedCount: 3, totalPuzzles: 3, maxScore: 300 });
    expect(b.rooms[0].score).toBeGreaterThan(0);
    expect(b.rooms[0].score).toBeLessThan(300); // un aiuto usato
    expect(b.rooms[1]).toMatchObject({ id: "junior-dev", status: "playing", solvedCount: 0, score: 0, maxScore: 300 });
    expect(b.rooms[2]).toMatchObject({ id: "mid-dev", status: "locked", startedAt: null, score: 0, maxScore: 0 });

    // Il massimo è di tutta la partita, le competenze solo degli enigmi visti
    expect(b.score.max).toBe(1800);
    expect(b.score.total).toBe(b.rooms[0].score);
    expect(b.score.bySkill.reduce((s: number, k: any) => s + k.max, 0)).toBe(600);
    expect(b.score.bySkill.reduce((s: number, k: any) => s + k.score, 0)).toBe(b.score.total);
    expect(b.score).not.toHaveProperty("byPuzzle");

    expect(b.puzzles).toHaveLength(6);
    expect(b.puzzles.map((p: any) => p.puzzleId)).toEqual([...firstIds, ...second]);
    expect(b.puzzles.slice(0, 3).every((p: any) => p.roomId === "stagista" && p.solved && p.maxPoints === 100)).toBe(true);
    expect(b.puzzles.slice(3).every((p: any) => p.roomId === "junior-dev" && !p.solved && p.points === 0)).toBe(true);
    expect(b.metrics.puzzleOrder).toEqual([firstIds[0]]);
    expect(b.metrics.hintsUsed).toBe(1);
    expect(b.metrics.hintsAvailable).toBe(12);
    expect(b.metrics.exploration.objectsInteracted).toBe(1);
    expect(b.metrics.exploration.objectsTotal).toBe(getRoom("stagista")!.scene.props.length + getRoom("junior-dev")!.scene.props.length);
    expect(b.timeline[0]).toEqual({ t: 0, type: "room_enter", roomId: "stagista" });
    expect(b.timeline.map((x: any) => x.type)).toContain("answer_submit");
    const json = JSON.stringify(b);
    expect(json).not.toContain("position_sample");
    expect(json).not.toContain("solution");
  });

  it("timeline con risposte e aiuti registrati dal server, senza eventi", async () => {
    const c = await createCandidate(app, auth, "Anna Neri", "anna@example.com");
    await consentAndStart(app, c.play, "java");
    const ids = (await get(app, `${c.play}/rooms/stagista`)).json().puzzles.map((p: any) => p.id);
    expect((await post(app, `${c.play}/rooms/stagista/hint`, { puzzleId: ids[0] })).statusCode).toBe(200);
    expect((await post(app, `${c.play}/rooms/stagista/answers`, { puzzleId: ids[0], answer: { optionId: "zz" } })).statusCode).toBeLessThan(500);
    const res = await get(app, `/api/candidates/${c.id}`, auth);
    expect(res.statusCode).toBe(200);
    expect(res.json().language).toBe("java");
    const types = res.json().timeline.map((x: any) => x.type);
    expect(types).toContain("hint_request");
  });

  it("partita vecchia dev-1: stanza singola nel dettaglio e nell'elenco", async () => {
    const c = await createCandidate(app, auth, "Vecchia Partita", "old@example.com");
    const startedAt = new Date(Date.now() - 900_000);
    const s = await prisma.session.create({
      data: {
        candidateId: c.id, roomId: "dev-1", consentVersion: "v", consentedAt: startedAt, startedAt,
        finishedAt: new Date(startedAt.getTime() + 600_000), endReason: "finished",
        puzzles: { create: ["p1", "p2", "p3", "p4", "p5"].map((puzzleId, i) => ({ puzzleId, attempts: 1, solvedAt: i < 2 ? new Date() : null })) },
      },
    });
    const res = await get(app, `/api/candidates/${c.id}`, auth);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.session.timeLimitSec).toBe(getRoom("dev-1")!.timeLimitSec);
    expect(b.score).toMatchObject({ total: 200, max: 500 });
    expect(b.rooms).toEqual([expect.objectContaining({ id: "dev-1", level: 1, solvedCount: 2, totalPuzzles: 5, score: 200, maxScore: 500 })]);
    expect(b.puzzles).toHaveLength(5);
    expect(b.puzzles[0].roomId).toBe("dev-1");
    expect(b.language).toBeNull();
    expect(b.pauses).toEqual({ count: 0, totalSec: 0 });
    const list = (await get(app, "/api/candidates", auth)).json().candidates.find((x: any) => x.id === c.id);
    expect(list).toMatchObject({ status: "finished", solvedCount: 2, totalPuzzles: 5, score: { total: 200, max: 500 }, levelReached: 0, roomsSolved: 0, roomsTotal: 1, endedEarly: true });
    void s;
  });

  it("azienda diversa 403, inesistente 404, senza token 401", async () => {
    const res = await get(app, `/api/candidates/${candidateId}`, otherAuth);
    expect(res.statusCode).toBe(403);
    expect((await get(app, "/api/candidates/nope", auth)).statusCode).toBe(404);
    expect((await get(app, `/api/candidates/${candidateId}`)).statusCode).toBe(401);
  });
});
