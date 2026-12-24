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
  answer = (res) => res.writeHead(200, { "Content-Type": "application/json" }).end('{"choices":[]}');
  Object.assign(config.agentic, saved, { byokRouters: [baseUrl], llmApiKey: "chiave-sito" });
  app = await buildApp({ logger: false });
});
afterEach(async () => {
  await app.close();
  Object.assign(config.agentic, saved);
});

const ask = (headers: Record<string, string> = {}, payload: object = {}) =>
  app.inject({
    method: "POST",
    url: "/api/agentic/byok/chat/completions",
    headers: { authorization: "Bearer visitatore", "x-agentic-router": `${baseUrl}/`, ...headers },
    payload: { model: "suo-modello", messages: [{ role: "user", content: "ciao" }], ...payload },
  });

test("inoltra solo la chiave del visitatore e il suo modello", async () => {
  const res = await ask({ cookie: "a=1", "x-altro": "1" });
  expect(res.json()).toEqual({ choices: [] });
  expect(seen[0].url).toBe("/v1/chat/completions");
  expect(seen[0].headers.authorization).toBe("Bearer visitatore");
  expect(seen[0].headers.cookie).toBeUndefined();
  expect(seen[0].headers["x-altro"]).toBeUndefined();
  expect(seen[0].body).toEqual({ model: "suo-modello", messages: [{ role: "user", content: "ciao" }] });
});

test("router fuori elenco, chiave o modello mancanti: 400 senza chiamate", async () => {
  const bad = [
    ask({ "x-agentic-router": `${baseUrl}/altro` }),
    ask({ "x-agentic-router": "" }),
    ask({ authorization: "" }),
    ask({ authorization: "Basic abc" }),
    ask({}, { model: undefined }),
  ];
  for (const res of await Promise.all(bad)) expect([res.statusCode, res.json().error]).toEqual([400, "validation_error"]);
  expect(seen).toHaveLength(0);
});

test("errore del router: il suo stato se riguarda chiave o credito, senza il corpo; redirect non seguito", async () => {
  for (const [status, ours] of [[400, 400], [401, 401], [402, 402], [403, 403], [404, 404], [429, 429], [422, 502], [500, 502]]) {
    answer = (res) => res.writeHead(status).end("chiave visitatore errata: segreto");
    const res = await ask();
    // Il numero nel messaggio lo legge web/src/company/ai/generate.ts
    expect([res.statusCode, res.json()]).toEqual([ours, { error: "upstream_error", message: `Il fornitore del modello ha risposto ${status}` }]);
  }
  seen = [];
  answer = (r) => r.writeHead(302, { Location: `${baseUrl}/altrove` }).end();
  expect((await ask()).statusCode).toBe(502);
  expect(seen).toHaveLength(1);
});

test("streaming inoltrato com'è", async () => {
  const sse = 'data: {"choices":[]}\n\ndata: [DONE]\n\n';
  answer = (res) => res.writeHead(200, { "Content-Type": "text/event-stream" }).end(sse);
  const res = await ask({}, { stream: true });
  expect(res.headers["content-type"]).toContain("text/event-stream");
  expect(res.body).toBe(sse);
});

test("30 richieste al minuto per IP", async () => {
  for (let i = 0; i < 30; i++) expect((await ask()).statusCode).toBe(200);
  expect((await ask()).json().error).toBe("rate_limited");
});
