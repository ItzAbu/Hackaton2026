import { describe, expect, it, vi } from "vitest";
import { createGameAction, startPracticeAction } from "./actions";

const roles = ["sviluppatore", "elettricista"];
const args = { name: "Junior", role: "sviluppatore", roomIds: ["r1"] };
const run = (fetch: unknown, signal = new AbortController().signal) =>
  createGameAction({ roles, fetch: fetch as typeof globalThis.fetch, getToken: () => "tok" }).run(args, signal);

describe("create_game", () => {
  it("disponibile solo col token", () => {
    expect(createGameAction({ roles, getToken: () => null }).available()).toBe(false);
    expect(createGameAction({ roles, getToken: () => "t" }).available()).toBe(true);
  });

  it("2xx: ricevuta senza token", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ id: "g1", ...args }, { status: 201 }));
    const receipt = await run(fetch);
    expect(receipt).toEqual({ status: 201, id: "g1", ...args });
    expect(fetch.mock.calls[0]![1]).toMatchObject({ method: "POST", headers: { Authorization: "Bearer tok" }, body: JSON.stringify(args) });
  });

  it.each([
    [400, "ACTION_INVALID_ARGS"],
    [409, "ACTION_REJECTED"],
    [500, "ACTION_UNKNOWN_OUTCOME"],
  ])("%i", async (status, code) => {
    const fetch = vi.fn(async () => Response.json({ message: "m" }, { status }));
    await expect(run(fetch)).rejects.toMatchObject({ code });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("timeout o rete caduta: esito sconosciuto, un solo tentativo", async () => {
    const fetch = vi.fn(async () => Promise.reject(new DOMException("t", "TimeoutError")));
    await expect(run(fetch)).rejects.toMatchObject({ code: "ACTION_UNKNOWN_OUTCOME" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("invia l'identificativo come Idempotency-Key", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ id: "g1" }, { status: 201 }));
    await createGameAction({ roles, fetch, getToken: () => "tok" }).run(args, new AbortController().signal, "req-1");
    expect(fetch.mock.calls[0]![1]!.headers).toMatchObject({ "Idempotency-Key": "req-1" });
  });

  it("annullata prima dell'invio: nessuna richiesta", async () => {
    const fetch = vi.fn();
    await expect(run(fetch, AbortSignal.abort())).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("start_practice", () => {
  const start = (fetch: unknown, onLink = vi.fn(), signal = new AbortController().signal) => ({
    onLink,
    receipt: startPracticeAction({ roles, onLink, fetch: fetch as typeof globalThis.fetch }).run({ role: "elettricista" }, signal, "req-1"),
  });

  it("il collegamento va alla pagina, la ricevuta non porta il token", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ token: "se/greto", role: "elettricista" }, { status: 201 }));
    const { onLink, receipt } = start(fetch);
    expect(await receipt).toEqual({ status: 201, role: "elettricista", ready: true });
    expect(onLink.mock.calls).toEqual([["/play/se%2Fgreto"]]);
    expect(fetch.mock.calls[0]).toMatchObject(["/api/demo", { method: "POST", body: '{"role":"elettricista"}' }]);
    expect(fetch.mock.calls[0]![1]!.headers).not.toHaveProperty("Authorization");
  });

  it.each([
    [429, {}, "ACTION_REJECTED"],
    [201, { role: "elettricista" }, "ACTION_UNKNOWN_OUTCOME"],
    [500, {}, "ACTION_UNKNOWN_OUTCOME"],
  ])("%i senza token: nessun collegamento", async (status, body, code) => {
    const { onLink, receipt } = start(async () => Response.json(body, { status }));
    await expect(receipt).rejects.toMatchObject({ code });
    expect(onLink).not.toHaveBeenCalled();
  });

  it("senza ruoli dal server non si offre", () => {
    expect(startPracticeAction({ roles: [], onLink: vi.fn() }).available()).toBe(false);
  });
});
