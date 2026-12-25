import { createServer, type IncomingHttpHeaders, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";

const saved = { ...config.agentic };
let provider: Server;
let baseUrl: string;
let app: Awaited<ReturnType<typeof buildApp>>;
let seen: { url?: string; headers: IncomingHttpHeaders; body: any }[] = [];
let answer: (res: ServerResponse) => void;

const json = (body: object, status = 200) => (res: ServerResponse) => {
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
};
const SSE = 'data: {"choices":[{"delta":{"content":"ciao"}}]}\n\ndata: {"choices":[],"usage":{"total_tokens":5000}}\n\ndata: [DONE]\n\n';

beforeAll(async () => {
  provider = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      seen.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
      answer(res);
    });
  });
  await new Promise<void>((r) => provider.listen(0, "127.0.0.1", r));
  baseUrl = `http://127.0.0.1:${(provider.address() as AddressInfo).port}/v1`;
});
afterAll(() => {
  provider.closeAllConnections();
  provider.close();
});
beforeEach(async () => {
  seen = [];
  answer = json({ choices: [], usage: { total_tokens: 10 } });
  Object.assign(config.agentic, saved, { llmBaseUrl: baseUrl, llmApiKey: "chiave-sito", llmModel: "modello-sito", llmMaxTokens: 1024 });
  app = await buildApp({ logger: false });
});
afterEach(async () => {
  app.server.closeAllConnections(); // il test con la porta vera lascia connessioni aperte
  await app.close();
  Object.assign(config.agentic, saved);
});

const ask = (payload: object = {}, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url: "/api/agentic/llm/chat/completions", headers, payload: { messages: [{ role: "user", content: "ciao" }], ...payload } });

test("non configurato: 503", async () => {
  config.agentic.llmApiKey = "";
  const res = await ask();
  expect([res.statusCode, res.json().error]).toEqual([503, "llm_not_configured"]);
  expect(seen).toHaveLength(0);
});

test("modello e max_tokens imposti, header e campi in arrivo mai inoltrati", async () => {
  const res = await ask({ model: "altro", max_tokens: 9999, n: 5 }, { authorization: "Bearer visitatore", cookie: "a=1" });
  expect(res.statusCode).toBe(200);
  expect(res.json().usage.total_tokens).toBe(10);
  expect(seen[0].url).toBe("/v1/chat/completions");
  expect(seen[0].headers.authorization).toBe("Bearer chiave-sito");
  expect(seen[0].headers.cookie).toBeUndefined();
  expect(seen[0].body).toEqual({ messages: [{ role: "user", content: "ciao" }], model: "modello-sito", max_tokens: 1024 });
  await ask({ max_tokens: 7 });
  expect(seen[1].body.max_tokens).toBe(7);
});

test("corpo non valido o troppo grande", async () => {
  const msg = { role: "user", content: "x" };
  for (const payload of [{ messages: [] }, { messages: Array(61).fill(msg) }, { tools: Array(33).fill({}) }]) {
    const res = await ask(payload);
    expect([res.statusCode, res.json().error]).toEqual([400, "validation_error"]);
  }
  expect((await ask({ messages: [{ role: "user", content: "x".repeat(300_000) }] })).statusCode).toBe(413);
  expect(seen).toHaveLength(0);
});

test("solo testo: immagini e altri contenuti rifiutati, campi ignoti dei messaggi scartati", async () => {
  const image = { type: "image_url", image_url: { url: "https://altro.example/a.png" } };
  for (const content of [[image], [{ type: "text", text: "ciao" }, image], { url: "x" }]) {
    const res = await ask({ messages: [{ role: "user", content }] });
    expect([res.statusCode, res.json().error]).toEqual([400, "validation_error"]);
  }
  expect(seen).toHaveLength(0);
  const call = { id: "c1", type: "function", function: { name: "f", arguments: "{}" } };
  const messages = [
    { role: "user", content: [{ type: "text", text: "ciao" }] },
    { role: "assistant", content: null, tool_calls: [call] },
    { role: "tool", tool_call_id: "c1", content: "ok" },
  ];
  expect((await ask({ messages: messages.map((m) => ({ ...m, images: [image] })) })).statusCode).toBe(200);
  expect(seen[0].body.messages).toEqual(messages);
});

