// Tempo per stanza, pausa (budget 300 s) e scadenza della partita. Il tempo si sposta modificando le date nel DB.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { ROLE_ROOM_IDS } from "../rooms/catalog.js";
import { GAME_MAX_SEC } from "../services/game.js";
import { consentAndStart, correctAnswer, createCandidate, get, post, registerCompany } from "./test-helpers.js";

const suffix = `${Date.now()}`;
const email = `test-timeout-${suffix}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};
let candidateId = "";
let play = "";
let sessionId = "";
let ids: string[] = [];

const ago = (sec: number) => new Date(Date.now() - sec * 1000);
const roomRow = (roomId: string) => prisma.roomState.findFirstOrThrow({ where: { sessionId, roomId } });
/** Sposta indietro l'apertura della stanza (come se fossero passati `sec` secondi in più). */
async function shiftRoom(roomId: string, sec: number) {
  const r = await roomRow(roomId);
  await prisma.roomState.update({ where: { id: r.id }, data: { startedAt: new Date(r.startedAt!.getTime() - sec * 1000) } });
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, email, "Test Timeout Srl");
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-timeout-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("pausa", () => {
  it("preparazione: avvio e apertura della prima stanza", async () => {
    ({ id: candidateId, play } = await createCandidate(app, auth, "Sara Verdi", "sara@example.com"));
    sessionId = await consentAndStart(app, play);
    const room = await get(app, `${play}/rooms/stagista`);
    expect(room.statusCode).toBe(200);
    ids = room.json().puzzles.map((p: any) => p.id);
  });

  it("pausa: 200, poi già in pausa 409, risposte e aiuti 409", async () => {
    const res = await post(app, `${play}/rooms/stagista/pause`);
    expect(res.statusCode).toBe(200);
    expect(res.json().pauseLeftSec).toBe(300);
    expect(res.json().remainingSec).toBeGreaterThan(350);
    expect((await post(app, `${play}/rooms/stagista/pause`)).statusCode).toBe(409);
    const ans = await post(app, `${play}/rooms/stagista/answers`, { puzzleId: ids[0], answer: correctAnswer(ids[0]!) });
    expect(ans.statusCode).toBe(409);
    expect(ans.json()).toMatchObject({ error: "conflict", message: "Partita in pausa" });
    expect((await post(app, `${play}/rooms/stagista/hint`, { puzzleId: ids[0] })).statusCode).toBe(409);
    expect((await get(app, `${play}/rooms/stagista`)).json().paused).toBe(true);
  });

  it("durante la pausa il cronometro della stanza è fermo", async () => {
    // 60 s passati in pausa: stanza aperta 60 s prima, pausa iniziata 60 s prima
    await shiftRoom("stagista", 60);
    await prisma.session.update({ where: { id: sessionId }, data: { pausedAt: ago(60) } });
    const room = (await get(app, `${play}/rooms/stagista`)).json();
    expect(room.paused).toBe(true);
    expect(room.remainingSec).toBeGreaterThanOrEqual(358);
    expect(room.pauseLeftSec).toBeGreaterThanOrEqual(239);
    expect(room.pauseLeftSec).toBeLessThanOrEqual(241);
  });

  it("ripresa: 200, poi non in pausa 409; pausa conteggiata", async () => {
    const res = await post(app, `${play}/rooms/stagista/resume`);
    expect(res.statusCode).toBe(200);
    expect(res.json().pauseLeftSec).toBeGreaterThanOrEqual(239);
    expect(res.json().remainingSec).toBeGreaterThanOrEqual(358);
    expect((await post(app, `${play}/rooms/stagista/resume`)).statusCode).toBe(409);
    const s = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(s.pausedAt).toBeNull();
    expect(s.pauseCount).toBe(1);
    expect(s.pauseUsedSec).toBeGreaterThanOrEqual(59);
  });

  it("budget di pausa esaurito: ripresa automatica e nuova pausa 409", async () => {
    expect((await post(app, `${play}/rooms/stagista/pause`)).statusCode).toBe(200);
    // pausa iniziata 400 s fa: il budget (240 s rimasti) finisce, poi il cronometro riparte
    await shiftRoom("stagista", 400);
    await prisma.session.update({ where: { id: sessionId }, data: { pausedAt: ago(400) } });
    const room = (await get(app, `${play}/rooms/stagista`)).json();
    expect(room.paused).toBe(false);
    expect(room.pauseLeftSec).toBe(0);
    // aperta da ~460 s, di cui 300 in pausa: restano ~200 s
    expect(room.remainingSec).toBeGreaterThan(190);
    expect(room.remainingSec).toBeLessThan(210);
    const again = await post(app, `${play}/rooms/stagista/pause`);
    expect(again.statusCode).toBe(409);
    expect(again.json().message).toBe("Pausa esaurita");
  });
});

describe("tempo scaduto", () => {
  it("stanza scaduta: 410 room_closed e sblocco della successiva", async () => {
    await shiftRoom("stagista", 400);
    const res = await get(app, `${play}/rooms/stagista`);
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("room_closed");
    const info = (await get(app, play)).json();
    expect(info.rooms.map((r: any) => r.status)).toEqual(["timeout", "available", "locked", "locked", "locked"]);
    expect(info.session.currentRoomId).toBe("junior-dev");
    expect((await roomRow("stagista")).finishedAt).not.toBeNull();
  });

  it("partita oltre il tempo massimo (stanze + pausa): 410 session_closed, stato expired", async () => {
    await prisma.session.update({ where: { id: sessionId }, data: { startedAt: ago(GAME_MAX_SEC + 120) } });
    const res = await get(app, `${play}/rooms/junior-dev`);
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("session_closed");
    const list = await get(app, "/api/candidates", auth);
    expect(list.json().candidates.find((x: any) => x.id === candidateId).status).toBe("expired");
  });

  it("POST events: 410 session_closed", async () => {
    const res = await post(app, `${play}/events`, { sessionId, events: [{ id: "e1", t: 1, type: "room_enter" }] });
    expect(res.statusCode).toBe(410);
    expect(res.json().error).toBe("session_closed");
  });

  it("POST finish: 200 con riepilogo senza punteggio", async () => {
    const res = await post(app, `${play}/finish`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ roomsSolved: 0, roomsTotal: 5, solvedCount: 0 });
    expect(JSON.stringify(res.json())).not.toContain("score");
  });

  it("tutte le stanze scadute: partita chiusa per tempo", async () => {
    ({ id: candidateId, play } = await createCandidate(app, auth, "Marco Neri", "marco@example.com"));
    sessionId = await consentAndStart(app, play, "go");
    for (const id of ROLE_ROOM_IDS) {
      expect((await get(app, `${play}/rooms/${id}`)).statusCode).toBe(200);
      await shiftRoom(id, 1000);
    }
    const info = (await get(app, play)).json();
    expect(info.status).toBe("expired");
    expect(info.rooms.every((r: any) => r.status === "timeout")).toBe(true);
    const s = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(s.endReason).toBe("timeout");
    expect(s.finishedAt).not.toBeNull();
  });
});
