import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";

const suffix = `${Date.now()}d`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};
let candidateId = "";
let play = "";
let sessionId = "";

const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function register(name: string) {
  const res = await post("/api/auth/register", {
    company: `Test ${name} Srl`,
    email: `test-detail-${suffix}-${name}@example.com`,
    password: "una-password-lunga",
  });
  expect(res.statusCode).toBe(201);
  return { authorization: `Bearer ${res.json().token}` };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await register("alfa");
  otherAuth = await register("beta");
  const res = await post("/api/candidates", { name: "Luca Verdi", email: "luca@example.com" }, auth);
  candidateId = res.json().id;
  play = "/api/play/" + res.json().inviteUrl.split("/play/")[1];
  const info = await app.inject({ method: "GET", url: play });
  await post(`${play}/consent`, { accepted: true, version: info.json().consent.version });
  sessionId = (await post(`${play}/start`)).json().sessionId;
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-detail-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

const ev = (type: string, t: number, extra: Record<string, unknown> = {}) => ({ id: randomUUID(), t, type, ...extra });

describe("eventi e dettaglio candidato", () => {
  it("eventi: accettati, doppio, sconosciuto", async () => {
    const dup = ev("room_enter", 0);
    const events = [
      dup,
      dup,
      ev("puzzle_open", 5000, { puzzleId: "p1" }),
      ev("position_sample", 6000, { data: { x: 1.5, z: 2 } }),
      ev("session_meta", 100, { data: { device: "desktop", screenBand: "1280-1919", avgFps: 58 } }),
      ev("boh", 10),
    ];
    const res = await post(`${play}/events`, { sessionId, events });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ accepted: 4, duplicates: 1, discarded: 1 });
  });

  it("101 eventi 413, sessionId sbagliato 400, vuoto 400", async () => {
    await wait(1100);
    const many = Array.from({ length: 101 }, (_, i) => ev("room_enter", i));
    const r1 = await post(`${play}/events`, { sessionId, events: many });
    expect(r1.statusCode).toBe(413);
    expect(r1.json().error).toBe("too_many_events");
    await wait(1100);
    const r2 = await post(`${play}/events`, { sessionId: "altra", events: [ev("room_enter", 1)] });
    expect(r2.statusCode).toBe(400);
    expect(r2.json().error).toBe("validation_error");
    await wait(1100);
    expect((await post(`${play}/events`, { sessionId, events: [] })).statusCode).toBe(400);
  });

  it("dettaglio dopo finish", async () => {
    await post(`${play}/finish`);
    const res = await app.inject({ method: "GET", url: `/api/candidates/${candidateId}`, headers: auth });
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.candidate.status).toBe("finished");
    expect(b.session.device).toEqual({ class: "desktop", screenBand: "1280-1919", avgFps: 58 });
    expect(b.score.max).toBe(500);
    expect(b.score).not.toHaveProperty("byPuzzle");
    expect(b.puzzles).toHaveLength(5);
    expect(b.puzzles[0]).toHaveProperty("maxPoints");
    expect(b.metrics.puzzleOrder).toEqual(["p1"]);
    expect(b.timeline.map((x: any) => x.type)).toEqual(["room_enter", "puzzle_open"]);
    const json = JSON.stringify(b);
    expect(json).not.toContain("position_sample");
    expect(json).not.toContain("solution");
  });

  it("timeline con risposte e aiuti registrati dal server, senza eventi", async () => {
    const res0 = await post("/api/candidates", { name: "Anna Neri", email: "anna@example.com" }, auth);
    const id = res0.json().id;
    const p = "/api/play/" + res0.json().inviteUrl.split("/play/")[1];
    const info = await app.inject({ method: "GET", url: p });
    await post(`${p}/consent`, { accepted: true, version: info.json().consent.version });
    await post(`${p}/start`);
    expect((await post(`${p}/rooms/dev-1/hint`, { puzzleId: "p1" })).statusCode).toBe(200);
    expect((await post(`${p}/rooms/dev-1/answers`, { puzzleId: "p1", answer: { optionId: "a" } })).statusCode).toBe(200);
    const res = await app.inject({ method: "GET", url: `/api/candidates/${id}`, headers: auth });
    expect(res.statusCode).toBe(200);
    const types = res.json().timeline.map((x: any) => x.type);
    expect(types).toContain("answer_submit");
    expect(types).toContain("hint_request");
  });

  it("azienda diversa 403, inesistente 404", async () => {
    const res = await app.inject({ method: "GET", url: `/api/candidates/${candidateId}`, headers: otherAuth });
    expect(res.statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/candidates/nope", headers: auth })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/candidates/${candidateId}` })).statusCode).toBe(401);
  });
});
