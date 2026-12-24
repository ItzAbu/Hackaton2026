// Flusso completo del candidato (contratto v2): 5 stanze sbloccate in ordine, linguaggio, fine partita.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { newInviteToken } from "../auth/invite.js";
import { prisma } from "../db/client.js";
import { ROLE_ROOM_IDS, getHints, getRoom, roleRoomIds } from "../rooms/catalog.js";
import { correctAnswer, createCandidate, get, post, registerCompany, solveRoom, wrongAnswer } from "./test-helpers.js";

const suffix = `${Date.now()}`;
const email = `test-play-${suffix}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let candidateId = "";
let play = "";
let version = "";
let firstIds: string[] = [];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TOTAL = ROLE_ROOM_IDS.reduce((n, id) => n + getRoom(id)!.pick!, 0);

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-play-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("flusso candidato v2", () => {
  it("register, candidato e GET play con 5 stanze e linguaggi", async () => {
    auth = await registerCompany(app, email);
    ({ id: candidateId, play } = await createCandidate(app, auth));
    const res = await get(app, play);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b.status).toBe("invited");
    expect(b.candidateName).toBe("Giulia Rossi");
    expect(b.rooms.map((r: any) => r.id)).toEqual(ROLE_ROOM_IDS);
    expect(b.rooms.map((r: any) => r.status)).toEqual(["available", "locked", "locked", "locked", "locked"]);
    expect(b.rooms[0]).toMatchObject({ level: 1, layout: "reception", timeLimitSec: 360, puzzleCount: 3 });
    expect(b.languages).toHaveLength(15);
    expect(b.session).toBeUndefined();
    version = b.consent.version;
  });

  it("start senza consenso 403", async () => {
    const res = await post(app, `${play}/start`, { language: "python" });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe("consent_required");
  });

  it("consenso: validazione e ripetizione", async () => {
    expect((await post(app, `${play}/consent`, { accepted: false, version })).statusCode).toBe(400);
    expect((await post(app, `${play}/consent`, { accepted: true, version: "x" })).statusCode).toBe(400);
    expect((await post(app, `${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
    expect((await post(app, `${play}/consent`, { accepted: true, version })).statusCode).toBe(204);
  });

  it("start: linguaggio non valido 400, poi avvio e ripresa con la stessa sessione", async () => {
    const bad = await post(app, `${play}/start`, { language: "cobol" });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error).toBe("validation_error");
    expect((await post(app, `${play}/start`)).statusCode).toBe(400);
    const res = await post(app, `${play}/start`, { language: "python" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ currentRoomId: "stagista" });
    expect(Object.keys(res.json()).sort()).toEqual(["currentRoomId", "sessionId", "startedAt"]);
    const again = await post(app, `${play}/start`, { language: "java" });
    expect(again.json()).toEqual(res.json());
    expect((await post(app, `${play}/consent`, { accepted: true, version })).statusCode).toBe(409);
    const info = (await get(app, play)).json();
    expect(info.status).toBe("playing");
    expect(info.session).toEqual({ sessionId: res.json().sessionId, currentRoomId: "stagista", language: "python" });
  });

  it("stanza bloccata 409 room_locked, inesistente 404", async () => {
    const locked = await get(app, `${play}/rooms/junior-dev`);
    expect(locked.statusCode).toBe(409);
    expect(locked.json().error).toBe("room_locked");
    expect((await get(app, `${play}/rooms/altra`)).statusCode).toBe(404);
  });

  it("GET stanza: enigmi estratti, stabili, senza soluzioni né aiuti", async () => {
    const res = await get(app, `${play}/rooms/stagista`);
    expect(res.statusCode).toBe(200);
    const b = res.json();
    expect(b).toMatchObject({ id: "stagista", level: 1, timeLimitSec: 360, paused: false, pauseLeftSec: 300 });
    expect(b.remainingSec).toBeGreaterThan(350);
    expect(b.puzzles).toHaveLength(3);
    firstIds = b.puzzles.map((p: any) => p.id);
    const json = JSON.stringify(b);
    expect(json).not.toContain("solution");
    expect(json).not.toContain("accepted");
    expect(json).not.toContain("expectedSec");
    expect(json).not.toContain("slot");
    for (const id of firstIds) for (const h of getHints(id)) expect(json).not.toContain(h);
    for (const p of b.puzzles) if (p.data.code && p.data.language) expect(p.data.language).toBe("python");
    const again = (await get(app, `${play}/rooms/stagista`)).json();
    expect(again.puzzles.map((p: any) => p.id)).toEqual(firstIds);
  });

  it("risposte: sbagliata, troppo veloce 429, formato errato 400, enigma di altra stanza 404, giusta", async () => {
    const url = `${play}/rooms/stagista/answers`;
    const id = firstIds[0]!;
    const bad = await post(app, url, { puzzleId: id, answer: wrongAnswer(id) });
    expect(bad.statusCode).toBe(200);
    expect(bad.json()).toEqual({
      correct: false, attempts: 1, puzzleSolved: false, solvedCount: 0, totalPuzzles: 3, roomSolved: false, nextRoomId: null,
    });
    expect((await post(app, url, { puzzleId: id, answer: correctAnswer(id) })).statusCode).toBe(429);
    expect((await post(app, url, { puzzleId: id, answer: { foo: 1 } })).statusCode).toBe(400);
    const other = getRoom("junior-dev")!.puzzles[0]!.id;
    expect((await post(app, url, { puzzleId: other, answer: correctAnswer(other) })).statusCode).toBe(404);
    await wait(1100);
    const ok = await post(app, url, { puzzleId: id, answer: correctAnswer(id) });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ correct: true, attempts: 2, puzzleSolved: true, solvedCount: 1, roomSolved: false });
    expect(JSON.stringify(ok.json())).not.toContain("score");
    expect((await post(app, url, { puzzleId: id, answer: correctAnswer(id) })).statusCode).toBe(409);
  });

  it("aiuto dal catalogo del server", async () => {
    const id = firstIds[1]!;
    const res = await post(app, `${play}/rooms/stagista/hint`, { puzzleId: id });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ hint: getHints(id)[0], hintNumber: 1, hintsLeft: getHints(id).length - 1 });
  });

  it("stanza risolta: si sblocca la successiva, la risolta è 410 room_closed", async () => {
    const { last } = await solveRoom(app, play, "stagista");
    expect(last).toMatchObject({ roomSolved: true, nextRoomId: "junior-dev", solvedCount: 3, totalPuzzles: 3 });
    const closed = await get(app, `${play}/rooms/stagista`);
    expect(closed.statusCode).toBe(410);
    expect(closed.json().error).toBe("room_closed");
    const info = (await get(app, play)).json();
    expect(info.rooms.map((r: any) => r.status)).toEqual(["solved", "available", "locked", "locked", "locked"]);
    expect(info.session.currentRoomId).toBe("junior-dev");
  });

  it("partita completa: tutte le stanze, l'ultima chiude la partita", async () => {
    for (const id of ROLE_ROOM_IDS.slice(1)) {
      const { last } = await solveRoom(app, play, id);
      expect(last.roomSolved).toBe(true);
      expect(last.nextRoomId).toBe(id === "tech-lead" ? null : ROLE_ROOM_IDS[ROLE_ROOM_IDS.indexOf(id) + 1]);
    }
    const info = (await get(app, play)).json();
    expect(info.status).toBe("finished");
    expect(info.session).toBeUndefined();
    expect(info.rooms.every((r: any) => r.status === "solved")).toBe(true);
    const after = await post(app, `${play}/rooms/tech-lead/answers`, { puzzleId: "x", answer: { optionId: "a" } });
    expect(after.statusCode).toBe(410);
    expect(after.json().error).toBe("session_closed");
  });

  it("finish nella forma v2, senza punteggio", async () => {
    const res = await post(app, `${play}/finish`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ roomsSolved: 5, roomsTotal: 5, solvedCount: TOTAL, totalPuzzles: TOTAL });
    expect(JSON.stringify(res.json())).not.toContain("score");
    expect(res.json().message).toContain("Giulia");
    expect(res.json().message).toContain("riceve il risultato e decide una persona.");
    expect(res.json().message).not.toContain("contatter");
    expect((await post(app, `${play}/finish`)).statusCode).toBe(200);
  });

  it("lista candidati con punteggio sugli enigmi estratti e livello raggiunto", async () => {
    const res = await get(app, "/api/candidates", auth);
    expect(res.statusCode).toBe(200);
    const c = res.json().candidates.find((x: any) => x.id === candidateId);
    expect(c.status).toBe("finished");
    expect(c.solvedCount).toBe(TOTAL);
    expect(c.totalPuzzles).toBe(TOTAL);
    expect(c.levelReached).toBe(5);
    expect(c.score.max).toBe(100 * TOTAL);
    expect(c.score.total).toBeGreaterThan(0);
    expect(c.score.total).toBeLessThan(c.score.max);
  });

  it("delete e link non più valido", async () => {
    const res = await app.inject({ method: "DELETE", url: `/api/candidates/${candidateId}`, headers: auth });
    expect(res.statusCode).toBe(204);
    expect((await app.inject({ method: "DELETE", url: `/api/candidates/${candidateId}`, headers: auth })).statusCode).toBe(404);
    const gone = await get(app, play);
    expect(gone.statusCode).toBe(410);
    expect(gone.json().error).toBe("invite_expired");
    expect((await get(app, "/api/play/token-mai-esistito")).statusCode).toBe(404);
  });
});

