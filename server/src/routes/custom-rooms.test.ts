// Stanze scritte dalle aziende: permessi, bozze e versioni, partita intera, indice in memoria tra istanze, righe rovinate.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { getOverview } from "../admin/stats.js";
import { prisma } from "../db/client.js";
import { loadCompanyRooms } from "../rooms/company-rooms.js";
import { getRoom, roleRoomIds } from "../rooms/catalog.js";
import type { RoomDraft } from "../rooms/custom/draft.js";
import { ALL_ROOMS } from "../rooms/registry.js";
import { ENVIRONMENTS } from "../rooms/custom/environments.js";
import { ROOM_TEMPLATES } from "../rooms/custom/templates.js";
import { NETWORK_ENABLED } from "../rooms/network/enabled.js";
import { consentAndStart, correctAnswer, get, post, registerCompany, solveRoom, wrongAnswer } from "./test-helpers.js";

const prefix = `test-rooms-${Date.now()}`;
const API = "/api/company";
const ROOMS = `${API}/custom-rooms`;
const GAMES = `${API}/custom-games`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let other: Record<string, string> = {};
let companyId = "";

const send = (method: "PUT" | "DELETE", url: string, headers: Record<string, string>, payload?: unknown) => app.inject({ method, url, headers, payload: payload as any });
const base = { prompt: "Leggi bene e rispondi alla domanda.", skill: "controllo", level: 2, hints: ["AIUTO-SEGRETO"] };
const calculator = { ...base, title: "Conto", kind: "calculator" as const, value: 98765, tolerance: 0, unit: "kg" };
const DRAFT: RoomDraft = {
  title: "Magazzino", environment: "ufficio", timeLimitMin: 10,
  items: [
    { point: "sinistra-fondo", prop: "calculator-desk", activity: calculator },
    { point: "destra-fondo", prop: "ledger-shelf", activity: { ...base, title: "Coppie", kind: "ledger", pairs: [{ left: "Uno", right: "I" }, { left: "Due", right: "II" }, { left: "Tre", right: "III" }] } },
    { point: "destra-vicino", prop: "whiteboard", activity: { ...base, title: "Passi", kind: "procedure", level: 3, steps: ["Primo", "Secondo", "Terzo"] } },
    { point: "fondo-destra", prop: "plant" },
  ],
};
const SECRETS = /AIUTO|solution|98765|"correct"|tolerance|"hints"|companyId/;

