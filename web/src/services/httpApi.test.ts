import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../types/api";
import { httpApi } from "./httpApi";

function stubFetch(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

async function caught(p: Promise<unknown>) {
  const e = await p.then(() => null, (err: unknown) => err);
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError;
}

afterEach(() => vi.unstubAllGlobals());

describe("httpApi", () => {
  it("204 → undefined", async () => {
    stubFetch(async () => new Response(null, { status: 204 }));
    await expect(httpApi.consent("TOKEN", "v1")).resolves.toBeUndefined();
  });

  it("200 → JSON", async () => {
    const body = { sessionId: "s1", startedAt: "2026-12-17T15:00:00.000Z", currentRoomId: "stagista" };
    stubFetch(async () => json(200, body));
    await expect(httpApi.start("TOKEN", "python")).resolves.toEqual(body);
  });

  it("410 invite_expired → ApiError", async () => {
    stubFetch(async () => json(410, { error: "invite_expired", message: "x" }));
    const e = await caught(httpApi.getPlay("TOKEN"));
    expect(e.status).toBe(410);
    expect(e.code).toBe("invite_expired");
    expect(e.message).toBe("x");
  });

  it("429 con Retry-After → retryAfterSec", async () => {
    stubFetch(async () => json(429, { error: "rate_limited", message: "piano" }, { "Retry-After": "3" }));
    const e = await caught(httpApi.hint("TOKEN", "stagista", "st-01"));
    expect(e.code).toBe("rate_limited");
    expect(e.retryAfterSec).toBe(3);
  });

  it("fetch che lancia → network_error", async () => {
    stubFetch(async () => { throw new TypeError("offline"); });
    const e = await caught(httpApi.getPlay("TOKEN"));
    expect(e.status).toBe(0);
    expect(e.code).toBe("network_error");
  });

  it("rete appesa: la richiesta ha una scadenza, anche a risposta iniziata", async () => {
    const ctl = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(ctl.signal);
    stubFetch((_u, init) => new Promise((_r, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))));
    const hung = caught(httpApi.start("TOKEN", "python"));
    ctl.abort();
    expect((await hung).code).toBe("network_error");
    stubFetch(async () => new Response("{", { status: 200 }));
    expect((await caught(httpApi.getPlay("TOKEN"))).code).toBe("network_error");
    vi.restoreAllMocks();
  });

  it("consent invia { accepted, version } al percorso giusto", async () => {
    const fn = stubFetch(async () => new Response(null, { status: 204 }));
    await httpApi.consent("TOKEN", "2026-12-17");
    const [url, init] = fn.mock.calls[0];
    expect(url).toBe("/api/play/TOKEN/consent");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ accepted: true, version: "2026-12-17" });
  });

  it("start invia { language } al percorso giusto", async () => {
    const fn = stubFetch(async () => json(200, { sessionId: "s1", startedAt: "2026-12-17T15:00:00.000Z", currentRoomId: "stagista" }));
    await httpApi.start("TOKEN", "kotlin");
    const [url, init] = fn.mock.calls[0];
    expect(url).toBe("/api/play/TOKEN/start");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ language: "kotlin" });
  });

  it("pause e resume fanno POST ai percorsi giusti", async () => {
    const fn = stubFetch(async () => json(200, { remainingSec: 100, pauseLeftSec: 250 }));
    await expect(httpApi.pause("TOKEN", "stagista")).resolves.toEqual({ remainingSec: 100, pauseLeftSec: 250 });
    await httpApi.resume("TOKEN", "stagista");
    expect(fn.mock.calls.map(([u, i]) => [u, i?.method])).toEqual([
      ["/api/play/TOKEN/rooms/stagista/pause", "POST"],
      ["/api/play/TOKEN/rooms/stagista/resume", "POST"],
    ]);
  });

  it("richieste: GET per leggerle, POST { kind } per farne una", async () => {
    const fn = stubFetch(async () => json(200, { requests: [] }));
    await httpApi.requests("TOKEN");
    await httpApi.request("TOKEN", "deletion");
    expect(fn.mock.calls.map(([u, i]) => [u, i?.method, i?.body])).toEqual([
      ["/api/play/TOKEN/requests", "GET", undefined],
      ["/api/play/TOKEN/requests", "POST", '{"kind":"deletion"}'],
    ]);
  });
});
