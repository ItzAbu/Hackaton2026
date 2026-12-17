import { describe, expect, it } from "vitest";
import { createPauseController } from "./pauseController";

function fakeApi(delayMs = 0) {
  const calls: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let paused = false;
  const run = async (name: "pause" | "resume") => {
    calls.push(name);
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, delayMs));
    inFlight--;
    paused = name === "pause";
    return { remainingSec: 100, pauseLeftSec: 60 };
  };
  return {
    api: { pause: () => run("pause"), resume: () => run("resume") },
    calls,
    stats: () => ({ maxInFlight, paused }),
  };
}

describe("pauseController", () => {
  it("apri, continua, apri, continua rapidi: pause, resume, pause, resume in ordine", async () => {
    const f = fakeApi(5);
    const c = createPauseController(f.api);
    void c.pause();
    void c.resume();
    void c.pause();
    void c.resume();
    await c.idle();
    expect(f.calls).toEqual(["pause", "resume", "pause", "resume"]);
    expect(f.stats().maxInFlight).toBe(1);
    expect(f.stats().paused).toBe(false);
    expect(c.serverPaused).toBe(false);
  });

  it("continua prima che pause risponda: la resume parte dopo la pause", async () => {
    const f = fakeApi(20);
    const c = createPauseController(f.api);
    void c.pause();
    await new Promise((r) => setTimeout(r, 2)); // pause in volo
    const r = c.resume();
    expect(f.calls).toEqual(["pause"]);
    await r;
    expect(f.calls).toEqual(["pause", "resume"]);
    expect(f.stats().paused).toBe(false);
  });

  it("nessuna pausa resta aperta sul server dopo continua", async () => {
    const f = fakeApi(1);
    const c = createPauseController(f.api);
    for (let i = 0; i < 5; i++) {
      void c.pause();
      void c.resume();
    }
    void c.pause(); // doppia apertura
    void c.resume();
    await c.idle();
    expect(f.stats().paused).toBe(false);
    expect(c.serverPaused).toBe(false);
  });

  it("pause rifiutata (409): serverPaused resta false, resume non chiama il server", async () => {
    const calls: string[] = [];
    let refused: unknown = null;
    const c = createPauseController(
      {
        pause: async () => {
          calls.push("pause");
          throw new Error("409");
        },
        resume: async () => {
          calls.push("resume");
          return { remainingSec: 1, pauseLeftSec: 0 };
        },
      },
      { onPauseRefused: (e) => (refused = e) },
    );
    await c.pause();
    await c.resume();
    expect(refused).toBeInstanceOf(Error);
    expect(calls).toEqual(["pause"]);
    expect(c.serverPaused).toBe(false);
  });

  it("parte già in pausa (ricarica): la resume viene eseguita", async () => {
    const f = fakeApi();
    const c = createPauseController(f.api, {}, true);
    await c.resume();
    expect(f.calls).toEqual(["resume"]);
    expect(c.serverPaused).toBe(false);
  });
});