test("errori del fornitore: 502 senza il suo corpo, redirect non seguito", async () => {
  answer = json({ error: "segreto del fornitore" }, 401);
  const res = await ask();
  expect([res.statusCode, res.json().error]).toEqual([502, "upstream_error"]);
  expect(res.body).toContain("401");
  expect(res.body).not.toContain("segreto");

  answer = (r) => r.writeHead(307, { Location: `${baseUrl}/altrove` }).end();
  expect((await ask()).statusCode).toBe(502);
  expect(seen).toHaveLength(2);
});

test("fornitore lento: 504", async () => {
  config.agentic.timeoutMs = 100;
  answer = () => {};
  const res = await ask();
  expect([res.statusCode, res.json().error]).toEqual([504, "upstream_timeout"]);
});

test("streaming inoltrato com'è, con include_usage e token nel budget", async () => {
  // due stime (circa 1050 l'una) ci starebbero: il secondo rifiuto viene dai 5000 token veri
  config.agentic.dailyTokens = 3000;
  answer = (res) => res.writeHead(200, { "Content-Type": "text/event-stream" }).end(SSE);
  const res = await ask({ stream: true });
  expect(res.headers["content-type"]).toContain("text/event-stream");
  expect(res.body).toBe(SSE);
  expect(seen[0].body.stream_options).toEqual({ include_usage: true });
  const over = await ask();
  expect([over.statusCode, over.json().error]).toEqual([429, "budget_exhausted"]);
  expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
});

