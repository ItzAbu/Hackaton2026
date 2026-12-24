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
});
