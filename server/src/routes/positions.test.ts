// Posizioni: permessi, gioco fissato, inviti collegati, scadenza, conteggi.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { composeGameId, roleRoomIds } from "../rooms/catalog.js";
import { roleMaxSec } from "../services/game.js";
import { romeDay, romeDayEnd } from "../services/plans.js";
import { keepOpen } from "./positions.js";
import { consentAndStart, get, post, registerCompany } from "./test-helpers.js";

const prefix = `test-pos-${Date.now()}`;
const URL = "/api/company/positions";
const DAY = 24 * 3600_000;
const today = () => romeDay();
const yesterday = () => romeDay(new Date(Date.now() - DAY));
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let other: Record<string, string> = {};
let companyId = "";

const call = (method: string, url: string, payload?: unknown, headers = auth) => app.inject({ method: method as any, url, payload: payload as any, headers });
const create = async (body: Record<string, unknown> = {}) => {
  const res = await post(app, URL, { title: "Elettricista a Bari", ...body }, auth);
  expect(res.statusCode, res.body).toBe(201);
  return res.json().position;
};
const list = async () => (await get(app, URL, auth)).json().positions as any[];
const invite = (positionId: string, body: Record<string, unknown> = {}, headers = auth) =>
  post(app, "/api/candidates", { name: "Giulia Rossi", email: "giulia@example.com", positionId, ...body }, headers);
