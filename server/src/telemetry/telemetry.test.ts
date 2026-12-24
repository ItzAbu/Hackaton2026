import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { getRoom, roleRoomIds } from "../rooms/catalog.js";
import { CONSENT_VERSION, coversV3Data } from "../services/consent.js";
import { MAX_EVENTS_PER_SESSION, ingestEvents } from "./ingest.js";
import { purgeExpired } from "./retention.js";
import { PASTE_FIELDS, validateEvent } from "./schema.js";
import { buildMetrics, buildPuzzleStats, buildTimeline, deviceFromEvents, leftFullscreen, modeUsage, type EventLike } from "./stats.js";

const ev = (type: string, data: unknown, extra: Record<string, unknown> = {}) => ({
  id: randomUUID(),
  t: 1000,
  type,
  ...extra,
  ...(data === undefined ? {} : { data }),
});

describe("validateEvent", () => {
  const examples: [string, unknown, Record<string, unknown>?][] = [
    ["room_enter", undefined],
    ["room_exit", { reason: "exit" }],
    ["object_interact", { objectId: "rack-1", durationMs: 1200 }],
    ["puzzle_open", undefined, { puzzleId: "p1" }],
    ["puzzle_close", {}, { puzzleId: "p1" }],
    ["answer_submit", { attempt: 1, msSinceOpen: 3000, correct: true }, { puzzleId: "p1" }],
    ["answer_change", { changes: 2 }, { puzzleId: "p1" }],
    ["hint_request", { hintNumber: 1 }, { puzzleId: "p1" }],
    ["position_sample", { x: 1.5, z: -2.25 }],
    ["focus_lost", undefined],
    ["focus_gained", { msAway: 900 }],
    ["paste", { field: "numeric-text", chars: 12 }],
    ["session_meta", { device: "desktop", screenBand: "1280-1919", avgFps: 58 }],
    ["mode_change", { mode: "vr" }],
    ["first_action", { msSinceOpen: 1200 }, { puzzleId: "p1" }],
    ["fullscreen_exit", undefined],
    ["fullscreen_enter", { msAway: 900 }],
    ["tech_issue", { kind: "low_fps" }],
  ];
  it.each(examples)("accetta %s", (type, data, extra) => {
    const r = validateEvent(ev(type, data, extra));
    expect(r?.type).toBe(type);
    expect(r?.data).toBeTypeOf("object");
  });
  it("rifiuta tipo sconosciuto, campo in più, content in paste", () => {
    expect(validateEvent(ev("mouse_move", {}))).toBeNull();
    expect(validateEvent(ev("room_enter", {}, { ip: "1.2.3.4" }))).toBeNull();
    expect(validateEvent(ev("room_enter", { extra: 1 }))).toBeNull();
    expect(validateEvent(ev("paste", { field: "a", chars: 3, content: "secret" }))).toBeNull();
    expect(validateEvent(ev("position_sample", { x: 1000, z: 0 }))).toBeNull();
    expect(validateEvent("niente")).toBeNull();
  });
  it("versione 3: valori fuori elenco, campi in più e first_action senza enigma", () => {
    expect(validateEvent(ev("mode_change", { mode: "tablet" }))).toBeNull();
    expect(validateEvent(ev("mode_change", { mode: "vr", headset: "x" }))).toBeNull();
    expect(validateEvent(ev("tech_issue", { kind: "nausea" }))).toBeNull();
    expect(validateEvent(ev("fullscreen_enter", {}))).toBeNull();
    expect(validateEvent(ev("first_action", { msSinceOpen: 1 }))).toBeNull();
  });
  it("validazione legata alla stanza", () => {
    const r = getRoom("dev-1")!;
    expect(validateEvent(ev("object_interact", { objectId: "rack-1", durationMs: 5 }), r)).not.toBeNull();
    expect(validateEvent(ev("object_interact", { objectId: "boh", durationMs: 5 }), r)).toBeNull();
    expect(validateEvent(ev("puzzle_open", {}, { puzzleId: "p1", roomId: "dev-1" }), r)).not.toBeNull();
    expect(validateEvent(ev("puzzle_open", {}, { puzzleId: "p99" }), r)).toBeNull();
    expect(validateEvent(ev("room_enter", {}, { roomId: "altra" }), r)).toBeNull();
    for (const f of PASTE_FIELDS) expect(validateEvent(ev("paste", { field: f, chars: 1 }), r)).not.toBeNull();
    expect(validateEvent(ev("paste", { field: "altro", chars: 1 }), r)).toBeNull();
  });
});

