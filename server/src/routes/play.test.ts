import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { getRoom } from "../rooms/catalog.js";

const suffix = `${Date.now()}`;
const email = `test-play-${suffix}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let candidateId = "";
let play = "";
let version = "";

const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-play-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("flusso candidato", () => {
  it("register e creazione candidato", async () => {
    const reg = await post("/api/auth/register", { company: "Test Play Srl", email, password: "una-password-lunga" });
    expect(reg.statusCode).toBe(201);
    auth = { authorization: `Bearer ${reg.json().token}` };
    const res = await post("/api/candidates", { name: "Giulia Rossi", email: "giulia@example.com" }, auth);
    expect(res.statusCode).toBe(201);
    const body = res.json();
    candidateId = body.id;
    expect(body.status).toBe("invited");
    play = "/api/play/" + body.inviteUrl.split("/play/")[1];
  });

  it("GET play", async () => {
    const res = await app.inject({ method: "GET", url: play });
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.status).toBe("invited");
    expect(b.candidateName).toBe("Giulia Rossi");
    expect(b.room.puzzleCount).toBe(5);
    version = b.consent.version;
  });

  it("start senza consenso 403", async () => {
    const res = await post(`${play}/start`);
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe("consent_required");
  });

  it("consenso: validazione e ripetizione", async () => {
    expect((await post(`${play}/consent`, { accepted: false, version })).statusCode).toBe(400);
    expect((await post(`${play}/consent`, { accepted: true, version: "x" })).statusCode).toBe(400);
    expect((await post(`${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
    expect((await post(`${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
  });

  it("start e ripresa", async () => {
    const res = await post(`${play}/start`);
    expect(res.statusCode).toBe(200);
    const again = await post(`${play}/start`);
    expect(again.json().sessionId).toBe(res.json().sessionId);
    expect(again.json().startedAt).toBe(res.json().startedAt);
    expect((await post(`${play}/consent`, { accepted: true, version })).statusCode).toBe(409);
  });

  it("GET room senza soluzioni né aiuti", async () => {
    const res = await app.inject({ method: "GET", url: `${play}/rooms/dev-1` });
    expect(res.statusCode).toBe(200);
    const json = JSON.stringify(res.json());
    expect(json).not.toContain("solution");
    for (const p of getRoom("dev-1")!.puzzles) for (const h of p.hints) expect(json).not.toContain(h);
    expect((await app.inject({ method: "GET", url: `${play}/rooms/altra` })).statusCode).toBe(404);
  });

  it("risposte su p2", async () => {
    const url = `${play}/rooms/dev-1/answers`;
    const bad = await post(url, { puzzleId: "p2", answer: { line: 3, text: "i--" } });
    expect(bad.statusCode).toBe(200);
    expect(bad.json()).toMatchObject({ correct: false, attempts: 1, puzzleSolved: false, solvedCount: 0, totalPuzzles: 5 });
    expect((await post(url, { puzzleId: "p2", answer: { line: 4, text: "i++" } })).statusCode).toBe(429);
    expect((await post(url, { puzzleId: "p2", answer: { foo: 1 } })).statusCode).toBe(400);
    await new Promise((r) => setTimeout(r, 1100));
    const ok = await post(url, { puzzleId: "p2", answer: { line: 4, text: "i++" } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ correct: true, attempts: 2, puzzleSolved: true, solvedCount: 1, roomSolved: false });
    expect((await post(url, { puzzleId: "p2", answer: { line: 4, text: "i++" } })).statusCode).toBe(409);
  });

  it("hint su p1", async () => {
    const res = await post(`${play}/rooms/dev-1/hint`, { puzzleId: "p1" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ hint: getRoom("dev-1")!.puzzles[0]!.hints[0], hintNumber: 1, hintsLeft: 1 });
  });

  it("finish senza punteggio", async () => {
    const res = await post(`${play}/finish`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ solvedCount: 1, totalPuzzles: 5 });
    expect(JSON.stringify(res.json())).not.toContain("score");
    expect(res.json().message).toContain("Giulia");
    expect((await post(`${play}/finish`)).statusCode).toBe(200);
  });

  it("answers dopo finish 410", async () => {
    const res = await post(`${play}/rooms/dev-1/answers`, { puzzleId: "p1", answer: { optionId: "a" } });
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("session_closed");
  });

  it("lista candidati con score", async () => {
    const res = await app.inject({ method: "GET", url: "/api/candidates", headers: auth });
    expect(res.statusCode).toBe(200);
    const c = res.json().candidates.find((x: any) => x.id === candidateId);
    expect(c.status).toBe("finished");
    expect(c.solvedCount).toBe(1);
    expect(c.score.max).toBe(500);
    expect(c.score.total).toBeGreaterThan(0);
  });

  it("delete e link non più valido", async () => {
    const res = await app.inject({ method: "DELETE", url: `/api/candidates/${candidateId}`, headers: auth });
    expect(res.statusCode).toBe(204);
    expect((await app.inject({ method: "DELETE", url: `/api/candidates/${candidateId}`, headers: auth })).statusCode).toBe(404);
    const gone = await app.inject({ method: "GET", url: play });
    expect(gone.statusCode).toBe(410);
    expect(gone.json().error).toBe("invite_expired");
    expect((await app.inject({ method: "GET", url: "/api/play/token-mai-esistito" })).statusCode).toBe(404);
  });
});
