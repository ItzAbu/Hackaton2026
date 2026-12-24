// Demo pubblica: token valido per il gioco, ruoli, errori
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../auth/password.js";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { getRoom, roleRoomIds } from "../rooms/catalog.js";
import { gameResult } from "../services/results.js";
import { consentAndStart, createCandidate, get, post, registerCompany, solveRoom, wrongAnswer } from "./test-helpers.js";

const demoEmail = `test-demo-${Date.now()}@example.com`;
const original = config.demoCompanyEmail;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  await prisma.company.create({ data: { name: "Demo Srl", email: demoEmail, passwordHash: await hashPassword("una-password-lunga") } });
  config.demoCompanyEmail = demoEmail;
});

afterAll(async () => {
  config.demoCompanyEmail = original;
  await prisma.company.deleteMany({ where: { email: demoEmail } });
  await app.close();
  await prisma.$disconnect();
});

describe("POST /api/demo", () => {
  it("201 con token che funziona in GET /api/play/:token", async () => {
    const res = await post(app, "/api/demo", {});
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe("sviluppatore");
    const play = await get(app, `/api/play/${res.json().token}`);
    expect(play.statusCode).toBe(200);
    expect(play.json().status).toBe("invited");
    expect(play.json().companyName).toBe("SkillEscape");
  });

  it("ruolo elettricista", async () => {
    const res = await post(app, "/api/demo", { role: "elettricista" });
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe("elettricista");
  });

  it("ruolo non valido: 400", async () => {
    const res = await post(app, "/api/demo", { role: "pirata" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
  });

  it("azienda demo mancante: si crea da sola", async () => {
    const email = `test-demo-host-${Date.now()}@example.com`;
    config.demoCompanyEmail = email;
    const res = await post(app, "/api/demo", {});
    config.demoCompanyEmail = demoEmail;
    expect(res.statusCode).toBe(201);
    expect(await prisma.company.count({ where: { email } })).toBe(1);
    await prisma.company.deleteMany({ where: { email } });
  });
});

describe("tetto delle demo", () => {
  it("al tetto cancella solo le demo di più di 2 ore; se non ce ne sono 409", async () => {
    const real = await registerCompany(app, `test-demo-real-${Date.now()}@example.com`);
    await createCandidate(app, real, "Vera Prova", "furbo@demo.invalid");
    const demo = await prisma.company.findUniqueOrThrow({ where: { email: demoEmail } });
    const realId = (await prisma.candidate.findFirstOrThrow({ where: { email: "furbo@demo.invalid" } })).companyId;
    const threeHoursAgo = new Date(Date.now() - 3 * 3600_000);
    await prisma.candidate.updateMany({ where: { companyId: realId }, data: { createdAt: threeHoursAgo } });
    const row = (i: string, email: string, createdAt: Date) =>
      ({ companyId: demo.id, name: "T", email, createdAt, inviteToken: `tetto-${demo.id}-${i}`, inviteExpiresAt: new Date(Date.now() + 1e9) });
    await prisma.candidate.createMany({
      data: [
        row("vero", "vero@example.com", threeHoursAgo),
        row("recente", "recente@demo.invalid", new Date(Date.now() - 3600_000)),
        ...Array.from({ length: 500 }, (_, i) => row(`${i}`, `vecchia-${i}@demo.invalid`, threeHoursAgo)),
      ],
    });

    expect((await post(app, "/api/demo", {})).statusCode).toBe(201);
    expect(await prisma.candidate.count({ where: { companyId: demo.id, email: { startsWith: "vecchia-" } } })).toBe(0);
    expect(await prisma.candidate.count({ where: { companyId: demo.id, email: { in: ["vero@example.com", "recente@demo.invalid"] } } })).toBe(2);
    expect(await prisma.candidate.count({ where: { companyId: realId } })).toBe(1);

    await prisma.candidate.createMany({ data: Array.from({ length: 500 }, (_, i) => row(`n${i}`, `nuova-${i}@demo.invalid`, new Date())) });
    expect((await post(app, "/api/demo", {})).statusCode).toBe(409);
    await prisma.candidate.deleteMany({ where: { companyId: demo.id } });
    await prisma.company.delete({ where: { id: realId } });
  });
});

describe("partita demo", () => {
  for (const role of ["sviluppatore", "elettricista"]) {
    it(`${role}: due stanze di prova fino a fine partita e report`, async () => {
      // gli inviti demo di questo file stanno sull'azienda di prova indicata in config
      const token = (await post(app, "/api/demo", { role })).json().token as string;
      const play = `/api/play/${token}`;
      const expected = roleRoomIds(`demo-${role}`);
      const info = (await get(app, play)).json();
      expect(info.role.id).toBe(role);
      expect(info.rooms.map((r: { id: string }) => r.id)).toEqual(expected);
      await consentAndStart(app, play, "go");
      for (const id of expected) {
        const { room } = await solveRoom(app, play, id, "go");
        expect(room.role).toBe(role);
        expect(JSON.stringify(room)).not.toMatch(/"(solution|accepted|hints|variants)"/);
      }
      expect((await get(app, play)).json().status).toBe("finished");
      const end = await post(app, `${play}/finish`);
      expect(end.json()).toMatchObject({ roomsSolved: 2, roomsTotal: 2, solvedCount: 6, totalPuzzles: 6 });
      const session = await prisma.session.findFirst({ where: { candidate: { inviteToken: token } }, include: { rooms: true, puzzles: true } });
      expect(gameResult(session!, session!.rooms, session!.puzzles)).toMatchObject({ total: 600, max: 600, solvedCount: 6, levelReached: 2 });
    });
  }

  it("invito vero: stanze vere, anche con un'email @demo.invalid in un'altra azienda", async () => {
    const auth = await registerCompany(app, `test-demo-real-${Date.now()}@example.com`);
    for (const email of ["vero@example.com", "furbo@demo.invalid"]) {
      const { play } = await createCandidate(app, auth, "Vera Prova", email);
      await consentAndStart(app, play);
      const info = (await get(app, play)).json();
      expect(info.rooms.map((r: { id: string }) => r.id)).toEqual(roleRoomIds("sviluppatore"));
      const room = (await get(app, `${play}/rooms/stagista`)).json();
      expect(room.puzzles.every((p: { id: string }) => !p.id.startsWith("demo-"))).toBe(true);
    }
    await prisma.company.deleteMany({ where: { email: { startsWith: "test-demo-real-" } } });
  });
});

describe("report di fine demo", () => {
  /** Tutti i testi di un enigma: titolo, domanda, opzioni, soluzioni, aiuti. */
  const texts = (v: unknown): string[] =>
    typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(texts) : [];

  it("404 finché la demo non è conclusa, poi gli stessi numeri del dettaglio e nessun testo degli enigmi", async () => {
    for (const role of ["sviluppatore", "elettricista"]) {
      const play = `/api/play/${(await post(app, "/api/demo", { role })).json().token}`;
      const report = () => get(app, `${play}/report`);
      expect((await report()).statusCode).toBe(404);
      const sessionId = await consentAndStart(app, play);
      const [first, second] = roleRoomIds(`demo-${role}`) as [string, string];
      const puzzleId = (await get(app, `${play}/rooms/${first}`)).json().puzzles[0].id;
      expect((await post(app, `${play}/rooms/${first}/hint`, { puzzleId })).statusCode).toBe(200);
      expect((await post(app, `${play}/rooms/${first}/answers`, { puzzleId, answer: wrongAnswer(puzzleId) })).statusCode).toBe(200);
      await prisma.puzzleState.updateMany({ where: { sessionId }, data: { lastAnswerAt: null } });
      await solveRoom(app, play, first);
      expect((await report()).statusCode).toBe(404);
      await post(app, `${play}/finish`);

      const res = await report();
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(Object.keys(body).sort()).toEqual(["durationSec", "puzzles", "role", "rooms", "score", "timeLimitSec"]);
      expect(body).toMatchObject({ role, durationSec: expect.any(Number), timeLimitSec: expect.any(Number) });
      const session = await prisma.session.findUniqueOrThrow({ where: { id: sessionId }, include: { rooms: true, puzzles: true } });
      const { total, max, bySkill, rooms } = gameResult(session, session.rooms, session.puzzles);
      expect(body.score).toEqual({ total, max, bySkill });
      expect(total).toBeLessThan(300);
      expect(body.rooms).toEqual(rooms);
      expect(body.rooms.map((r: any) => [r.id, r.status])).toEqual([[first, "solved"], [second, "available"]]);
      expect(body.puzzles).toHaveLength(3);
      for (const p of body.puzzles) {
        expect(p).toEqual({ puzzleId: p.puzzleId, roomId: first, solvedAt: expect.any(String), points: expect.any(Number), maxPoints: 100 });
      }
      const secret = [first, second].flatMap((id) => getRoom(id)!.puzzles).flatMap(({ id: _, skill: _s, type: _t, ...p }) => texts(p));
      // I pezzi corti (id delle opzioni) comparirebbero per caso: a quelli pensa l'elenco esatto dei campi qui sopra
      const long = secret.filter((t) => t.trim().length >= 6);
      expect(long.length).toBeGreaterThan(20);
      expect(long.filter((t) => res.body.includes(t) || res.body.includes(JSON.stringify(t).slice(1, -1)))).toEqual([]);
    }
  });

  it("404 per ogni altra partita, anche conclusa: invito vero, @demo.invalid di un'altra azienda, email vera dell'azienda della demo", async () => {
    const auth = await registerCompany(app, `test-demo-real-${Date.now()}@example.com`);
    const plays = [
      (await createCandidate(app, auth, "Vera Prova", "vero@example.com")).play,
      (await createCandidate(app, auth, "Vera Prova", "furbo@demo.invalid")).play,
    ];
    const token = (await post(app, "/api/demo", {})).json().token;
    await prisma.candidate.update({ where: { inviteToken: token }, data: { email: "vero@example.com" } });
    plays.push(`/api/play/${token}`);
    for (const play of plays) {
      await consentAndStart(app, play);
      expect((await post(app, `${play}/finish`)).statusCode).toBe(200);
      expect((await get(app, `${play}/report`)).json()).toMatchObject({ error: "not_found" });
    }
    // Anche con l'invito scaduto o inesistente: sempre 404, mai un altro errore
    const expired = (await createCandidate(app, auth)).play;
    await prisma.candidate.update({ where: { inviteToken: expired.split("/").pop()! }, data: { inviteExpiresAt: new Date(0) } });
    for (const play of [expired, "/api/play/inesistente"]) expect((await get(app, `${play}/report`)).statusCode).toBe(404);
    await prisma.company.deleteMany({ where: { email: { startsWith: "test-demo-real-" } } });
  });
});