describe("ruolo elettricista", () => {
  it("ruolo non valido 400; flusso completo senza linguaggio", async () => {
    const bad = await post(app, "/api/candidates", { name: "Luca Neri", email: "luca@example.com", role: "cuoco" }, auth);
    expect(bad.statusCode).toBe(400);
    const created = await post(app, "/api/candidates", { name: "Luca Neri", email: "luca@example.com", role: "elettricista" }, auth);
    expect(created.statusCode).toBe(201);
    expect(created.json().role).toBe("elettricista");
    const url = "/api/play/" + created.json().inviteUrl.split("/play/")[1];

    const b = (await get(app, url)).json();
    expect(b.role).toEqual({ id: "elettricista", title: "Elettricista", usesLanguages: false });
    expect(b.languages).toEqual([]);
    expect(b.rooms[0]).toMatchObject({ id: "el-apprendista", status: "available" });

    expect((await post(app, `${url}/consent`, { accepted: true, version: b.consent.version })).statusCode).toBe(204);
    const start = await post(app, `${url}/start`, {});
    expect(start.statusCode).toBe(200);
    expect(start.json().currentRoomId).toBe("el-apprendista");
    expect((await get(app, url)).json().session.language).toBeUndefined();

    const { room, last } = await solveRoom(app, url, "el-apprendista");
    expect(room.puzzles.length).toBeGreaterThan(0);
    expect(last).toMatchObject({ roomSolved: true, nextRoomId: "el-aiuto" });

    const list = (await get(app, "/api/candidates", auth)).json().candidates;
    expect(list.find((c: any) => c.id === created.json().id).role).toBe("elettricista");
  });
});