test("i token si contano anche se il visitatore chiude lo stream", async () => {
  config.agentic.dailyTokens = 3000;
  answer = (res) => {
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write(SSE.slice(0, 20));
    setTimeout(() => res.end(SSE.slice(20)), 200);
  };
  const url = await app.listen({ port: 0, host: "127.0.0.1" });
  const abort = new AbortController();
  const res = await fetch(`${url}/api/agentic/llm/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "ciao" }], stream: true }),
    signal: abort.signal,
  });
  expect(res.status).toBe(200);
  await res.body!.getReader().read();
  abort.abort();
  await new Promise((r) => setTimeout(r, 400));
  expect((await ask()).json().error).toBe("budget_exhausted");
});

test("i token si prenotano prima della chiamata, poi contano quelli veri", async () => {
  config.agentic.dailyTokens = 1500; // una stima ci sta, due no
  // la prima risposta resta ferma finché la seconda richiesta non è stata giudicata
  const reply = answer;
  let release = () => {};
  const arrived = new Promise<void>((resolve) => { answer = (res) => { release = () => reply(res); resolve(); }; });
  const first = ask().then((r) => r); // light-my-request parte solo con then
  await arrived;
  answer = reply;
  expect((await ask()).statusCode).toBe(429);
  release();
  expect((await first).statusCode).toBe(200);
  expect(seen).toHaveLength(1);
  expect((await ask()).statusCode).toBe(200); // spesi 10, non la stima
});

test("tetto di token al giorno per IP", async () => {
  process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP = "1500";
  try {
    answer = json({ choices: [], usage: { total_tokens: 1400 } });
    const from = (remoteAddress: string) =>
      app.inject({ method: "POST", url: "/api/agentic/llm/chat/completions", remoteAddress, payload: { messages: [{ role: "user", content: "ciao" }] } });
    expect((await from("10.0.0.1")).statusCode).toBe(200);
    expect((await from("10.0.0.1")).json().error).toBe("budget_exhausted");
    expect((await from("10.0.0.2")).statusCode).toBe(200);
  } finally {
    delete process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP;
  }
});

test("CLIENT_IP_HEADER: ogni visitatore ha i suoi token anche dietro un proxy", async () => {
  process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP = "1500";
  config.clientIpHeader = "x-real-ip";
  try {
    answer = json({ choices: [], usage: { total_tokens: 1400 } });
    const from = async (ip: string) => (await ask({}, { "x-real-ip": ip })).statusCode;
    expect([await from("203.0.113.1"), await from("203.0.113.1"), await from("203.0.113.2")]).toEqual([200, 429, 200]);
  } finally {
    config.clientIpHeader = "";
    delete process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP;
  }
});

test("budget di richieste e limite per IP", async () => {
  config.agentic.dailyRequests = 1;
  expect((await ask()).statusCode).toBe(200);
  expect((await ask()).json().error).toBe("budget_exhausted");
  for (let i = 0; i < 38; i++) await ask();
  const limited = await ask();
  expect([limited.statusCode, limited.json().error]).toEqual([429, "rate_limited"]);
  expect(limited.headers["retry-after"]).toBeDefined();
});

test("modo finto: chiamata a strumento, risposta finale, stream", async () => {
  Object.assign(config.agentic, { llmBaseUrl: "mock", llmApiKey: "", llmModel: "" });
  const tools = [
    {
      type: "function",
      function: {
        name: "list_rooms",
        parameters: { type: "object", required: ["level", "role", "n"], properties: { level: { enum: ["a", "b"] }, role: { type: "string" }, n: { type: "integer" } } },
      },
    },
  ];
  const call = (await ask({ tools })).json().choices[0];
  expect(call.finish_reason).toBe("tool_calls");
  expect(call.message.tool_calls[0].function.name).toBe("list_rooms");
  expect(JSON.parse(call.message.tool_calls[0].function.arguments)).toEqual({ level: "a", role: "ciao", n: 1 });

  const messages = [{ role: "user", content: "ciao" }, call.message, { role: "tool", content: "r".repeat(700) }];
  expect((await ask({ tools, messages })).json().choices[0].message.content).toBe("[mock] " + "r".repeat(600));
  expect((await ask()).json().choices[0].message.content).toBe("[mock] ciao");

  const stream = await ask({ tools, stream: true });
  expect(stream.headers["content-type"]).toContain("text/event-stream");
  expect(stream.body).toContain('"tool_calls":[{"index":0');
  expect(stream.body.endsWith("data: [DONE]\n\n")).toBe(true);
  expect(seen).toHaveLength(0);
});

test("modo finto: strumento nominato, campi da JSON, enum trovato nel testo", async () => {
  Object.assign(config.agentic, { llmBaseUrl: "mock", llmApiKey: "", llmModel: "" });
  const tool = (name: string, properties: object) => ({ type: "function", function: { name, parameters: { type: "object", required: Object.keys(properties), properties } } });
  const tools = [tool("room_catalog", { role: { type: "string", enum: ["sviluppatore", "elettricista"] } }), tool("training_advisor", { inquiry: { type: "string" } })];
  const first = (content: string) => ask({ tools, messages: [{ role: "user", content }] }).then((r) => r.json().choices[0].message.tool_calls[0].function);

  expect(await first("Stanze per un Elettricista?")).toEqual({ name: "room_catalog", arguments: JSON.stringify({ role: "elettricista" }) });
  expect(await first("chiedi a training_advisor dei corsi")).toEqual({ name: "training_advisor", arguments: JSON.stringify({ inquiry: "chiedi a training_advisor dei corsi" }) });
  expect(await first('{"role":"sviluppatore"}')).toEqual({ name: "room_catalog", arguments: JSON.stringify({ role: "sviluppatore" }) });
});

test("router del sito: solo strumenti di tipo function, mai quelli del fornitore", async () => {
  const res = await ask({ tools: [{ type: "web_search_preview" }] });
  expect(res.statusCode).toBe(400);
  expect(seen).toHaveLength(0);
});