const newDraft = async (draft: unknown = DRAFT, headers = auth) => {
  const res = await post(app, ROOMS, { draft }, headers);
  if (res.statusCode !== 201) throw new Error(res.body);
  return res.json();
};
const publish = (id: string, headers = auth) => post(app, `${ROOMS}/${id}/publish`, { confirmed: true }, headers);
const newRoom = async (draft: unknown = DRAFT, headers = auth) => {
  const { id } = await newDraft(draft, headers);
  const res = await publish(id, headers);
  if (res.statusCode !== 200) throw new Error(res.body);
  return id as string;
};
const newGame = async (roomIds: string[], role = "personalizzato") => {
  const res = await post(app, GAMES, { name: "Gioco nostro", role, roomIds }, auth);
  if (res.statusCode !== 201) throw new Error(res.body);
  return res.json().id as string;
};
const invite = async (customGameId: string) => {
  const res = await post(app, "/api/candidates", { name: "Ada Neri", email: "ada@example.com", customGameId }, auth);
  if (res.statusCode !== 201) throw new Error(res.body);
  return { id: res.json().id as string, body: res.json(), play: `/api/play/${res.json().inviteUrl.split("/play/")[1]}` };
};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `${prefix}-alfa@example.com`, "Test alfa Srl");
  other = await registerCompany(app, `${prefix}-beta@example.com`, "Test beta Srl");
  companyId = (await prisma.company.findUniqueOrThrow({ where: { email: `${prefix}-alfa@example.com` } })).id;
});
// ogni test parte senza stanze attive e con i limiti di richieste azzerati
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
  await prisma.customRoom.updateMany({ where: { archivedAt: null, company: { email: { startsWith: prefix } } }, data: { archivedAt: new Date() } });
});
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("bozze e permessi", () => {
  it("401 senza token su ogni rotta", async () => {
    for (const [method, url] of [
      ["GET", `${API}/room-environments`], ["GET", `${API}/room-templates`], ["GET", ROOMS], ["POST", ROOMS], ["GET", `${ROOMS}/x`], ["PUT", `${ROOMS}/x`], ["DELETE", `${ROOMS}/x`],
      ["POST", `${ROOMS}/x/publish`], ["POST", `${ROOMS}/check`], ["POST", `${ROOMS}/preview`], ["POST", `${ROOMS}/preview/answer`],
    ] as const) expect((await app.inject({ method, url })).statusCode, `${method} ${url}`).toBe(401);
  });

  it("modelli pronti: con l'accesso azienda, e si salvano senza problemi", async () => {
    const { templates } = (await get(app, `${API}/room-templates`, auth)).json();
    expect(templates).toHaveLength(ROOM_TEMPLATES.length);
    expect((await newDraft(templates[0].draft)).problems).toEqual([]);
  });

  it("crea, elenca, modifica, pubblica", async () => {
    const catalog = (await get(app, `${API}/room-environments`, auth)).json();
    expect(catalog.environments).toHaveLength(ENVIRONMENTS.length);
    expect("network" in catalog).toBe(NETWORK_ENABLED);
    const d = await newDraft({ ...DRAFT, title: "" });
    expect(d).toMatchObject({ rootId: d.id, version: 1, status: "draft", publishedAt: null, problems: [{ path: "title", level: "error" }] });
    const bad = await publish(d.id);
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({ error: "validation_error", problems: [{ path: "title" }] });
    expect(bad.body).not.toMatch(SECRETS);

    const saved = (await send("PUT", `${ROOMS}/${d.id}`, auth, { draft: DRAFT })).json();
    expect(saved).toMatchObject({ id: d.id, version: 1, title: "Magazzino", draft: DRAFT, problems: [] });
    expect((await get(app, ROOMS, auth)).json().rooms).toMatchObject([{ id: d.id, status: "draft", published: null }]);
    expect((await post(app, `${ROOMS}/${d.id}/publish`, {}, auth)).statusCode).toBe(400); // serve la conferma
    const pub = await publish(d.id);
    expect(pub.json()).toMatchObject({ id: d.id, status: "published", draft: DRAFT });
    expect((await publish(d.id)).statusCode).toBe(409);
    expect((await get(app, ROOMS, auth)).json().rooms).toEqual([{
      id: d.id, rootId: d.id, version: 1, title: "Magazzino", status: "published", publishedAt: pub.json().publishedAt, createdAt: d.createdAt,
      published: { id: d.id, version: 1, title: "Magazzino", timeSec: 600, puzzleCount: 3, skills: ["controllo"], views: ["calculator", "ledger", "procedure"] },
    }]);
  });

  it("campi vuoti dell'editor (value null, tolerance -1): la bozza si salva, non si pubblica", async () => {
    const draft = { ...DRAFT, items: [{ ...DRAFT.items[0]!, activity: { ...calculator, value: null, tolerance: -1 } }, ...DRAFT.items.slice(1)] };
    const d = await newDraft(draft);
    expect(d.draft).toEqual(draft);
    const errors = d.problems.filter((p: any) => p.level === "error").map((p: any) => p.path);
    expect(errors).toEqual(["items.0.activity.value", "items.0.activity.tolerance"]);
    expect((await publish(d.id)).statusCode).toBe(400);
  });

  it("controllo mentre si scrive: solo i problemi, nulla di salvato, uno al secondo ci sta", async () => {
    const before = await prisma.customRoom.count();
    const check = (draft: unknown) => post(app, `${ROOMS}/check`, { draft }, auth);
    expect((await check(DRAFT)).json()).toEqual({ problems: [] });
    expect((await check({ ...DRAFT, title: "" })).json()).toEqual({ problems: [{ path: "title", message: "Manca il testo.", level: "error" }] });
    expect((await check({ ...DRAFT, x: 1 })).statusCode).toBe(400);
    for (let i = 0; i < 60; i++) expect((await check(DRAFT)).statusCode).toBe(200);
    for (let i = 0; i < 40; i++) await check(DRAFT);
    expect((await check(DRAFT)).statusCode).toBe(429);
    expect((await get(app, ROOMS, auth)).statusCode).toBe(200); // contatore a parte
    expect(await prisma.customRoom.count()).toBe(before);
  });

  it("una stanza altrui è 404 e non entra in giochi né inviti", async () => {
    const draft = await newDraft();
    const id = await newRoom();
    for (const x of [draft.id, id]) {
      expect((await get(app, `${ROOMS}/${x}`, other)).statusCode).toBe(404);
      expect((await send("PUT", `${ROOMS}/${x}`, other, { draft: DRAFT })).statusCode).toBe(404);
      expect((await send("DELETE", `${ROOMS}/${x}`, other)).statusCode).toBe(404);
      expect((await publish(x, other)).statusCode).toBe(404);
    }
    expect((await get(app, ROOMS, other)).json().rooms).toEqual([]);

    // stesso errore di una stanza inesistente: non si scopre che esiste
    const body = (roomIds: string[]) => ({ name: "Rubato", role: "personalizzato", roomIds });
    const missing = await post(app, GAMES, body(["az-inesistente"]), other);
    const stolen = await post(app, GAMES, body([id]), other);
    expect([missing.statusCode, stolen.statusCode]).toEqual([400, 400]);
    expect(stolen.json()).toEqual(missing.json());
    const mine = (await post(app, GAMES, body([await newRoom(DRAFT, other)]), other)).json();
    expect((await send("PUT", `${GAMES}/${mine.id}`, other, body([id]))).statusCode).toBe(400);
    // anche se l'elenco nel database fosse sbagliato, l'invito non parte
    await prisma.customGame.update({ where: { id: mine.id }, data: { roomIds: JSON.stringify([id]) } });
    expect((await post(app, "/api/candidates", { name: "X", email: "x@example.com", customGameId: mine.id }, other)).statusCode).toBe(400);
  });

  it("limiti: 30 stanze, 32 KB, campi in più", async () => {
    await prisma.customRoom.createMany({
      data: Array.from({ length: 30 }, (_, i) => ({ id: `az-${prefix}-${i}`, rootId: `az-${prefix}-${i}`, companyId, title: "", draft: JSON.stringify(DRAFT) })),
    });
    expect((await post(app, ROOMS, { draft: DRAFT }, auth)).statusCode).toBe(409);
    expect((await post(app, ROOMS, { draft: DRAFT, x: "a".repeat(33 * 1024) }, auth)).statusCode).toBe(413);
    expect((await post(app, ROOMS, { draft: { ...DRAFT, role: "sviluppatore" } }, auth)).statusCode).toBe(400);
  });

  it("anteprima: vista del candidato e risposte, senza salvare nulla", async () => {
    const before = await prisma.customRoom.count();
    const res = await post(app, `${ROOMS}/preview`, { draft: DRAFT }, auth);
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toMatch(SECRETS);
    const { puzzles, timeLimitSec, remainingSec } = res.json();
    expect([puzzles.length, timeLimitSec, remainingSec]).toEqual([3, 600, 600]);
    const answer = async (puzzleId: string, value: unknown) => {
      const r = await post(app, `${ROOMS}/preview/answer`, { draft: DRAFT, puzzleId, answer: value }, auth);
      return [r.statusCode, r.statusCode === 200 ? r.json() : r.json().error];
    };
    expect(await answer(puzzles[0].id, { value: 98765 })).toEqual([200, { correct: true }]);
    expect(await answer(puzzles[0].id, { value: 1 })).toEqual([200, { correct: false }]);
    expect(await answer(puzzles[0].id, { optionId: "a" })).toEqual([400, "validation_error"]);
    expect(await answer("az-altro-p1", { value: 1 })).toEqual([404, "not_found"]);
    const bad = await post(app, `${ROOMS}/preview`, { draft: { ...DRAFT, items: [] } }, auth);
    expect([bad.statusCode, bad.json().problems[0].path]).toEqual([400, "items"]);
    expect(await prisma.customRoom.count()).toBe(before);
  });
});

