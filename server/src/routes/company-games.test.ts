// Giochi e report per l'azienda: autenticazione, nessuna soluzione, validazione, isolamento tra aziende.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { consentAndStart, createCandidate, get, registerCompany } from "./test-helpers.js";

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
});
