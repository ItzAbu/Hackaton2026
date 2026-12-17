import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";

const suffix = `${Date.now()}`;
const email = `test-edge-${suffix}@example.com`;
const email2 = `test-edge-${suffix}-b@example.com`;
const password = "una-password-lunga";
let app: Awaited<ReturnType<typeof buildApp>>;
let play = "";

const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-edge-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("casi limite", () => {
  it("preparazione: azienda, candidato, consenso", async () => {
    const reg = await post("/api/auth/register", { company: "Test Edge Srl", email, password });
    expect(reg.statusCode).toBe(201);
    const auth = { authorization: `Bearer ${reg.json().token}` };
    const res = await post("/api/candidates", { name: "Luca Bianchi", email: "luca@example.com" }, auth);
    expect(res.statusCode).toBe(201);
    play = "/api/play/" + res.json().inviteUrl.split("/play/")[1];
    const info = await app.inject({ method: "GET", url: play });
    const version = info.json().consent.version;
    expect((await post(`${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
  });

  it("events con consenso ma partita non avviata: 409", async () => {
    const res = await post(`${play}/events`, {
      sessionId: "qualsiasi",
      events: [{ id: "e1", t: 1, type: "room_enter" }],
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("GET room prima di start: 409", async () => {
    const res = await app.inject({ method: "GET", url: `${play}/rooms/dev-1` });
    expect(res.statusCode).toBe(409);
  });

  it("GET room di un'altra stanza dopo start: 404", async () => {
    expect((await post(`${play}/start`)).statusCode).toBe(200);
    const res = await app.inject({ method: "GET", url: `${play}/rooms/altra-stanza` });
    expect(res.statusCode).toBe(404);
  });

  it("hint su p1 tre volte: la terza 409", async () => {
    const url = `${play}/rooms/dev-1/hint`;
    expect((await post(url, { puzzleId: "p1" })).statusCode).toBe(200);
    expect((await post(url, { puzzleId: "p1" })).statusCode).toBe(200);
    const third = await post(url, { puzzleId: "p1" });
    expect(third.statusCode).toBe(409);
    expect(third.json().error).toBe("conflict");
  });

  it("risposta a enigma già risolto: 409", async () => {
    const url = `${play}/rooms/dev-1/answers`;
    const ok = await post(url, { puzzleId: "p2", answer: { line: 4, text: "i++" } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().puzzleSolved).toBe(true);
    const again = await post(url, { puzzleId: "p2", answer: { line: 4, text: "i++" } });
    expect(again.statusCode).toBe(409);
    expect(again.json().error).toBe("conflict");
  });

  it("due risposte in parallelo allo stesso enigma: ne conta una sola, l'altra 429", async () => {
    const url = `${play}/rooms/dev-1/answers`;
    const [r1, r2] = await Promise.all([
      post(url, { puzzleId: "p1", answer: { optionId: "zz-1" } }),
      post(url, { puzzleId: "p1", answer: { optionId: "zz-2" } }),
    ]);
    const codes = [r1.statusCode, r2.statusCode].sort();
    expect(codes).toEqual([200, 429]);
    const ok = r1.statusCode === 200 ? r1 : r2;
    expect(ok.json().attempts).toBe(1);
    const sessionRow = await prisma.session.findFirst({ where: { candidate: { inviteToken: play.split("/play/")[1] } } });
    const state = await prisma.puzzleState.findFirst({ where: { sessionId: sessionRow!.id, puzzleId: "p1" } });
    expect(state!.attempts).toBe(1);
    expect(await prisma.answer.count({ where: { sessionId: sessionRow!.id, puzzleId: "p1" } })).toBe(1);
  });

  it("token con formato non valido: 404", async () => {
    const res = await app.inject({ method: "GET", url: "/api/play/token$non-valido!" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe("not_found");
  });

  it("login errato 6 volte: 429 con retry-after, altra email ancora ok", async () => {
    const reg = await post("/api/auth/register", { company: "Test Edge Due", email: email2, password });
    expect(reg.statusCode).toBe(201);
    let last: Awaited<ReturnType<typeof post>> | undefined;
    for (let i = 0; i < 6; i++) {
      last = await post("/api/auth/login", { email, password: "password-sbagliata" });
      if (i < 5) expect(last.statusCode).toBe(401);
    }
    expect(last!.statusCode).toBe(429);
    expect(last!.headers["retry-after"]).toBeDefined();
    const other = await post("/api/auth/login", { email: email2, password });
    expect(other.statusCode).toBe(200);
  });
});