describe("ruolo personalizzato", () => {
  it("mai un gioco standard: catalogo, inviti senza gioco, demo e report", async () => {
    const id = await newRoom();
    const games = (await get(app, `${API}/games`, auth)).json().games;
    expect(games.map((g: any) => g.id)).toEqual(["sviluppatore", "elettricista"]);
    expect(JSON.stringify(games)).not.toContain(id);
    expect(ALL_ROOMS.some((r) => r.id === id)).toBe(false);
    expect((await get(app, `${API}/games/personalizzato`, auth)).statusCode).toBe(404);
    expect((await post(app, "/api/candidates", { name: "X", email: "x@example.com", role: "personalizzato" }, auth)).statusCode).toBe(400);
    expect((await post(app, "/api/demo", { role: "personalizzato" })).statusCode).toBe(400);
    expect((await get(app, `${API}/reports?role=personalizzato`, auth)).statusCode).toBe(400);
  });

  it("personalizzato: solo stanze proprie; con un ruolo nostro anche stanze di quel ruolo", async () => {
    const id = await newRoom();
    const [el] = roleRoomIds("elettricista"), [dev] = roleRoomIds("sviluppatore");
    const create = async (role: string, roomIds: string[]) => (await post(app, GAMES, { name: "Misto", role, roomIds }, auth)).statusCode;
    expect(await create("personalizzato", [id, el!])).toBe(400);
    expect(await create("elettricista", [id, dev!])).toBe(400);
    expect(await create("elettricista", [id, id])).toBe(400);
    expect(await create("elettricista", [el!, id])).toBe(201);
    expect(await create("personalizzato", [(await newDraft()).id])).toBe(400); // bozza
  });
});

