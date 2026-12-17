import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError as ApiErrorT } from "../../types/api";
import type { GameApi } from "../gameApi";

const T = "demo";
const VERSION = "2026-12-17";

// mockApi ha uno stato in memoria condiviso: ogni test carica un modulo nuovo.
let api: GameApi;
let ApiError: typeof ApiErrorT;
beforeEach(async () => {
  vi.resetModules();
  vi.spyOn(console, "debug").mockImplementation(() => {});
  api = (await import("./mockApi")).mockApi;
  ApiError = (await import("../../types/api")).ApiError;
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

describe("mockApi", () => {
  it("start senza consenso → 403 consent_required", async () => {
    await expectApiError(api.start(T), 403, "consent_required");
  });

  it("consent con versione sbagliata → 400", async () => {
    await expectApiError(api.consent(T, "vecchia"), 400, "validation_error");
  });

  it("risposta giusta a p1, poi di nuovo → 409", async () => {
    await started();
    const r = await api.answer(T, "dev-1", "p1", { optionId: "a" });
    expect(r.correct).toBe(true);
    expect(r.attempts).toBe(1);
    await expectApiError(api.answer(T, "dev-1", "p1", { optionId: "a" }), 409, "conflict");
  });

  it("due aiuti su p2, il terzo → 409", async () => {
    await started();
    expect((await api.hint(T, "dev-1", "p2")).hintNumber).toBe(1);
    expect((await api.hint(T, "dev-1", "p2")).hintsLeft).toBe(0);
    await expectApiError(api.hint(T, "dev-1", "p2"), 409, "conflict");
  });

  it("eventi con lo stesso id → duplicates", async () => {
    const { sessionId } = await started();
    const ev = { id: "6f1c2a1e-6a43-4a5e-9b52-0d6f8e1b7a10", t: 0, type: "room_enter" as const, roomId: "dev-1" };
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 1, duplicates: 0 });
    expect(await api.sendEvents(T, sessionId, [ev])).toMatchObject({ accepted: 0, duplicates: 1 });
  });
});
