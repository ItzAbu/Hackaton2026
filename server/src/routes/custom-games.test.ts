// Giochi composti dall'azienda: permessi, validazione, partita nell'ordine scelto, copia nell'invito, report separati.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { getOverview } from "../admin/stats.js";
import { prisma } from "../db/client.js";
import { composeGameId, gameRole, roleRoomIds } from "../rooms/catalog.js";
import { gameResult } from "../services/results.js";
import { consentAndStart, get, post, registerCompany, solveRoom } from "./test-helpers.js";

const prefix = `test-custom-${Date.now()}`;
const BASE = "/api/company/custom-games";
const DEV = roleRoomIds("sviluppatore");
const REVERSED = [DEV[1]!, DEV[0]!];
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};

const put = (url: string, payload: unknown, headers: Record<string, string>) => app.inject({ method: "PUT", url, payload: payload as any, headers });
const del = (url: string, headers: Record<string, string>) => app.inject({ method: "DELETE", url, headers });
const newGame = async (name: string, roomIds = REVERSED, role = "sviluppatore") => {
  const res = await post(app, BASE, { name, role, roomIds }, auth);
  if (res.statusCode !== 201) throw new Error(res.body);
  return res.json() as { id: string; name: string; role: string; roomIds: string[] };
};
const invite = async (extra: Record<string, unknown>) => {
  const res = await post(app, "/api/candidates", { name: "Ada Neri", email: "ada@example.com", ...extra }, auth);
  if (res.statusCode !== 201) throw new Error(res.body);
  return { id: res.json().id as string, body: res.json(), play: `/api/play/${res.json().inviteUrl.split("/play/")[1]}` };
};
const report = async (query: string, headers = auth) => get(app, `/api/company/reports?role=sviluppatore${query}`, headers);

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `${prefix}-alfa@example.com`, "Test alfa Srl");
  otherAuth = await registerCompany(app, `${prefix}-beta@example.com`, "Test beta Srl");
});

// limite di 30 creazioni al minuto per azienda: azzerato tra un test e l'altro
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("id del gioco", () => {
  it("un id non valido non è un gioco e non fa cadere nulla", () => {
    expect(roleRoomIds(composeGameId("sviluppatore", REVERSED))).toEqual(REVERSED);
    expect(gameRole(composeGameId("sviluppatore", REVERSED))).toBe("sviluppatore");
    for (const bad of ["", ":", "sviluppatore:", "sviluppatore:nope", `sviluppatore:${DEV[0]},${DEV[0]}`, `sviluppatore:${DEV[0]}:x`,
      "sviluppatore:dev-1", `elettricista:${DEV[0]}`, `boh:${DEV[0]}`, "dev-1", "__proto__:x"]) {
      expect(gameRole(bad), bad).toBeUndefined();
      const r = gameResult({ roomId: bad, startedAt: new Date(), finishedAt: null }, [], []);
      expect(r.total, bad).toBe(0);
    }
  });
});