describe("partita", () => {
  it("intera, da una stanza nostra a una aziendale: punteggio, dettaglio, report; nessuna soluzione al candidato", async () => {
    const id = await newRoom();
    const el = roleRoomIds("elettricista")[0]!;
    const g = await newGame([el, id], "elettricista");
    const c = await invite(g);
    expect(c.body.customGame.rooms).toEqual([{ id: el, title: "Apprendista", timeSec: 360 }, { id, title: "Magazzino", timeSec: 600, custom: true }]);
    await consentAndStart(app, c.play);
    await solveRoom(app, c.play, el);

    const room = await get(app, `${c.play}/rooms/${id}`);
    expect(room.body).not.toMatch(SECRETS);
    expect((await get(app, c.play)).body).not.toMatch(SECRETS);
    const [first] = room.json().puzzles;
    const answers = `${c.play}/rooms/${id}/answers`;
    const invalid = await post(app, answers, { puzzleId: first.id, answer: { value: "x" } });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.body).not.toMatch(SECRETS);
    expect((await post(app, answers, { puzzleId: first.id, answer: wrongAnswer(first.id) })).json().correct).toBe(false);
    expect((await post(app, `${c.play}/rooms/${id}/hint`, { puzzleId: first.id })).json()).toEqual({ hint: "AIUTO-SEGRETO", hintNumber: 1, hintsLeft: 0 });
    await prisma.puzzleState.updateMany({ where: { puzzleId: first.id }, data: { lastAnswerAt: null } });
    const done = await solveRoom(app, c.play, id);
    expect(done.last).toMatchObject({ roomSolved: true, nextRoomId: null });
    expect((await post(app, `${c.play}/finish`)).json()).toMatchObject({ roomsSolved: 2, roomsTotal: 2 });

    const d = (await get(app, `/api/candidates/${c.id}`, auth)).json();
    expect(d.candidate.status).toBe("finished");
    expect(d.rooms[0]).not.toHaveProperty("custom");
    // 100 punti per enigma; sul primo un errore (-10%) e un aiuto (-20%)
    expect(d.rooms[1]).toMatchObject({ id, custom: true, level: 3, status: "solved", solvedCount: 3, totalPuzzles: 3, score: 270, maxScore: 300 });
    expect(d.score.total).toBe(d.score.max - 30);
    const r = (await get(app, `${API}/reports?role=elettricista&customGameId=${g}`, auth)).json();
    expect(r.byRoom[0]).not.toHaveProperty("custom");
    expect(r.byRoom[1]).toEqual({ roomId: id, title: "Magazzino", custom: true, avgScore: 90, completionRate: 1 });
    expect((await getOverview(7)).rooms.find((x) => x.roomId === id)).toMatchObject({ title: "Magazzino", started: 1, completed: 1 });
  });

  it("gioco personalizzato: niente linguaggio, report dedicato", async () => {
    const id = await newRoom();
    const g = await newGame([id]);
    const c = await invite(g);
    expect((await get(app, c.play)).json()).toMatchObject({ role: { id: "personalizzato", usesLanguages: false }, languages: [], rooms: [{ id }] });
    await consentAndStart(app, c.play);
    await solveRoom(app, c.play, id);
    expect((await get(app, `${API}/reports?role=personalizzato&customGameId=${g}`, auth)).json()).toMatchObject({ candidates: 1, avgScore: 100 });
  });

  it("la modifica crea una versione nuova: inviti, partite e gioco restano sulla vecchia; archiviata, continuano", async () => {
    const id = await newRoom();
    const g = await newGame([id]);
    const waiting = await invite(g);
    const playing = await invite(g);
    await consentAndStart(app, playing.play);
    const opened = (await get(app, `${playing.play}/rooms/${id}`)).json().puzzles;

    const v2 = (await send("PUT", `${ROOMS}/${id}`, auth, { draft: { ...DRAFT, title: "Magazzino nuovo" } })).json();
    expect(v2).toMatchObject({ rootId: id, version: 2, status: "draft" });
    expect(v2.id).not.toBe(id);
    expect((await get(app, ROOMS, auth)).json().rooms).toMatchObject([{ id: v2.id, status: "draft", published: { id, version: 1 } }]);
    expect((await send("PUT", `${ROOMS}/${id}`, auth, { draft: DRAFT })).statusCode).toBe(409); // la bozza c'è già
    await publish(v2.id);
    expect((await get(app, ROOMS, auth)).json().rooms).toMatchObject([{ id: v2.id, published: { id: v2.id, title: "Magazzino nuovo" } }]);

    for (const play of [waiting.play, playing.play]) expect((await get(app, play)).json().rooms).toMatchObject([{ id, title: "Magazzino" }]);
    expect((await get(app, GAMES, auth)).json().games.find((x: any) => x.id === g).roomIds).toEqual([id]);

    expect((await send("DELETE", `${ROOMS}/${v2.id}`, auth)).statusCode).toBe(204);
    expect((await get(app, ROOMS, auth)).json().rooms).toEqual([]);
    expect((await get(app, `${ROOMS}/${id}`, auth)).statusCode).toBe(404);
    expect((await post(app, GAMES, { name: "Tardi", role: "personalizzato", roomIds: [id] }, auth)).statusCode).toBe(400);
    expect((await send("PUT", `${GAMES}/${g}`, auth, { name: "Solo il nome", role: "personalizzato", roomIds: [id] })).statusCode).toBe(200);
    expect((await send("PUT", `${GAMES}/${g}`, auth, { name: "Altra", role: "personalizzato", roomIds: [v2.id] })).statusCode).toBe(400);
    expect((await get(app, `${playing.play}/rooms/${id}`)).json().puzzles).toEqual(opened);
    await solveRoom(app, playing.play, id);
    await consentAndStart(app, waiting.play);
    await solveRoom(app, waiting.play, id);
  });
});

