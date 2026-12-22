// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameApi } from "../../services/gameApi";
import { ApiError, type GameEvent } from "../../types/api";
import { requestXr } from "../engine/xr/xrState";
import { TelemetryCore } from "./core";

type Send = (token: string, sessionId: string, events: GameEvent[]) => Promise<{ accepted: number; duplicates: number; discarded: number }>;

let n = 0;
let core: TelemetryCore | null = null;

function makeCore(send: Send) {
  const sendEvents = vi.fn(send);
  const api = { sendEvents } as unknown as GameApi;
  core = new TelemetryCore({
    getApi: () => api,
    getToken: () => "TOKEN",
    sessionId: `s-${++n}`,
    roomId: "dev-1",
    sessionStartMs: Date.now(),
  });
  return { core, sendEvents };
}
// All'avvio il core invia subito room_enter (coda non vuota): lo si lascia partire e si azzera il mock.
async function settle(fn: ReturnType<typeof vi.fn>) {
  await vi.advanceTimersByTimeAsync(0);
  expect(sentBatches(fn).flat().map((e) => e.type)).toEqual(["room_enter", "mode_change"]);
  fn.mockClear();
  await vi.advanceTimersByTimeAsync(700);
}
const ok: Send = async (_t, _s, ev) => ({ accepted: ev.length, duplicates: 0, discarded: 0 });
const sentBatches = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.map((c) => c[2] as GameEvent[]);

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  core?.destroy();
  core = null;
  vi.useRealTimers();
});

describe("TelemetryCore", () => {
  it("150 eventi → due invii da 100 e 50 dopo 5 s", async () => {
    const { core, sendEvents } = makeCore(ok);
    await settle(sendEvents);
    for (let i = 0; i < 150; i++) core.track("puzzle_open", {}, { puzzleId: "p1" });
    expect(sendEvents).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000 + 700);
    expect(sentBatches(sendEvents).map((b) => b.length)).toEqual([100, 50]);
  });

  it("errore 500: gli eventi restano e ripartono con gli stessi id", async () => {
    let fail = false;
    const { core, sendEvents } = makeCore(async (t, s, ev) => {
      if (fail) { fail = false; throw new ApiError(500, "validation_error", "giù"); }
      return ok(t, s, ev);
    });
    await settle(sendEvents);
    fail = true;
    core.track("hint_request", { hintNumber: 1 }, { puzzleId: "p2" });
    core.track("focus_lost", {});
    await vi.advanceTimersByTimeAsync(5000);
    expect(sendEvents).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000 + 700);
    const [first, second] = sentBatches(sendEvents);
    expect(second.map((e) => e.id)).toEqual(first.map((e) => e.id));
    expect(second).toHaveLength(2);
  });

  it("rete lenta: flush finisce anche se intanto nascono nuovi eventi", async () => {
    const { core, sendEvents } = makeCore(ok);
    await settle(sendEvents);
    sendEvents.mockImplementation(async (t, s, ev) => {
      await new Promise((r) => setTimeout(r, 3000));
      core.track("focus_lost", {});
      return ok(t, s, ev);
    });
    core.track("room_exit", { reason: "solved" });
    let done = false;
    void core.flush().then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(4000);
    expect(done).toBe(true);
    expect(sentBatches(sendEvents).flat().map((e) => e.type)).toEqual(["room_exit"]);
  });

  it("413: il gruppo viene diviso", async () => {
    const { core, sendEvents } = makeCore(async (t, s, ev) => {
      if (ev.length > 50) throw new ApiError(413, "too_many_events", "troppi");
      return ok(t, s, ev);
    });
    await settle(sendEvents);
    for (let i = 0; i < 100; i++) core.track("puzzle_close", {}, { puzzleId: "p1" });
    await vi.advanceTimersByTimeAsync(5000 + 2000);
    expect(sentBatches(sendEvents).map((b) => b.length)).toEqual([100, 50, 50]);
  });

  it("position_sample ogni 2 s solo dopo setPosition", async () => {
    const { core, sendEvents } = makeCore(ok);
    await vi.advanceTimersByTimeAsync(4000);
    expect(sentBatches(sendEvents).flat().some((e) => e.type === "position_sample")).toBe(false);
    core.setPosition(1.5, -2);
    await vi.advanceTimersByTimeAsync(4000);
    await core.flush();
    const samples = sentBatches(sendEvents).flat().filter((e) => e.type === "position_sample");
    expect(samples).toHaveLength(2);
    expect(samples[0].data).toEqual({ x: 1.5, z: -2 });
    expect(samples[1].t - samples[0].t).toBe(2000);
  });

  it("modalità: una volta sola se non cambia, poi vr; uscita dal visore segnalata", async () => {
    const { core, sendEvents } = makeCore(ok);
    await settle(sendEvents);
    let end = () => {};
    const session = { addEventListener: (_: string, fn: () => void) => { end = fn; }, end: async () => {} };
    vi.stubGlobal("navigator", { xr: { requestSession: async () => session } });
    await requestXr();
    end();
    await core.flush();
    vi.unstubAllGlobals();
    expect(sentBatches(sendEvents).flat().map((e) => [e.type, e.data])).toEqual([
      ["mode_change", { mode: "vr" }],
      ["tech_issue", { kind: "xr_exit" }],
      ["mode_change", { mode: "desktop" }],
    ]);
  });

  it("fps bassi: un avviso al minuto", async () => {
    const { core, sendEvents } = makeCore(ok);
    await settle(sendEvents);
    core.setFps(12);
    core.setFps(12);
    await core.flush();
    expect(sentBatches(sendEvents).flat().filter((e) => e.type === "tech_issue")).toHaveLength(1);
  });
});