const invitesUsed = async () => (await get(app, "/api/company/plan", auth)).json().usage.invites.used;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `${prefix}@example.com`);
  other = await registerCompany(app, `${prefix}-altra@example.com`);
  companyId = (await prisma.company.findUniqueOrThrow({ where: { email: `${prefix}@example.com` } })).id;
});
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
});
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("posizioni", () => {
  it("401 senza accesso, 404 per un'altra azienda", async () => {
    const { id } = await create();
    for (const [method, url, body] of [["GET", URL], ["POST", URL, { title: "X" }], ["PATCH", `${URL}/${id}`, {}], ["DELETE", `${URL}/${id}`]] as const) {
      expect((await call(method, url, body, {})).statusCode).toBe(401);
    }
    expect((await call("PATCH", `${URL}/${id}`, { title: "Rubata" }, other)).statusCode).toBe(404);
    expect((await call("DELETE", `${URL}/${id}`, undefined, other)).statusCode).toBe(404);
    expect((await invite(id, {}, other)).statusCode).toBe(404);
    expect((await get(app, URL, other)).json()).toEqual({ positions: [] });
    expect((await list()).find((p) => p.id === id).title).toBe("Elettricista a Bari");
  });

  it("crea, modifica, chiude (in fondo all'elenco) e riapre", async () => {
    const p = await create({ title: "  Bari  ", role: "elettricista", closesAt: "2030-01-31" });
    expect(p).toEqual({
      id: p.id, title: "Bari", role: "elettricista", customGameId: null, customGameName: null,
      closesAt: "2030-01-31", status: "open", createdAt: p.createdAt, counts: { invited: 0, completed: 0 },
    });
    const patch = async (body: unknown) => (await call("PATCH", `${URL}/${p.id}`, body)).json().position;
    expect(await patch({ title: "Lecce", closesAt: null, status: "closed" })).toEqual({ ...p, title: "Lecce", closesAt: null, status: "closed" });
    expect((await list()).at(-1).id).toBe(p.id);
    expect(await patch({ status: "open" })).toMatchObject({ title: "Lecce", status: "open" });
    expect((await list())[0].id).toBe(p.id);
  });

  it("400 su dati sbagliati; il gioco non si cambia", async () => {
    const { id } = await create();
    for (const bad of [{}, { title: " " }, { title: "x".repeat(81) }, { title: "a\nb" }, { title: "A", role: "pirata" }, { title: "A", customGameId: "boh" }, { title: "A", closesAt: "2027-02-31" }, { title: "A", closesAt: "31/01/2027" }]) {
      expect((await post(app, URL, bad, auth)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    for (const bad of [{ role: "elettricista" }, { customGameId: null }, { status: "x" }, { title: "" }]) {
      expect((await call("PATCH", `${URL}/${id}`, bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
  });

  it("al massimo 200 aperte, anche riaprendo o con richieste insieme; le altre modifiche restano", async () => {
    const extra = { companyId, title: "tetto", role: "sviluppatore" };
    const closed = await prisma.position.create({ data: { ...extra, status: "closed" } });
    const open = await prisma.position.count({ where: { companyId, status: "open" } });
    await prisma.position.createMany({ data: Array.from({ length: 199 - open }, () => extra) });
    const both = await Promise.all([1, 2].map(() => post(app, URL, { title: "tetto" }, auth)));
    expect(both.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect((await call("PATCH", `${URL}/${closed.id}`, { status: "open" })).statusCode).toBe(409);
    expect((await prisma.position.findUniqueOrThrow({ where: { id: closed.id } })).status).toBe("closed");
    const one = await prisma.position.findFirstOrThrow({ where: { companyId, title: "tetto", status: "open" } });
    expect((await call("PATCH", `${URL}/${one.id}`, { closesAt: "2030-01-01" })).statusCode).toBe(200);
    await prisma.position.deleteMany({ where: { companyId, title: "tetto" } });
  });
});

describe("inviti di una posizione", () => {
  it("gioco dalla posizione, anche se quello dell'azienda cambia o si archivia; 400 se indicato e diverso", async () => {
    const [first, second] = roleRoomIds("sviluppatore") as [string, string];
    const game = { name: "Solo la prima", role: "sviluppatore", roomIds: [first] };
    const customGameId = (await post(app, "/api/company/custom-games", game, auth)).json().id;
    const p = await create({ customGameId });
    expect(p).toMatchObject({ role: "sviluppatore", customGameId, customGameName: "Solo la prima" });
    await call("PUT", `/api/company/custom-games/${customGameId}`, { ...game, roomIds: [second] });
    await call("DELETE", `/api/company/custom-games/${customGameId}`);
    const res = await invite(p.id, { role: "sviluppatore", customGameId });
    expect(res.statusCode, res.body).toBe(201);
    expect(await prisma.candidate.findUniqueOrThrow({ where: { id: res.json().id } })).toMatchObject({
      role: "sviluppatore", customGameId, gameId: composeGameId("sviluppatore", [first]), positionId: p.id,
    });
    expect((await invite(p.id, { role: "elettricista" })).statusCode).toBe(400);
    const standard = await create({ role: "elettricista" });
    expect((await invite(standard.id, { customGameId })).statusCode).toBe(400);
    expect((await invite(standard.id)).json()).toMatchObject({ role: "elettricista", roomsTotal: 5 });
  });

  it("posizione nell'elenco e nel dettaglio; cancellata, il candidato resta senza", async () => {
    const p = await create();
    const { id } = (await invite(p.id)).json();
    const seen = async () => [
      (await get(app, "/api/candidates", auth)).json().candidates.find((c: any) => c.id === id).position,
      (await get(app, `/api/candidates/${id}`, auth)).json().candidate.position,
    ];
    expect(await seen()).toEqual([{ id: p.id, title: p.title }, { id: p.id, title: p.title }]);
    expect((await call("DELETE", `${URL}/${p.id}`)).statusCode).toBe(204);
    expect((await call("DELETE", `${URL}/${p.id}`)).statusCode).toBe(404);
    expect(await seen()).toEqual([null, null]);
  });

  it("l'invito scade al più tardi alla fine dell'ultimo giorno", async () => {
    const near = await create({ closesAt: today() });
    expect(Date.parse((await invite(near.id)).json().expiresAt)).toBe(romeDayEnd(today()).getTime());
    const far = await create({ closesAt: "2099-12-31" });
    const { id, expiresAt } = (await invite(far.id)).json();
    expect(Math.abs(Date.parse(expiresAt) - Date.now() - config.inviteTtlDays * DAY)).toBeLessThan(60_000);
    // Anche il rinnovo segue la scadenza di adesso
    await call("PATCH", `${URL}/${far.id}`, { closesAt: today() });
    expect(Date.parse((await post(app, `/api/candidates/${id}/renew`, undefined, auth)).json().expiresAt)).toBe(romeDayEnd(today()).getTime());
  });

  it("409 con la posizione chiusa o scaduta, anche per il rinnovo: niente si crea, si conta o si cambia", async () => {
    const p = await create();
    const { id } = (await invite(p.id)).json();
    const token = async () => (await prisma.candidate.findUniqueOrThrow({ where: { id } })).inviteToken;
    const [before, used] = [await token(), await invitesUsed()];
    for (const body of [{ status: "closed" }, { status: "open", closesAt: yesterday() }]) {
      await call("PATCH", `${URL}/${p.id}`, body);
      expect((await invite(p.id)).statusCode).toBe(409);
      expect((await post(app, `/api/candidates/${id}/renew`, undefined, auth)).statusCode).toBe(409);
    }
    expect([await token(), await invitesUsed()]).toEqual([before, used]);
    expect(await prisma.candidate.count({ where: { positionId: p.id } })).toBe(1);
    // Il controllo è nella scrittura: chi ha letto la posizione prima della chiusura non passa
    const stale = await prisma.position.findUniqueOrThrow({ where: { id: p.id } });
    await call("PATCH", `${URL}/${p.id}`, { closesAt: null });
    await expect(keepOpen(stale)).rejects.toMatchObject({ code: "P2025" });
  });

  it("conta invitati e prove concluse, anche per tempo scaduto; le demo restano fuori", async () => {
    const p = await create();
    expect((await invite(p.id, { email: "x@demo.invalid" })).statusCode).toBe(409);
    const plays = [];
    for (let i = 0; i < 3; i++) plays.push(`/api/play/${(await invite(p.id)).json().inviteUrl.split("/play/")[1]}`);
    await consentAndStart(app, plays[0]!);
    await post(app, `${plays[0]}/finish`);
    const sessionId = await consentAndStart(app, plays[1]!);
    const counts = async () => (await list()).find((x) => x.id === p.id).counts;
    expect(await counts()).toEqual({ invited: 3, completed: 1 });
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: new Date(Date.now() - (roleMaxSec("sviluppatore", 0) + 10) * 1000) } });
    expect(await counts()).toEqual({ invited: 3, completed: 2 });
  });
});