it("stanze nei giochi composti: versione vecchia, archiviata, mai quelle altrui, una query sola", async () => {
  const id = await newRoom();
  const gone = await newRoom({ ...DRAFT, title: "Da archiviare" });
  const el = roleRoomIds("elettricista")[0]!;
  const body = { name: "Con stanze", role: "elettricista", roomIds: [id, el, gone] };
  const created = await post(app, GAMES, body, auth);
  const mine = { id, title: "Magazzino", timeSec: 600, custom: true };
  const ours = { id: el, title: "Apprendista", timeSec: 360 };
  const third = { id: gone, title: "Da archiviare", timeSec: 600, custom: true };
  expect(created.json().rooms).toEqual([mine, ours, third]);

  const v2 = (await send("PUT", `${ROOMS}/${id}`, auth, { draft: { ...DRAFT, title: "Magazzino nuovo" } })).json().id;
  const listed = async () => (await get(app, GAMES, auth)).json().games.find((g: any) => g.id === created.json().id);
  expect((await listed()).rooms[0]).toEqual(mine); // la bozza non conta
  await publish(v2);
  await send("DELETE", `${ROOMS}/${gone}`, auth);
  const rooms = [{ ...mine, latestId: v2 }, ours, { ...third, archived: true }];
  const spy = vi.spyOn(prisma.customRoom, "findMany");
  const res = await get(app, GAMES, auth);
  expect(spy).toHaveBeenCalledTimes(2); // caricamento dell'indice e versioni, qualunque sia il numero di stanze
  spy.mockRestore();
  expect(res.json().games.length).toBeGreaterThan(1);
  expect(res.body).not.toMatch(SECRETS);
  expect((await listed()).rooms).toEqual(rooms);
  const put = await send("PUT", `${GAMES}/${created.json().id}`, auth, body);
  expect(put.json().rooms).toEqual(rooms);
  // archiviata anche la versione nuova: niente latestId
  await send("DELETE", `${ROOMS}/${v2}`, auth);
  expect((await listed()).rooms[0]).toEqual({ ...mine, archived: true });

  const foreign = await prisma.customGame.create({
    data: { companyId: (await prisma.company.findUniqueOrThrow({ where: { email: `${prefix}-beta@example.com` } })).id, name: "X", role: "elettricista", roomIds: JSON.stringify([id, el]) },
  });
  expect((await get(app, GAMES, other)).json().games.find((g: any) => g.id === foreign.id).rooms).toEqual([ours]);
});

