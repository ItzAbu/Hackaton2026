import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError as ApiErrorT, Room } from "../../types/api";
import type { GameApi } from "../gameApi";
import type { mockCatalog as CatalogT, mockSecrets as SecretsT } from "./mockCatalog";

const T = "demo";
const VERSION = "2026-12-17";

// mockApi ha uno stato in memoria condiviso: ogni test carica un modulo nuovo.
let api: GameApi;
let ApiError: typeof ApiErrorT;
let catalog: typeof CatalogT;
let secrets: typeof SecretsT;
async function load() {
  vi.resetModules();
  api = (await import("./mockApi")).mockApi;
  ApiError = (await import("../../types/api")).ApiError;
  const c = await import("./mockCatalog");
  catalog = c.mockCatalog;
  secrets = c.mockSecrets;
}
beforeEach(async () => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
  await load();
});

async function expectApiError(p: Promise<unknown>, status: number, code?: string) {
  const err = await p.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiErrorT).status).toBe(status);
  if (code) expect((err as ApiErrorT).code).toBe(code);
}

async function started() {
  await api.consent(T, VERSION);
  return api.start(T);
}

async function solveAll(room: Room) {
  let last;
  for (const p of room.puzzles) last = await api.answer(T, room.id, p.id, secrets[p.id].solution);
  return last!;
}

describe("catalogo", () => {
  it("5 stanze con pool grandi e del livello giusto, id unici", () => {
    expect(catalog.map((r) => r.id)).toEqual(["stagista", "junior-dev", "mid-dev", "senior-dev", "tech-lead"]);
    expect(catalog.map((r) => r.pool.length)).toEqual([6, 6, 8, 8, 8]);
    const ids = catalog.flatMap((r) => r.pool.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of catalog) {
      expect(r.pool.every((p) => p.level === r.level)).toBe(true);
      expect(r.props.filter((p) => p.slot).length).toBe(r.pick);
    }
    for (const id of ids) expect(secrets[id].check(secrets[id].solution)).toBe(true);
  });
});

describe("mockApi", () => {
  it("start senza consenso → 403 consent_required", async () => {
    await expectApiError(api.start(T), 403, "consent_required");
  });

  it("consent con versione sbagliata → 400", async () => {
    await expectApiError(api.consent(T, "vecchia"), 400, "validation_error");
  });

  it("getPlay elenca 5 stanze: solo la prima disponibile", async () => {
    const info = await api.getPlay(T);
    expect(info.rooms.map((r) => r.status)).toEqual(["available", "locked", "locked", "locked", "locked"]);
    expect(info.rooms[0]).toMatchObject({ id: "stagista", level: 1, layout: "reception", puzzleCount: 3 });
  });

  it("start restituisce la stanza corrente", async () => {
    expect(await started()).toMatchObject({ sessionId: "mock-session", currentRoomId: "stagista" });
  });

  it("la stanza 2 è locked finché la 1 non è risolta", async () => {
    await started();
    await expectApiError(api.getRoom(T, "junior-dev"), 409, "room_locked");
    const room = await api.getRoom(T, "stagista");
    const res = await solveAll(room);
    expect(res).toMatchObject({ roomSolved: true, nextRoomId: "junior-dev" });
    expect((await api.getPlay(T)).rooms.map((r) => r.status)).toEqual(["solved", "available", "locked", "locked", "locked"]);
    expect((await api.getRoom(T, "junior-dev")).level).toBe(2);
    await expectApiError(api.getRoom(T, "stagista"), 410, "room_closed");
  });

  it("due getRoom della stessa stanza danno gli stessi enigmi, assegnati alle prop", async () => {
    await started();
    const a = await api.getRoom(T, "stagista");
    const b = await api.getRoom(T, "stagista");
    expect(b.puzzles.map((p) => p.id)).toEqual(a.puzzles.map((p) => p.id));
    expect(a.puzzles).toHaveLength(3);
    const assigned = a.scene.props.filter((p) => p.puzzleId).map((p) => p.puzzleId);
    expect(assigned).toEqual(a.puzzles.map((p) => p.id));
    expect(a.scene.props.filter((p) => p.type === "door")).toHaveLength(1);
    expect(JSON.stringify(a)).not.toContain("solution");
  });

  it("due partite pescano dal pool della stanza", async () => {
    for (let i = 0; i < 2; i++) {
      await load();
      await started();
      const room = await api.getRoom(T, "stagista");
      const pool = catalog[0].pool.map((p) => p.id);
      expect(room.puzzles.every((p) => pool.includes(p.id))).toBe(true);
    }
  });

  it("risposta giusta, poi di nuovo → 409", async () => {
    await started();
    const room = await api.getRoom(T, "stagista");
    const id = room.puzzles[0].id;
    const r = await api.answer(T, "stagista", id, secrets[id].solution);
    expect(r).toMatchObject({ correct: true, attempts: 1, roomSolved: false, nextRoomId: null });
    await expectApiError(api.answer(T, "stagista", id, secrets[id].solution), 409, "conflict");
  });

  it("due aiuti, il terzo → 409", async () => {
    await started();
    const id = (await api.getRoom(T, "stagista")).puzzles[0].id;
    expect((await api.hint(T, "stagista", id)).hintNumber).toBe(1);
    expect((await api.hint(T, "stagista", id)).hintsLeft).toBe(0);
    await expectApiError(api.hint(T, "stagista", id), 409, "conflict");
  });

  it("tempo scaduto → timeout, successiva sbloccata, 410 room_closed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await started();
      await api.getRoom(T, "stagista");
      vi.setSystemTime(Date.now() + 361_000);
      await expectApiError(api.getRoom(T, "stagista"), 410, "room_closed");
      expect((await api.getPlay(T)).rooms.map((r) => r.status).slice(0, 2)).toEqual(["timeout", "available"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("eventi con lo stesso id → duplicates", async () => {
    const { sessionId } = await started();
    const ev = { id: "6f1c2a1e-6a43-4a5e-9b52-0d6f8e1b7a10", t: 0, type: "room_enter" as const, roomId: "stagista" };
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 1, duplicates: 0 });
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 0, duplicates: 1 });
  });

  it("finish chiude tutto e riassume", async () => {
    await started();
    await solveAll(await api.getRoom(T, "stagista"));
    const f = await api.finish(T);
    expect(f).toMatchObject({ roomsSolved: 1, roomsTotal: 5, solvedCount: 3, totalPuzzles: 18 });
    await expectApiError(api.getRoom(T, "junior-dev"), 410, "session_closed");
  });
});
