import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { getRoom } from "../rooms/catalog.js";
import { MAX_EVENTS_PER_SESSION, ingestEvents } from "./ingest.js";
import { purgeExpired } from "./retention.js";
import { PASTE_FIELDS, validateEvent } from "./schema.js";
import { buildMetrics, buildPuzzleStats, buildTimeline, deviceFromEvents, type EventLike } from "./stats.js";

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
    expect(m.anomalies).toEqual({ focusLostCount: 1, focusLostMs: 5000, pasteCount: 1, pasteChars: 12 });
    expect(m.exploration.objectsInteracted).toBe(1);
    expect(m.exploration.areaCoverage).toBeGreaterThan(0);
    noNaN(m);
    const empty = buildMetrics(room, [], [], [], { ...session, finishedAt: null });
    expect(empty.accuracy).toBeNull();
    expect(empty.consistency).toBeNull();
    noNaN(empty);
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
    opts: { startedAt?: Date | null; inviteExpiresAt?: Date; noSession?: boolean } = {},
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
                  roomId: "dev-1",
                  consentVersion: "v",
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
    const n = await purgeExpired(prisma);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(await prisma.session.findUnique({ where: { id: old } })).toBeNull();
    expect(await prisma.event.count({ where: { sessionId: old } })).toBe(0);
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