describe("indice in memoria", () => {
  it("un'altra istanza, con l'indice vuoto, vede stanze, punteggi e nuove pubblicazioni su ogni area", async () => {
    const id = await newRoom();
    const g = await newGame([id]);
    const c = await invite(g);
    await consentAndStart(app, c.play);
    await solveRoom(app, c.play, id);
    // la partita si chiude da sola alla lettura successiva: qui serve già chiusa
    await get(app, c.play);

    vi.resetModules();
    const second = await (await import("../app.js")).buildApp({ logger: false });
    const catalog = await import("../rooms/catalog.js");
    const secondDb = (await import("../db/client.js")).prisma;
    try {
      expect(catalog.getRoom(id)).toBeUndefined();
      const d = (await get(second, `/api/candidates/${c.id}`, auth)).json(); // la prima richiesta carica l'indice
      expect(d.score).toMatchObject({ total: 300, max: 300 });
      expect(d.rooms).toMatchObject([{ id, custom: true }]);
      for (const url of ["/api/company/custom-rooms", "/api/candidate/invites", "/api/admin/overview", "/api/demo", `/api/play/${"x".repeat(32)}`]) {
        const later = await newRoom();
        const demo = url === "/api/demo";
        await second.inject({ method: demo ? "POST" : "GET", url, ...(demo ? { payload: { role: "boh" } } : {}) });
        expect(catalog.getRoom(later)?.companyId, url).toBe(companyId);
      }
    } finally {
      await second.close();
      await secondDb.$disconnect();
    }
  });

  it("se il database non risponde la richiesta fallisce, poi si riprende", async () => {
    const spy = vi.spyOn(prisma.customRoom, "findMany").mockRejectedValueOnce(new Error("database spento") as never);
    const res = await get(app, "/api/candidates", auth);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    expect([res.statusCode, res.json().error]).toEqual([500, "internal_error"]);
    expect((await get(app, "/api/candidates", auth)).statusCode).toBe(200);
  });

  it("una riga rovinata si salta, con il solo id nei log; le altre stanze funzionano", async () => {
    const good = await newRoom();
    const content = (await prisma.customRoom.findUniqueOrThrow({ where: { id: good } })).content!;
    const row = (n: number, value: string | null) => ({ id: `az-rotta${n}-${companyId}`, rootId: `rotta${n}-${companyId}`, companyId, title: "Rotta", draft: JSON.stringify(DRAFT), content: value, publishedAt: new Date() });
    const rows = [row(1, "{non json"), row(2, null), row(3, "{}"), row(4, content), row(5, JSON.stringify({ ...JSON.parse(content), puzzles: [{ id: "x" }] }))];
    await prisma.customRoom.createMany({ data: rows });
    const after = await newDraft();
    await prisma.customRoom.update({ where: { id: after.id }, data: { publishedAt: new Date(), content: content.replaceAll(good, after.id) } });
    // newDraft è passata dal server e ha già letto le righe rovinate: si guarda con un'istanza nuova
    vi.resetModules();
    const fresh = await import("../rooms/company-rooms.js");
    const catalog = await import("../rooms/catalog.js");
    const errors: object[] = [];
    await fresh.loadCompanyRooms({ error: (data) => errors.push(data) });
    await fresh.loadCompanyRooms({ error: (data) => errors.push(data) }); // si segnala una volta sola
    await (await import("../db/client.js")).prisma.$disconnect();
    const mine = errors.filter((e: any) => e.customRoomId.endsWith(companyId));
    expect(mine).toHaveLength(5);
    expect(mine).toEqual(expect.arrayContaining(rows.map((r) => ({ customRoomId: r.id }))));
    for (const r of rows) expect(catalog.getRoom(r.id)).toBeUndefined();
    expect(catalog.getRoom(after.id)).toBeDefined();

    expect((await post(app, GAMES, { name: "Rotto", role: "personalizzato", roomIds: [rows[0]!.id] }, auth)).statusCode).toBe(400);
    expect((await get(app, ROOMS, auth)).statusCode).toBe(200);
    expect(getRoom(rows[0]!.id)).toBeUndefined();
    await loadCompanyRooms({ error: () => {} });
    expect(correctAnswer(`${after.id}-p1`)).toEqual({ value: 98765 });
  });
});