const room = getRoom("dev-1")!;
const start = new Date("2026-12-17T15:00:00Z");
const session = { startedAt: start, finishedAt: new Date(start.getTime() + 600_000), timeLimitSec: 1200 };
const E = (t: number, type: string, data: Record<string, unknown> = {}, puzzleId?: string): EventLike => ({
  t,
  type,
  data,
  puzzleId,
});
const events: EventLike[] = [
  E(0, "room_enter"),
  E(1000, "puzzle_open", {}, "p1"),
  E(2000, "position_sample", { x: 3, z: -3 }),
  E(3000, "object_interact", { objectId: "rack-1", durationMs: 500 }),
  E(5000, "answer_change", { changes: 2 }, "p1"),
  E(9000, "answer_submit", { attempt: 1, msSinceOpen: 8000, correct: true }, "p1"),
  E(10000, "puzzle_close", {}, "p1"),
  E(11000, "puzzle_open", {}, "p2"),
  E(20000, "focus_lost"),
  E(25000, "focus_gained", { msAway: 5000 }),
  E(30000, "paste", { field: "numeric-text", chars: 12 }, "p2"),
  E(40000, "puzzle_open", {}, "p3"),
  E(50000, "answer_change", { changes: 1 }, "p3"),
  E(60000, "session_meta", { device: "desktop", screenBand: "1280-1919", avgFps: 58 }),
  E(600000, "room_exit", { reason: "exit" }),
];
const states = [
  { puzzleId: "p1", attempts: 1, wrongAttempts: 0, hintsUsed: 0, solvedAt: new Date(start.getTime() + 9000) },
  { puzzleId: "p2", attempts: 2, wrongAttempts: 2, hintsUsed: 1, solvedAt: new Date(start.getTime() + 38000) },
];
const answers = [
  { puzzleId: "p1", attempt: 1, correct: true, createdAt: new Date(start.getTime() + 9000) },
  { puzzleId: "p2", attempt: 1, correct: false, createdAt: new Date(start.getTime() + 30000) },
];

const hints = [{ puzzleId: "p2", hintNumber: 1, createdAt: new Date(start.getTime() + 20000) }];

function noNaN(v: unknown): void {
  if (typeof v === "number") expect(Number.isNaN(v)).toBe(false);
  else if (Array.isArray(v)) v.forEach(noNaN);
  else if (v && typeof v === "object") Object.values(v).forEach(noNaN);
}

