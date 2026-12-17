// Casi limite del candidato (contratto v2) e del login.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { getHints } from "../rooms/catalog.js";
import { correctAnswer, createCandidate, get, post, registerCompany, wrongAnswer } from "./test-helpers.js";

const suffix = `${Date.now()}`;
const email = `test-edge-${suffix}@example.com`;
const email2 = `test-edge-${suffix}-b@example.com`;
const password = "una-password-lunga";
let app: Awaited<ReturnType<typeof buildApp>>;
let play = "";
let ids: string[] = [];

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
    const auth = await registerCompany(app, email, "Test Edge Srl");
    ({ play } = await createCandidate(app, auth, "Luca Bianchi", "luca@example.com"));
    const info = await get(app, play);
    expect((await post(app, `${play}/consent`, { accepted: true, version: info.json().consent.version })).statusCode).toBe(204);
  });

  it("events con consenso ma partita non avviata: 409", async () => {
    const res = await post(app, `${play}/events`, { sessionId: "qualsiasi", events: [{ id: "e1", t: 1, type: "room_enter" }] });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("GET room prima di start: 409", async () => {
    const res = await get(app, `${play}/rooms/stagista`);
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("dopo start: stanza inesistente 404, dev-1 non giocabile 404, bloccata 409", async () => {
    expect((await post(app, `${play}/start`, { language: "javascript" })).statusCode).toBe(200);
    expect((await get(app, `${play}/rooms/altra-stanza`)).statusCode).toBe(404);
    expect((await get(app, `${play}/rooms/dev-1`)).statusCode).toBe(404);
    const locked = await post(app, `${play}/rooms/mid-dev/hint`, { puzzleId: "x" });
    expect(locked.statusCode).toBe(409);
    expect(locked.json().error).toBe("room_locked");
  });

  it("pausa e risposte su stanza non ancora aperta: 409", async () => {
    expect((await post(app, `${play}/rooms/stagista/pause`)).statusCode).toBe(409);
    expect((await post(app, `${play}/rooms/stagista/answers`, { puzzleId: "x", answer: {} })).statusCode).toBe(409);
    const room = await get(app, `${play}/rooms/stagista`);
    expect(room.statusCode).toBe(200);
    ids = room.json().puzzles.map((p: any) => p.id);
  });

  it("aiuti finiti: 409", async () => {
    const url = `${play}/rooms/stagista/hint`;
    const n = getHints(ids[0]!).length;
    for (let i = 0; i < n; i++) expect((await post(app, url, { puzzleId: ids[0] })).statusCode).toBe(200);
    const extra = await post(app, url, { puzzleId: ids[0] });
    expect(extra.statusCode).toBe(409);
    expect(extra.json().error).toBe("conflict");
  });

  it("risposta a enigma già risolto: 409 (risposte nel linguaggio scelto)", async () => {
    const url = `${play}/rooms/stagista/answers`;
    const ok = await post(app, url, { puzzleId: ids[1], answer: correctAnswer(ids[1]!, "javascript") });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().puzzleSolved).toBe(true);
    const again = await post(app, url, { puzzleId: ids[1], answer: correctAnswer(ids[1]!, "javascript") });
    expect(again.statusCode).toBe(409);
    expect(again.json().error).toBe("conflict");
  });

  it("due risposte in parallelo allo stesso enigma: ne conta una sola, l'altra 429", async () => {
    const url = `${play}/rooms/stagista/answers`;
    const id = ids[2]!;
    const [r1, r2] = await Promise.all([
      post(app, url, { puzzleId: id, answer: wrongAnswer(id) }),
      post(app, url, { puzzleId: id, answer: wrongAnswer(id) }),
    ]);
    expect([r1.statusCode, r2.statusCode].sort()).toEqual([200, 429]);
    const ok = r1.statusCode === 200 ? r1 : r2;
    expect(ok.json().attempts).toBe(1);
    const sessionRow = await prisma.session.findFirst({ where: { candidate: { inviteToken: play.split("/play/")[1] } } });
    const state = await prisma.puzzleState.findFirst({ where: { sessionId: sessionRow!.id, puzzleId: id } });
    expect(state!.attempts).toBe(1);
    expect(await prisma.answer.count({ where: { sessionId: sessionRow!.id, puzzleId: id } })).toBe(1);
  });

  it("codice libero oltre 200 righe: 400", async () => {
    const long = { code: Array.from({ length: 201 }, () => "x") };
    const codeFix = ids.find((id) => (correctAnswer(id, "javascript") as any).code);
    if (!codeFix) return; // nessun enigma a codice libero estratto in questa stanza
    await new Promise((r) => setTimeout(r, 1100));
    expect((await post(app, `${play}/rooms/stagista/answers`, { puzzleId: codeFix, answer: long })).statusCode).toBe(400);
  });

  it("token con formato non valido: 404", async () => {
    const res = await get(app, "/api/play/token$non-valido!");
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe("not_found");
  });

  it("login errato 6 volte: 429 con retry-after, altra email ancora ok", async () => {
    // Email mai usata: il login di registerCompany(email) conta nello stesso limite (5/minuto per email)
    const wrongEmail = `test-edge-${suffix}-c@example.com`;
    await registerCompany(app, email2, "Test Edge Due");
    let last: any;
    for (let i = 0; i < 6; i++) {
      last = await post(app, "/api/auth/login", { email: wrongEmail, password: "password-sbagliata" });
      if (i < 5) expect(last.statusCode).toBe(401);
    }
    expect(last.statusCode).toBe(429);
    expect(last.headers["retry-after"]).toBeDefined();
    expect((await post(app, "/api/auth/login", { email: email2, password })).statusCode).toBe(200);
  });
});
