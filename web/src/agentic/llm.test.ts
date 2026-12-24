import { describe, expect, it, vi } from "vitest";
import { BUDGET_EXHAUSTED, createLlmClient } from "./llm";
import type { RouterChoice } from "./types";

const KEY = "sk-segretissima";
const byok: RouterChoice = { kind: "byok", router: "https://api.openai.com/v1", model: "m1", key: KEY };
const sse = (...events: unknown[]) =>
  new Response(events.map((e) => `data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`).join(""), {
    headers: { "Content-Type": "text/event-stream" },
  });
const delta = (d: object) => ({ choices: [{ delta: d }] });
const fake = (res: () => Response) => vi.fn<typeof globalThis.fetch>(async () => res());
const client = (choice: RouterChoice, fetch: unknown, model?: string) =>
  createLlmClient(choice, { fetch: fetch as typeof globalThis.fetch, model });
const messages = [{ role: "user" as const, content: "ciao" }];

describe("llm", () => {
  it("testo e tool_calls a pezzi", async () => {
    const fetch = fake(() =>
      sse(
        delta({ content: "Ci" }),
        delta({ content: "ao" }),
        delta({ tool_calls: [{ index: 0, id: "a", function: { name: "f", arguments: '{"x":' } }] }),
        delta({ tool_calls: [{ index: 1, id: "b", function: { name: "g", arguments: "{}" } }] }),
        delta({ tool_calls: [{ index: 0, function: { arguments: "1}" } }] }),
        "[DONE]",
      ),
    );
    const onDelta = vi.fn();
    const out = await client({ kind: "default" }, fetch).complete({ messages, onDelta });
    expect(out.content).toBe("Ciao");
    expect(onDelta.mock.calls).toEqual([["Ci"], ["ao"]]);
    expect(out.tool_calls).toEqual([
      { id: "a", type: "function", function: { name: "f", arguments: '{"x":1}' } },
      { id: "b", type: "function", function: { name: "g", arguments: "{}" } },
    ]);
    expect(fetch.mock.calls[0]![0]).toBe("/api/agentic/llm/chat/completions");
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)).toEqual({ messages, stream: true });
  });

  it("risposta JSON intera", async () => {
    const fetch = fake(() => Response.json({ choices: [{ message: { content: "ok" } }] }));
    expect(await client({ kind: "default" }, fetch).complete({ messages })).toEqual({ role: "assistant", content: "ok" });
  });

  it("schema e motivo della fine: rifiuto e risposta troncata si riconoscono", async () => {
    const end = async (res: () => Response) => {
      const onEnd = vi.fn();
      const fetch = fake(res);
      await createLlmClient(byok, { fetch, responseFormat: { type: "json_schema" }, onEnd }).complete({ messages });
      expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string).response_format).toEqual({ type: "json_schema" });
      return onEnd.mock.calls;
    };
    expect(await end(() => sse(delta({ refusal: "I" }), { choices: [{ delta: { refusal: " can't" }, finish_reason: "stop" }] }, "[DONE]"))).toEqual([["refusal"]]);
    // Azure apre e chiude il flusso con eventi senza choices
    expect(await end(() => sse({ choices: [] }, delta({ content: "a" }), { choices: [{ delta: {}, finish_reason: "length" }] }, { choices: [], usage: {} }, "[DONE]"))).toEqual([["length"]]);
    expect(await end(() => Response.json({ choices: [{ finish_reason: "stop", message: { content: null, refusal: "no" } }] }))).toEqual([["refusal"]]);
  });

  it("BYOK: chiave solo verso il nostro server, mai nella label", async () => {
    const fetch = fake(() => sse(delta({ content: "ok" }), "[DONE]"));
    const c = client(byok, fetch);
    await c.complete({ messages, tools: [{ type: "function", function: { name: "f", parameters: {} } }] });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/agentic/byok/chat/completions");
    expect(init).toMatchObject({ redirect: "error", headers: { Authorization: `Bearer ${KEY}`, "X-Agentic-Router": byok.router } });
    expect(JSON.parse(init!.body as string)).toMatchObject({ model: "m1", tool_choice: "auto" });
    expect(init!.body as string).not.toContain(KEY);
    expect(c.label).toBe("BYOK https://api.openai.com/v1");
  });

  it("label del router del sito", () => {
    expect(client({ kind: "default" }, null).label).toBe("router del sito");
    expect(client({ kind: "default" }, null, "mock").label).toBe("router del sito (mock)");
  });

  it.each([
    ["non configurato", () => Response.json({ error: "llm_not_configured", message: "x" }, { status: 503 }), "LLM_NOT_CONFIGURED"],
    ["errore con chiave", () => Response.json({ error: "upstream_error", message: `no ${KEY}` }, { status: 502 }), "LLM_ERROR"],
    ["flusso troncato", () => sse(delta({ content: "a" })), "LLM_ERROR"],
  ])("%s", async (_t, res, code) => {
    const error = await client(byok, fake(res)).complete({ messages }).catch((e) => e);
    expect(error.code).toBe(code);
    expect(error.message).not.toContain(KEY);
  });

  it("budget del sito finito: si riconosce dal messaggio, in ogni lingua", async () => {
    const res = () => Response.json({ error: "budget_exhausted", message: "La guida ha finito" }, { status: 429 });
    await expect(client({ kind: "default" }, fake(res)).complete({ messages })).rejects.toMatchObject({ code: "LLM_ERROR", message: BUDGET_EXHAUSTED });
  });

  it("errore di fetch: la chiave non esce", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError(`Invalid header value Bearer ${KEY}`)));
    const error = await client(byok, fetch).complete({ messages }).catch((e) => e);
    expect(error.code).toBe("LLM_ERROR");
    expect(error.message).not.toContain(KEY);
  });

  const down = (status: number, after = "0", error = "upstream_error") => () =>
    Response.json({ error, message: "x" }, { status, headers: { "Retry-After": after } });
  const good = () => Response.json({ choices: [{ message: { content: "ok" } }] });
  const queue = (...answers: (() => Response)[]) => vi.fn<typeof globalThis.fetch>(async () => answers.shift()!());
  const drop = (): Response => {
    throw new TypeError("rete");
  };

  it.each([
    ["429", down(429)],
    ["503", down(503)],
    ["rete caduta", drop],
    ["flusso interrotto prima di tutto", () => sse()],
  ])("un solo nuovo tentativo su %s", async (_name, bad) => {
    const fetch = queue(bad, good);
    expect((await client({ kind: "default" }, fetch).complete({ messages })).content).toBe("ok");
    const twice = queue(bad, bad, good);
    await expect(client({ kind: "default" }, twice).complete({ messages })).rejects.toMatchObject({ code: "LLM_ERROR" });
    expect(twice).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["testo già arrivato", () => sse(delta({ content: "Ci" }))],
    ["attesa troppo lunga", down(429, "60")],
    ["budget finito", down(429, "0", "budget_exhausted")],
    ["errore nostro", down(400)],
  ])("nessun nuovo tentativo: %s", async (_name, bad) => {
    const fetch = queue(bad, good);
    await expect(client({ kind: "default" }, fetch).complete({ messages })).rejects.toMatchObject({ code: "LLM_ERROR" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("Retry-After rispettato, e l'annullamento ferma l'attesa", async () => {
    vi.useFakeTimers();
    try {
      const fetch = queue(down(429, "5"), good);
      const done = client({ kind: "default" }, fetch).complete({ messages });
      await vi.advanceTimersByTimeAsync(4999);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect((await done).content).toBe("ok");

      const stop = new AbortController();
      const waiting = client({ kind: "default" }, queue(down(429, "5"))).complete({ messages, signal: stop.signal });
      const stopped = expect(waiting).rejects.toMatchObject({ name: "AbortError" });
      await vi.advanceTimersByTimeAsync(10);
      stop.abort();
      await stopped;
    } finally {
      vi.useRealTimers();
    }
  });

  it("temperature ed extra_content delle chiamate passano così come sono", async () => {
    const extra_content = { google: { thought_signature: "abc" } };
    const fetch = fake(() =>
      sse(delta({ tool_calls: [{ index: 0, id: "a", function: { name: "f", arguments: "{}" }, extra_content }] }), "[DONE]"),
    );
    const out = await client({ kind: "default" }, fetch).complete({ messages, temperature: 0.2 });
    expect(out.tool_calls![0].extra_content).toEqual(extra_content);
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string).temperature).toBe(0.2);
  });
});