describe("stats", () => {
  it("timeline senza dati grezzi", () => {
    const tl = buildTimeline(events, { startedAt: start, answers, hints });
    const types = tl.map((e) => e.type);
    for (const bad of ["position_sample", "object_interact", "answer_change", "session_meta", "focus_gained"])
      expect(types).not.toContain(bad);
    expect(JSON.stringify(tl)).not.toContain("field");
    expect(tl.find((e) => e.type === "focus_lost")).toMatchObject({ durationMs: 5000 });
  });
  it("timeline dal server, senza doppioni dal client", () => {
    const tl = buildTimeline([], { startedAt: start, answers, hints });
    expect(tl).toEqual([
      { t: 9000, type: "answer_submit", puzzleId: "p1", correct: true, attempt: 1 },
      { t: 20000, type: "hint_request", puzzleId: "p2", hintNumber: 1 },
      { t: 30000, type: "answer_submit", puzzleId: "p2", correct: false, attempt: 1 },
    ]);
    const withClient = buildTimeline([E(9500, "answer_submit", { attempt: 1, correct: true }, "p1")], {
      startedAt: start,
      answers: [answers[0]],
      hints: [],
    });
    expect(withClient.filter((e) => e.type === "answer_submit")).toHaveLength(1);
  });
  it("timeMs > 0 con sole risposte del server", () => {
    const s = buildPuzzleStats(room, states, answers, [], session, hints);
    expect(s[0].timeMs).toBe(0);
    expect(s[1].timeMs).toBe(18000);
    expect(s[1].activeMs).toBe(18000);
    noNaN(buildMetrics(room, states, answers, [], session, hints));
  });
  it("buildPuzzleStats", () => {
    const s = buildPuzzleStats(room, states, answers, events, session);
    expect(s).toHaveLength(5);
    expect(s[0]).toMatchObject({ solved: true, timeMs: 8000, activeMs: 9000, answerChanges: 2 });
    expect(s[2]).toMatchObject({ solved: false, timeMs: 560000, activeMs: 560000 });
    expect(s[4]).toMatchObject({ timeMs: 0, activeMs: 0, attempts: 0 });
    noNaN(s);
  });
  it("buildMetrics senza NaN, anche senza dati", () => {
    const m = buildMetrics(room, states, answers, events, session);
    expect(m.accuracy).toBe(0.5);
    expect(m.puzzleOrder).toEqual(["p1", "p2", "p3"]);
    expect(m.anomalies).toEqual({ focusLostCount: 1, focusLostMs: 5000, pasteCount: 1, pasteChars: 12, fullscreenExitCount: null, fullscreenAwayMs: null });
    expect(m.techIssues).toBeNull();
    expect(m.exploration.objectsInteracted).toBe(1);
    expect(m.exploration.areaCoverage).toBeGreaterThan(0);
    noNaN(m);
    const empty = buildMetrics(room, [], [], [], { ...session, finishedAt: null });
    expect(empty.accuracy).toBeNull();
    expect(empty.consistency).toBeNull();
    expect(empty.process).toEqual({ avgFirstActionMs: null, reopenedPuzzles: null, avgRecoveryMs: null, solvedAfterHint: null });
    noNaN(empty);
  });
  it("metriche di processo, schermo intero e problemi tecnici", () => {
    const v3 = [
      E(0, "mode_change", { mode: "desktop" }),
      E(1000, "puzzle_open", {}, "p1"),
      E(2000, "first_action", { msSinceOpen: 1000 }, "p1"),
      E(2500, "first_action", { msSinceOpen: 9999 }, "p1"), // seconda nella stessa apertura: ignorata
      E(3000, "puzzle_close", {}, "p1"),
      E(4000, "puzzle_open", {}, "p1"),
      E(7000, "first_action", { msSinceOpen: 3000 }, "p1"),
      E(8000, "puzzle_open", {}, "p2"),
      E(9000, "fullscreen_exit"),
      E(9500, "fullscreen_enter", { msAway: 500 }),
      E(10000, "tech_issue", { kind: "network" }),
    ];
    const tries = [
      { puzzleId: "p2", attempt: 1, correct: false, createdAt: new Date(start.getTime() + 10_000) },
      { puzzleId: "p1", attempt: 1, correct: true, createdAt: new Date(start.getTime() + 12_000) },
      { puzzleId: "p2", attempt: 2, correct: false, createdAt: new Date(start.getTime() + 14_000) },
      { puzzleId: "p2", attempt: 3, correct: true, createdAt: new Date(start.getTime() + 20_000) },
    ];
    const m = buildMetrics(room, states, tries, v3, session);
    // p1 risolto senza aiuti, p2 con un aiuto
    expect(m.process).toEqual({ avgFirstActionMs: 2000, reopenedPuzzles: 1, avgRecoveryMs: 5000, solvedAfterHint: 1 });
    expect(m.anomalies).toMatchObject({ fullscreenExitCount: 1, fullscreenAwayMs: 500 });
    expect(m.techIssues).toEqual({ lowFps: 0, network: 1, xrExit: 0 });
    const never = buildMetrics(room, states, tries, [E(0, "mode_change", { mode: "desktop" }), E(9, "fullscreen_exit")], session);
    expect(never.anomalies).toMatchObject({ fullscreenExitCount: 1, fullscreenAwayMs: null });
  });
  it("rimasto fuori dallo schermo intero: solo se dopo l'ultima uscita non è rientrato né ha giocato", () => {
    const out = [E(1000, "fullscreen_exit"), E(2000, "fullscreen_enter", { msAway: 1000 }), E(9000, "fullscreen_exit")];
    expect(leftFullscreen([])).toBe(false);
    expect(leftFullscreen(out.slice(0, 2))).toBe(false);
    expect(leftFullscreen([...out, E(39_000, "room_exit", { reason: "exit" })].reverse())).toBe(true);
    expect(leftFullscreen([...out, E(12_000, "puzzle_open", {}, "p1")])).toBe(false);
  });
  it("modalità usata per più tempo", () => {
    const M = (t: number, mode: string) => E(t, "mode_change", { mode });
    expect(modeUsage([], 1000)).toEqual({ mode: null, modesUsed: [] });
    expect(modeUsage([M(700, "desktop"), M(0, "desktop"), M(100, "vr")], 1000)).toEqual({ mode: "vr", modesUsed: ["desktop", "vr"] });
    // un evento oltre la fine non aggiunge tempo
    expect(modeUsage([M(0, "mobile"), M(5000, "vr")], 1000)).toEqual({ mode: "mobile", modesUsed: ["mobile", "vr"] });
  });
  it("deviceFromEvents", () => {
    expect(deviceFromEvents(events)).toEqual({ class: "desktop", screenBand: "1280-1919", avgFps: 58 });
    expect(deviceFromEvents([])).toBeNull();
  });
});