describe("ruolo contabile (non ancora disponibile)", () => {
  it("escluso da inviti, demo e catalogo aziende", async () => {
    const invite = await post(app, "/api/candidates", { name: "Ada Conti", email: "ada@example.com", role: "contabile" }, auth);
    expect(invite.statusCode).toBe(400);
    expect((await post(app, "/api/demo", { role: "contabile" })).statusCode).toBe(400);
    expect((await get(app, "/api/company/games", auth)).json().games.map((g: any) => g.id)).not.toContain("contabile");
    expect((await get(app, "/api/company/games/contabile", auth)).statusCode).toBe(404);
  });

  it("una partita già creata si gioca fino in fondo, senza linguaggio", async () => {
    const { id: companyId } = await prisma.company.findFirstOrThrow({ where: { email } });
    const token = newInviteToken();
    await prisma.candidate.create({
      data: { companyId, name: "Ada Conti", email: "ada@example.com", role: "contabile", inviteToken: token, inviteExpiresAt: new Date(Date.now() + 3600_000) },
    });
    const url = `/api/play/${token}`;
    const b = (await get(app, url)).json();
    expect(b.role).toEqual({ id: "contabile", title: "Contabile", usesLanguages: false });
    expect(b.languages).toEqual([]);
    expect((await post(app, `${url}/consent`, { accepted: true, version: b.consent.version })).statusCode).toBe(204);
    expect((await post(app, `${url}/start`, {})).json().currentRoomId).toBe("co-addetto");
    const ids = roleRoomIds("contabile");
    for (const [i, id] of ids.entries()) {
      const { last } = await solveRoom(app, url, id);
      expect(last).toMatchObject({ roomSolved: true, nextRoomId: ids[i + 1] ?? null });
    }
    expect((await post(app, `${url}/finish`)).json()).toMatchObject({ roomsSolved: 5, roomsTotal: 5, solvedCount: 18, totalPuzzles: 18 });
  });
});