describe("gestione e permessi", () => {
  it("401 senza token, 400 con dati non validi", async () => {
    expect((await get(app, BASE)).statusCode).toBe(401);
    const ok = { name: "Prova breve", role: "sviluppatore", roomIds: REVERSED };
    const el = roleRoomIds("elettricista");
    for (const bad of [
      { ...ok, name: " a " }, { ...ok, name: "x".repeat(61) }, { ...ok, role: "contabile", roomIds: roleRoomIds("contabile") },
      { ...ok, role: "demo-sviluppatore", roomIds: roleRoomIds("demo-sviluppatore") }, { ...ok, role: "boh" }, { ...ok, roomIds: [] },
      { ...ok, roomIds: [DEV[0], DEV[0]] }, { ...ok, roomIds: [DEV[0], el[0]] }, { ...ok, roomIds: ["dev-1"] },
      { ...ok, roomIds: [`${DEV[0]},${DEV[1]}`] }, { ...ok, roomIds: [...DEV, DEV[0]] }, { ...ok, roomIds: DEV[0] },
    ]) {
      const res = await post(app, BASE, bad, auth);
      expect(res.statusCode, JSON.stringify(bad)).toBe(400);
      expect(res.json().error).toBe("validation_error");
    }
  });

  it("un'azienda non vede, modifica, archivia, usa né legge i report dei giochi di un'altra", async () => {
    const g = await newGame("Solo alfa");
    expect(g).toMatchObject({ name: "Solo alfa", role: "sviluppatore", roomIds: REVERSED, candidates: 0 });
    expect((await get(app, BASE, otherAuth)).json().games).toEqual([]);
    const body = { name: "Rubato", role: "sviluppatore", roomIds: REVERSED };
    expect((await put(`${BASE}/${g.id}`, body, otherAuth)).statusCode).toBe(404);
    expect((await del(`${BASE}/${g.id}`, otherAuth)).statusCode).toBe(404);
    expect((await report(`&customGameId=${g.id}`, otherAuth)).statusCode).toBe(404);
    const inv = await post(app, "/api/candidates", { name: "X", email: "x@example.com", customGameId: g.id }, otherAuth);
    expect(inv.statusCode).toBe(400);
    expect((await get(app, BASE, auth)).json().games[0].name).toBe("Solo alfa");
  });

  it("archiviato: fuori dall'elenco e dagli inviti nuovi, ma il report resta", async () => {
    const g = await newGame("Da archiviare");
    const c = await invite({ customGameId: g.id });
    expect((await del(`${BASE}/${g.id}`, auth)).statusCode).toBe(204);
    expect((await del(`${BASE}/${g.id}`, auth)).statusCode).toBe(404);
    expect((await put(`${BASE}/${g.id}`, { name: "Di nuovo", role: "sviluppatore", roomIds: REVERSED }, auth)).statusCode).toBe(404);
    expect((await get(app, BASE, auth)).json().games.map((x: any) => x.id)).not.toContain(g.id);
    expect((await post(app, "/api/candidates", { name: "X", email: "x@example.com", customGameId: g.id }, auth)).statusCode).toBe(400);
    expect((await get(app, c.play)).json().rooms.map((r: any) => r.id)).toEqual(REVERSED);
    expect((await report(`&customGameId=${g.id}`)).json().candidates).toBe(1);
  });

  it("invito: ruolo coerente col gioco", async () => {
    const g = await newGame("Coerente");
    const bad = await post(app, "/api/candidates", { name: "X", email: "x@example.com", role: "elettricista", customGameId: g.id }, auth);
    expect(bad.statusCode).toBe(400);
    expect((await report(`&customGameId=${g.id}`)).statusCode).toBe(200);
    expect((await get(app, `/api/company/reports?role=elettricista&customGameId=${g.id}`, auth)).statusCode).toBe(400);
  });

  it("409 oltre 20 giochi attivi", async () => {
    const company = await prisma.company.findUniqueOrThrow({ where: { email: `${prefix}-beta@example.com` } });
    await prisma.customGame.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({ companyId: company.id, name: `G${i}`, role: "sviluppatore", roomIds: JSON.stringify(REVERSED) })),
    });
    const body = { name: "Uno di troppo", role: "sviluppatore", roomIds: REVERSED };
    expect((await post(app, BASE, body, otherAuth)).statusCode).toBe(409);
    await prisma.customGame.deleteMany({ where: { companyId: company.id } });
  });
});