describe("ingestEvents e retention (DB di sviluppo)", () => {
  const created: string[] = [];
  afterAll(async () => {
    await prisma.company.deleteMany({ where: { id: { in: created } } });
    await prisma.$disconnect();
  });

  async function mkSession(
    finishedAt: Date | null,
    opts: { startedAt?: Date | null; inviteExpiresAt?: Date; noSession?: boolean; roomId?: string; consentVersion?: string } = {},
  ) {
    const company = await prisma.company.create({
      data: { name: "Test", email: `t-${randomUUID()}@test.local`, passwordHash: "x" },
    });
    created.push(company.id);
    const cand = await prisma.candidate.create({
      data: {
        companyId: company.id,
        name: "T",
        email: "t@test.local",
        inviteToken: randomUUID(),
        inviteExpiresAt: opts.inviteExpiresAt ?? new Date(Date.now() + 1e9),
        ...(opts.noSession
          ? {}
          : {
              session: {
                create: {
                  roomId: opts.roomId ?? "dev-1",
                  consentVersion: opts.consentVersion ?? "v",
                  consentedAt: new Date(),
                  startedAt: opts.startedAt === undefined ? new Date() : opts.startedAt,
                  finishedAt,
                },
              },
            }),
      },
      include: { session: true },
    });
    return { sessionId: cand.session?.id ?? "", candidateId: cand.id };
  }

  it("conta accettati, doppioni e scarti", async () => {
    const { sessionId: sid } = await mkSession(null);
    const a = ev("room_enter", undefined);
    const b = ev("position_sample", { x: 1, z: 1 });
    const res = await ingestEvents(prisma, sid, [a, a, b, ev("boh", {}), { id: "no" }]);
    expect(res).toEqual({ accepted: 2, duplicates: 1, discarded: 2 });
    const again = await ingestEvents(prisma, sid, [a, ev("focus_lost", undefined)]);
    expect(again).toEqual({ accepted: 1, duplicates: 1, discarded: 0 });
    expect(await prisma.event.count({ where: { sessionId: sid } })).toBe(3);
  });

  it("purgeExpired cancella solo le sessioni oltre la conservazione", async () => {
    const { sessionId: old } = await mkSession(new Date(Date.now() - 200 * 86400_000));
    const { sessionId: recent } = await mkSession(new Date());
    await ingestEvents(prisma, old, [ev("room_enter", undefined)]);
    await prisma.feedback.create({ data: { sessionId: old, clarity: 3, difficulty: 3, controls: 3 } });
    const n = await purgeExpired(prisma);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(await prisma.session.findUnique({ where: { id: old } })).toBeNull();
    expect(await prisma.event.count({ where: { sessionId: old } })).toBe(0);
    expect(await prisma.feedback.count({ where: { sessionId: old } })).toBe(0);
    expect(await prisma.session.findUnique({ where: { id: recent } })).not.toBeNull();
  });

  it("purgeExpired cancella inviti scaduti mai usati e sessioni abbandonate", async () => {
    const day = 86400_000;
    const oldInvite = await mkSession(null, { noSession: true, inviteExpiresAt: new Date(Date.now() - 200 * day) });
    const oldNoStart = await mkSession(null, { startedAt: null, inviteExpiresAt: new Date(Date.now() - 200 * day) });
    const freshInvite = await mkSession(null, { noSession: true, inviteExpiresAt: new Date(Date.now() - 10 * day) });
    const abandoned = await mkSession(null, { startedAt: new Date(Date.now() - 200 * day) });
    const stillOpen = await mkSession(null, { startedAt: new Date(Date.now() - 100 * day) });
    await purgeExpired(prisma);
    const exists = async (id: string) => (await prisma.candidate.findUnique({ where: { id } })) !== null;
    expect(await exists(oldInvite.candidateId)).toBe(false);
    expect(await exists(oldNoStart.candidateId)).toBe(false);
    expect(await exists(abandoned.candidateId)).toBe(false);
    expect(await exists(freshInvite.candidateId)).toBe(true);
    expect(await exists(stillOpen.candidateId)).toBe(true);
  });

  it("purgeExpired: demo dopo 24 ore, richieste rifiutate dopo 180 giorni, contatori scaduti", async () => {
    const ago = (hours: number) => new Date(Date.now() - hours * 3600_000);
    const mkCompany = async (email: string) => {
      const c = await prisma.company.upsert({ where: { email }, update: {}, create: { name: "Test", email, passwordHash: "x" } });
      return c.id;
    };
    const existed = await prisma.company.findUnique({ where: { email: config.demoCompanyEmail } });
    const demoCo = await mkCompany(config.demoCompanyEmail);
    if (!existed) created.push(demoCo);
    const realCo = await mkCompany(`t-${randomUUID()}@test.local`);
    created.push(realCo);
    const mk = async (companyId: string, email: string, createdAt: Date) =>
      (await prisma.candidate.create({
        data: {
          companyId, name: "T", email, createdAt, inviteToken: randomUUID(), inviteExpiresAt: new Date(Date.now() + 1e9),
          session: { create: { roomId: "sviluppatore", consentVersion: "v", consentedAt: createdAt, startedAt: createdAt } },
        },
      })).id;
    const oldDemo = await mk(demoCo, "demo-1@demo.invalid", ago(25));
    const kept = [
      await mk(demoCo, "demo-2@demo.invalid", ago(23)),
      await mk(demoCo, "vero@example.com", ago(25)),
      await mk(realCo, "demo-3@demo.invalid", ago(25)),
    ];

    const account = await prisma.candidateAccount.create({ data: { name: "T", email: `t-${randomUUID()}@test.local`, passwordHash: "x" } });
    const request = (status: string, days: number) =>
      prisma.companyRequest.create({ data: { accountId: account.id, companyName: "T", status, reviewedAt: ago(days * 24) } });
    await request("rejected", 181);
    const keptRequests = [(await request("rejected", 179)).id, (await request("approved", 181)).id];
    const key = randomUUID();
    await prisma.rateLimitHit.createMany({
      data: [{ key: `${key}-old`, count: 1, resetAt: ago(1) }, { key: `${key}-new`, count: 1, resetAt: ago(-1) }],
    });

    await purgeExpired(prisma);
    expect(await prisma.session.count({ where: { candidateId: oldDemo } })).toBe(0);
    expect(await prisma.candidate.findUnique({ where: { id: oldDemo } })).toBeNull();
    expect(await prisma.candidate.count({ where: { id: { in: kept } } })).toBe(3);
    const left = await prisma.companyRequest.findMany({ where: { accountId: account.id } });
    expect(left.map((r) => r.id).sort()).toEqual(keptRequests.sort());
    expect((await prisma.rateLimitHit.findMany({ where: { key: { startsWith: key } } })).map((r) => r.key)).toEqual([`${key}-new`]);

    await prisma.candidate.deleteMany({ where: { id: { in: kept } } });
    await prisma.candidateAccount.delete({ where: { id: account.id } });
    await prisma.rateLimitHit.deleteMany({ where: { key: { startsWith: key } } });
  });

  it("eventi v3 solo con il consenso alla versione 3", async () => {
    expect(["2026-12-17", "2026-12-17-v2", "9999-sconosciuta", "2026-12-22-v3", CONSENT_VERSION].map(coversV3Data)).toEqual([false, false, false, true, true]);
    const batch = () => [ev("focus_lost", undefined), ev("mode_change", { mode: "vr" }), ev("fullscreen_exit", undefined)];
    const { sessionId: old } = await mkSession(null, { consentVersion: "2026-12-17-v2" });
    expect(await ingestEvents(prisma, old, batch())).toEqual({ accepted: 1, duplicates: 0, discarded: 2 });
    const { sessionId: now } = await mkSession(null, { consentVersion: CONSENT_VERSION });
    expect(await ingestEvents(prisma, now, batch())).toEqual({ accepted: 3, duplicates: 0, discarded: 0 });
  });

  it("tech_issue: al massimo uno al minuto per tipo, anche tra invii diversi", async () => {
    const { sessionId: sid } = await mkSession(null, { consentVersion: CONSENT_VERSION });
    const issue = (t: number, kind: string) => ev("tech_issue", { kind }, { t });
    const first = issue(0, "network");
    expect(await ingestEvents(prisma, sid, [first, issue(59_999, "network"), issue(10, "low_fps")])).toEqual({ accepted: 2, duplicates: 0, discarded: 1 });
    expect(await ingestEvents(prisma, sid, [first, issue(30_000, "network"), issue(60_000, "network")])).toEqual({ accepted: 1, duplicates: 1, discarded: 1 });
  });

  it("senza stanze esplicite usa quelle del ruolo: elettricista", async () => {
    const { sessionId: sid } = await mkSession(null, { roomId: "elettricista" });
    const res = await ingestEvents(prisma, sid, [ev("room_enter", undefined, { roomId: roleRoomIds("elettricista")[0] })]);
    expect(res).toEqual({ accepted: 1, duplicates: 0, discarded: 0 });
  });

  it("tetto di eventi per sessione", async () => {
    expect(MAX_EVENTS_PER_SESSION).toBe(5000);
    const { sessionId: sid } = await mkSession(null);
    const batch = (n: number) => Array.from({ length: n }, () => ev("focus_lost", undefined));
    const r1 = await ingestEvents(prisma, sid, batch(4), undefined, { maxEvents: 5 });
    expect(r1.accepted).toBe(4);
    const r2 = await ingestEvents(prisma, sid, batch(3), undefined, { maxEvents: 5 });
    expect(r2).toEqual({ accepted: 1, duplicates: 0, discarded: 2 });
    expect(await prisma.event.count({ where: { sessionId: sid } })).toBe(5);
  });

  it("scarta objectId sconosciuto e paste.field fuori elenco", async () => {
    const { sessionId: sid } = await mkSession(null);
    const res = await ingestEvents(prisma, sid, [
      ev("object_interact", { objectId: "boh", durationMs: 1 }),
      ev("paste", { field: "altro", chars: 1 }),
      ev("object_interact", { objectId: "rack-1", durationMs: 1 }),
      ev("paste", { field: "numeric-text", chars: 1 }),
    ]);
    expect(res).toEqual({ accepted: 2, duplicates: 0, discarded: 2 });
  });
});

