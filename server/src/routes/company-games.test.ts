// Giochi e report per l'azienda: autenticazione, nessuna soluzione, validazione, isolamento tra aziende.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { composeGameId, roleRoomIds } from "../rooms/catalog.js";
import { gameResult } from "../services/results.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const suffix = `${Date.now()}g`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `test-games-${suffix}-alfa@example.com`, "Test alfa Srl");
  otherAuth = await registerCompany(app, `test-games-${suffix}-beta@example.com`, "Test beta Srl");
  const { play } = await createCandidate(app, auth, "Luca Verdi", "luca@example.com");
  await consentAndStart(app, play, "python");
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-games-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("giochi", () => {
  it("401 senza token", async () => {
    expect((await get(app, "/api/company/games")).statusCode).toBe(401);
    expect((await get(app, "/api/company/reports?role=sviluppatore")).statusCode).toBe(401);
  });

  it("elenco, dettaglio, 404 e nessuna soluzione", async () => {
    const res = await get(app, "/api/company/games", auth);
    expect(res.statusCode).toBe(200);
    const games = res.json().games;
    expect(games.map((g: any) => g.id)).toEqual(["sviluppatore", "elettricista"]);
    expect(games[0].rooms).toHaveLength(5);
    expect(games[0].playedCount).toBe(1);
    expect(games[1].playedCount).toBe(0);
    expect(games[1].rooms[0].kinds).toBeDefined();
    expect(res.body).not.toMatch(/"(solution|answer|accepted|hints|prompt)"/);
    const one = await get(app, "/api/company/games/elettricista", auth);
    expect(one.json().id).toBe("elettricista");
    expect((await get(app, "/api/company/games/boh", auth)).statusCode).toBe(404);
  });
});

describe("report", () => {
  it("400 senza ruolo o con filtri non validi", async () => {
    expect((await get(app, "/api/company/reports", auth)).statusCode).toBe(400);
    expect((await get(app, "/api/company/reports?role=boh", auth)).statusCode).toBe(400);
    expect((await get(app, "/api/company/reports?role=sviluppatore&status=x", auth)).statusCode).toBe(400);
    expect((await get(app, "/api/company/reports?role=sviluppatore&from=non-una-data", auth)).statusCode).toBe(400);
  });

  it("aggregati del proprio ruolo, filtro stato, isolamento", async () => {
    const res = await get(app, "/api/company/reports?role=sviluppatore", auth);
    expect(res.statusCode).toBe(200);
    const r = res.json();
    expect(r.role).toBe("sviluppatore");
    expect(r.candidates).toBe(1);
    expect(r.rows[0].name).toBe("Luca Verdi");
    expect(r.byRoom).toHaveLength(5);
    expect((await get(app, "/api/company/reports?role=elettricista", auth)).json().candidates).toBe(0);
    expect((await get(app, "/api/company/reports?role=sviluppatore&status=finished", auth)).json().candidates).toBe(0);
    expect((await get(app, "/api/company/reports?role=sviluppatore", otherAuth)).json().candidates).toBe(0);
    expect((await get(app, "/api/company/games", otherAuth)).json().games[0].playedCount).toBe(0);
  });

  it("uscire presto non conviene: massimo di tutte le stanze e partita interrotta", async () => {
    const early = await createCandidate(app, otherAuth, "Esce Presto", "presto@example.com");
    await consentAndStart(app, early.play);
    await solveRoom(app, early.play, "stagista");
    expect((await post(app, `${early.play}/finish`)).statusCode).toBe(200);

    const full = await createCandidate(app, otherAuth, "Finisce Tutto", "tutto@example.com");
    const sessionId = await consentAndStart(app, full.play);
    for (const id of roleRoomIds("sviluppatore")) await solveRoom(app, full.play, id);
    await prisma.puzzleState.updateMany({ where: { sessionId }, data: { hintsUsed: 1 } }); // un aiuto costa il 20% in ogni tipo di enigma

    const list = (await get(app, "/api/candidates", otherAuth)).json().candidates;
    expect(list.find((c: any) => c.id === early.id)).toMatchObject({
      status: "finished", score: { total: 300, max: 1800 }, roomsSolved: 1, roomsTotal: 5, endedEarly: true,
    });
    expect(list.find((c: any) => c.id === full.id)).toMatchObject({
      status: "finished", score: { total: 1440, max: 1800 }, roomsSolved: 5, roomsTotal: 5, endedEarly: false,
    });

    const report = async (query = "") => (await get(app, `/api/company/reports?role=sviluppatore${query}`, otherAuth)).json();
    const r = await report();
    expect(r.completionRate).toBe(0.5);
    expect(r.rows.find((x: any) => x.candidateId === early.id)).toMatchObject({ score: 16.7, endedEarly: true });
    // la seconda stanza è sbloccata ma mai aperta: non abbassa la sua media
    expect(r.byRoom[1]).toMatchObject({ roomId: "junior-dev", avgScore: 80, completionRate: 1 });
    expect((await report("&status=finished")).rows.map((x: any) => x.candidateId)).toEqual([full.id]);
    expect((await report("&status=interrupted")).rows.map((x: any) => x.candidateId)).toEqual([early.id]);
  });

  it("massimo giusto anche per demo e giochi composti da 1 a 5 stanze", () => {
    const ids = roleRoomIds("sviluppatore");
    const games = ["demo-sviluppatore", ...ids.map((_, i) => composeGameId("sviluppatore", ids.slice(0, i + 1)))];
    for (const roomId of games) {
      const r = gameResult({ roomId, language: null, startedAt: new Date(), finishedAt: new Date(), endReason: "finished" }, [], []);
      expect(r.rooms).toHaveLength(roleRoomIds(roomId).length);
      expect(r).toMatchObject({ total: 0, max: r.totalPuzzles * 100, endedEarly: true });
      expect(r.rooms.every((x) => x.maxScore === 0)).toBe(true);
    }
  });
});