describe("partita", () => {
  it("2 stanze in ordine invertito: sblocco, fine, punteggio, dettaglio; la modifica non tocca l'invito", async () => {
    const g = await newGame("Al contrario");
    const c = await invite({ customGameId: g.id });
    expect(c.body.customGame).toMatchObject({ id: g.id, name: "Al contrario" });
    // modificato dopo l'invito: l'invito resta com'era
    expect((await put(`${BASE}/${g.id}`, { name: "Rinominato", role: "sviluppatore", roomIds: [DEV[4]!] }, auth)).json().roomIds).toEqual([DEV[4]]);

    const info = (await get(app, c.play)).json();
    expect(info.rooms.map((r: any) => [r.id, r.status])).toEqual([[REVERSED[0], "available"], [REVERSED[1], "locked"]]);
    await consentAndStart(app, c.play);
    expect((await get(app, c.play)).json().session.currentRoomId).toBe(REVERSED[0]);
    expect((await get(app, `${c.play}/rooms/${REVERSED[1]}`)).statusCode).toBe(409);
    expect((await get(app, `${c.play}/rooms/${DEV[2]}`)).statusCode).toBe(404);
    const first = await solveRoom(app, c.play, REVERSED[0]!);
    expect(first.last).toMatchObject({ roomSolved: true, nextRoomId: REVERSED[1] });
    const second = await solveRoom(app, c.play, REVERSED[1]!);
    expect(second.last).toMatchObject({ roomSolved: true, nextRoomId: null });
    const fin = (await post(app, `${c.play}/finish`)).json();
    expect(fin).toMatchObject({ roomsSolved: 2, roomsTotal: 2 });
    expect(fin.solvedCount).toBe(fin.totalPuzzles);

    const d = (await get(app, `/api/candidates/${c.id}`, auth)).json();
    expect(d.candidate.status).toBe("finished");
    expect(d.candidate.role).toBe("sviluppatore");
    expect(d.candidate.customGame.name).toBe("Rinominato");
    expect(d.rooms.map((r: any) => [r.id, r.status])).toEqual(REVERSED.map((id) => [id, "solved"]));
    expect(d.levelReached).toBe(2);
    expect(d.score.total).toBe(d.score.max);
    expect(d.score.max).toBeGreaterThan(0);
    expect(d.session.timeLimitSec).toBe(info.rooms.reduce((n: number, r: any) => n + r.timeLimitSec, 0));
    // elenco diverso da quello attuale: fuori dal report, ma dichiarato
    expect((await report(`&customGameId=${g.id}`)).json()).toMatchObject({ candidates: 0, otherVersions: 1 });
    // per l'amministratore è una partita normale: nessuna riga con l'id del gioco
    expect((await getOverview(7)).rooms.some((r) => r.roomId.includes(":"))).toBe(false);
  });

  it("report, elenco e conteggi: composto e standard mai mescolati, standard senza campi nuovi", async () => {
    const g = await newGame("Separato");
    const std0 = (await report("")).json().candidates;
    const played0 = (await get(app, "/api/company/games", auth)).json().games[0].playedCount;
    const custom = await invite({ customGameId: g.id });
    const std = await invite({ role: "sviluppatore" });
    await consentAndStart(app, custom.play);
    await consentAndStart(app, std.play);

    const r = (await report(`&customGameId=${g.id}`)).json();
    expect(r.rows.map((x: any) => x.candidateId)).toEqual([custom.id]);
    expect(r.byRoom.map((x: any) => x.roomId)).toEqual(REVERSED);
    const s = (await report("")).json();
    expect(s.candidates).toBe(std0 + 1);
    expect(s.rows.map((x: any) => x.candidateId)).not.toContain(custom.id);
    expect(s).not.toHaveProperty("otherVersions");
    const games = await get(app, "/api/company/games", auth);
    expect(games.json().games[0].playedCount).toBe(played0 + 1);
    expect(games.json().games[1].rooms[0].views.length).toBeGreaterThan(0);

    const list = (await get(app, "/api/candidates", auth)).json().candidates;
    const row = (id: string) => list.find((x: any) => x.id === id);
    expect(row(std.id)).not.toHaveProperty("customGame");
    expect(row(custom.id).customGame.rooms.map((x: any) => x.id)).toEqual(REVERSED);
    expect(row(custom.id).totalPuzzles).toBeLessThan(row(std.id).totalPuzzles);
    expect((await get(app, std.play)).json().rooms.map((x: any) => x.id)).toEqual(DEV);
  });

  it("copia dell'elenco non valida nel DB: 410 chiaro prima di iniziare, mai un 500", async () => {
    const g = await newGame("Rovinato");
    const c = await invite({ customGameId: g.id });
    const started = await invite({ customGameId: g.id });
    await consentAndStart(app, started.play);
    await prisma.candidate.updateMany({ where: { id: { in: [c.id, started.id] } }, data: { gameId: "sviluppatore:tolta" } });
    await prisma.session.updateMany({ where: { candidateId: started.id }, data: { roomId: "sviluppatore:tolta" } });
    expect((await get(app, c.play)).statusCode).toBe(410);
    for (const res of [
      await get(app, started.play), await post(app, `${started.play}/start`, { language: "python" }), await post(app, `${started.play}/finish`),
      await get(app, "/api/candidates", auth), await get(app, `/api/candidates/${c.id}`, auth), await get(app, `/api/candidates/${started.id}`, auth),
      await report(`&customGameId=${g.id}`), await report(""),
    ]) expect(res.statusCode, res.body).toBeLessThan(500);
    await expect(getOverview(7)).resolves.toBeDefined();
  });
});