describe("ingestEvents in contemporanea", () => {
  it("due invii dello stesso gruppo insieme: nessun errore, ogni evento salvato una volta", async () => {
    const { prisma } = await import("../db/client.js");
    const { ingestEvents } = await import("./ingest.js");
    const { randomUUID } = await import("node:crypto");
    const company = await prisma.company.create({ data: { name: "Gara Srl", email: `gara-${randomUUID()}@example.test`, passwordHash: "x" } });
    const cand = await prisma.candidate.create({
      data: { companyId: company.id, name: "Gara", email: "gara@example.test", inviteToken: randomUUID().replace(/-/g, ""), inviteExpiresAt: new Date(Date.now() + 86400000) },
    });
    const session = await prisma.session.create({
      data: { candidateId: cand.id, roomId: "sviluppatore", consentVersion: "v", consentedAt: new Date(), startedAt: new Date() },
    });
    const events = Array.from({ length: 20 }, (_, i) => ({ id: randomUUID(), t: i * 100, type: "focus_lost", data: {} }));
    const results = await Promise.all([1, 2, 3].map(() => ingestEvents(prisma, session.id, events)));
    expect(results.reduce((n, r) => n + r.accepted, 0)).toBe(20);
    expect(await prisma.event.count({ where: { sessionId: session.id } })).toBe(20);
    await prisma.company.delete({ where: { id: company.id } });
  });
});
