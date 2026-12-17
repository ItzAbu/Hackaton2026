import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";

const suffix = `${Date.now()}`;
const email = `test-timeout-${suffix}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let candidateId = "";
let play = "";
let sessionId = "";

const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload: payload as any, headers });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-timeout-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("tempo scaduto", () => {
  it("preparazione: start e startedAt portato a 21 minuti fa", async () => {
    const reg = await post("/api/auth/register", { company: "Test Timeout Srl", email, password: "una-password-lunga" });
    expect(reg.statusCode).toBe(201);
    auth = { authorization: `Bearer ${reg.json().token}` };
    const res = await post("/api/candidates", { name: "Sara Verdi", email: "sara@example.com" }, auth);
    expect(res.statusCode).toBe(201);
    candidateId = res.json().id;
    play = "/api/play/" + res.json().inviteUrl.split("/play/")[1];
    const info = await app.inject({ method: "GET", url: play });
    expect((await post(`${play}/consent`, { accepted: true, version: info.json().consent.version })).statusCode).toBe(204);
    const start = await post(`${play}/start`);
    expect(start.statusCode).toBe(200);
    sessionId = start.json().sessionId;
    // 21 minuti e qualche secondo, così la chiusura è oltre i 60 secondi anche con test lenti
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: new Date(Date.now() - 21 * 60_000 - 5_000) } });
  });

  it("GET room: 410 session_closed", async () => {
    const res = await app.inject({ method: "GET", url: `${play}/rooms/dev-1` });
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("session_closed");
  });

  it("lista candidati: status expired", async () => {
    const res = await app.inject({ method: "GET", url: "/api/candidates", headers: auth });
    expect(res.statusCode).toBe(200);
    const c = res.json().candidates.find((x: any) => x.id === candidateId);
    expect(c.status).toBe("expired");
  });

  it("POST events: 410 session_closed", async () => {
    const res = await post(`${play}/events`, { sessionId, events: [{ id: "e1", t: 1, type: "room_enter" }] });
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("session_closed");
  });

  it("POST finish: 200 con riepilogo senza punteggio", async () => {
    const res = await post(`${play}/finish`);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b).toMatchObject({ solvedCount: 0, totalPuzzles: 5 });
    expect(typeof b.message).toBe("string");
    expect(JSON.stringify(b)).not.toContain("score");
  });
});
