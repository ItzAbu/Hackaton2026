// Fornitore finto con le regole di Azure (tools/azure-finto.mjs): la chiamata al suo indirizzo si ferma qui, prima della rete
import { afterEach, beforeEach, expect, test, vi } from "vitest";
// @ts-expect-error strumento senza tipi
import { azureRefusal, strictProblems } from "../../../tools/azure-finto.mjs";
import { buildApp } from "../app.js";
import { config, parseReasoning } from "../config.js";
import { authHeader } from "./upstream.js";

const AZURE = "https://risorsa.openai.azure.com/openai/v1";
const saved = { ...config.agentic };
let app: Awaited<ReturnType<typeof buildApp>>;
let seen: { url: string; headers: Record<string, string>; body: any; refused?: string }[] = [];

beforeEach(async () => {
  seen = [];
  vi.stubGlobal("fetch", async (url: string, init: { headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body);
    // OpenAI vuole la chiave altrove, ma ha le stesse regole sui campi; "altro" accetta tutto
    const refusal = url.includes("altro.example") ? undefined : azureRefusal(url.startsWith(AZURE) ? init.headers : { "api-key": "-" }, body);
    seen.push({ url, headers: init.headers, body, refused: refusal?.reason });
    return refusal ? new Response(`segreto: ${refusal.reason}`, { status: refusal.status }) : Response.json({ choices: [], usage: { total_tokens: 10 } });
  });
  Object.assign(config.agentic, saved, { llmBaseUrl: AZURE, llmApiKey: "chiave-sito", llmModel: "mio-deployment", llmMaxTokens: 1024, llmReasoning: "minimal", llmReasoningRooms: "low" });
  app = await buildApp({ logger: false });
});
afterEach(async () => {
  await app.close();
  Object.assign(config.agentic, saved);
  vi.unstubAllGlobals();
});

const messages = [{ role: "user", content: "ciao" }];
const ask = (payload: object = {}) => app.inject({ method: "POST", url: "/api/agentic/llm/chat/completions", payload: { messages, ...payload } });
const byok = (router: string, payload: object = {}) =>
  app.inject({ method: "POST", url: "/api/agentic/byok/chat/completions", headers: { authorization: "Bearer sua", "x-agentic-router": router }, payload: { model: "m", messages, ...payload } });

const object = (properties: object, more = {}) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false, ...more });
const format = (schema: object = object({ hints: { type: "array", items: { type: "string" } } })) => ({ type: "json_schema", json_schema: { name: "stanza", strict: true, schema } });
const tools = [{ type: "function", function: { name: "create_game", parameters: {} } }];

test("guida, strumenti e schema: Azure accetta la richiesta e la chiave sta solo in api-key", async () => {
  for (const payload of [{ temperature: 0.2, max_tokens: 500, stream: true }, { tools, tool_choice: "auto" }, { response_format: format() }, { tools, response_format: format() }]) {
    expect((await ask(payload)).statusCode).toBe(200);
  }
  expect(seen.map((s) => s.refused)).toEqual([undefined, undefined, undefined, undefined]);
  expect(seen[0].headers).toEqual({ "Content-Type": "application/json", "api-key": "chiave-sito" });
  expect(seen[0].body).toMatchObject({ model: "mio-deployment", reasoning_effort: "minimal", max_completion_tokens: 500 + 1024 });
  expect(seen.map((s) => s.body.max_completion_tokens)).toEqual([1524, 2048, 8192, 8192]);
  expect(seen.map((s) => s.body.reasoning_effort)).toEqual(["minimal", "minimal", "low", "low"]);
  expect(seen.map((s) => s.body.parallel_tool_calls)).toEqual([undefined, undefined, undefined, false]);
});

test("il margine del ragionamento conta nella stima del budget", async () => {
  config.agentic.dailyTokens = 2000; // 1024 di risposta e 1024 di ragionamento non ci stanno
  expect((await ask()).json().error).toBe("budget_exhausted");
  config.agentic.llmReasoning = undefined;
  config.agentic.llmBaseUrl = "https://altro.example/v1";
  expect((await ask()).statusCode).toBe(200);
  expect(seen[0].body).toEqual({ model: "mio-deployment", messages, max_tokens: 1024 });
});

test("l'host di Azure si riconosce dal suffisso esatto", () => {
  for (const url of [AZURE, "https://r.services.ai.azure.com/openai/v1"]) expect(authHeader(url, "k")).toEqual({ "api-key": "k" });
  for (const url of ["https://api.openai.com/v1", "https://openai.azure.com.altro.example/v1", "https://xopenai.azure.com/v1", "https://altro.example/x.openai.azure.com"]) {
    expect(authHeader(url, "k")).toEqual({ Authorization: "Bearer k" });
  }
});

test("schema: solo la forma json_schema strict, con un tetto; gli altri campi non passano", async () => {
  const huge = object(Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`campo${i}`, { type: "string", description: "x".repeat(200) }])));
  for (const response_format of [{ type: "json_object" }, { ...format(), type: "text" }, format(huge), format({ anyOf: [] }), { type: "json_schema", json_schema: { ...format().json_schema, strict: false } }]) {
    expect((await ask({ response_format })).statusCode).toBe(400);
  }
  expect(seen).toHaveLength(0);
  await ask({ response_format: { ...format(), altro: 1, json_schema: { ...format().json_schema, altro: 1 } }, reasoning_effort: "high", web_search_options: {} });
  expect(seen[0].body.response_format).toEqual(format());
  expect(seen[0].body).toMatchObject({ reasoning_effort: "low" });
  expect(seen[0].body).not.toHaveProperty("web_search_options");
});

test("BYOK: a un 400 un solo nuovo tentativo, senza i campi che i modelli che ragionano rifiutano", async () => {
  const router = "https://api.openai.com/v1";
  config.agentic.byokRouters = [router, AZURE];
  expect((await byok(router, { max_tokens: 50, temperature: 1 })).statusCode).toBe(200);
  expect(seen.map((s) => s.body)).toEqual([{ model: "m", messages, max_tokens: 50, temperature: 1 }, { model: "m", messages, max_completion_tokens: 50 }]);

  seen = [];
  const bad = { response_format: format({ type: "object" }) };
  const once = await byok(router, bad);
  expect([once.statusCode, seen.length]).toEqual([400, 1]); // niente da togliere, niente secondo invio
  expect(once.body).not.toContain("segreto");
  expect([(await byok(router, { ...bad, max_tokens: 5 })).statusCode, seen.length]).toEqual([400, 3]);

  seen = [];
  expect((await byok(AZURE)).statusCode).toBe(200);
  expect(seen[0].headers).toMatchObject({ "api-key": "sua" });
  expect(seen[0].headers).not.toHaveProperty("Authorization");
});

test("il finto rifiuta davvero ciò che Azure rifiuta", () => {
  const nest = (n: number): object => object({ a: n ? nest(n - 1) : { type: "string" } });
  const many = object(Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`c${i}`, { type: "string" }])));
  expect(strictProblems(nest(4))).toEqual([]);
  for (const schema of [nest(5), many, object({ a: { type: "string", maxLength: 3 } }), object({ a: { type: "string" } }, { required: [] }), object({}, { additionalProperties: true }), { anyOf: [object({})] }]) {
    expect(strictProblems(schema)).not.toEqual([]);
  }
  expect(azureRefusal({ authorization: "Bearer k" }, {})).toMatchObject({ status: 401 });
});

test("AGENTIC_LLM_REASONING: vuota o uno dei quattro valori", () => {
  expect([undefined, "", " Low "].map((v) => parseReasoning(v))).toEqual([undefined, undefined, "low"]);
  expect(() => parseReasoning("massimo")).toThrow("minimal, low, medium, high");
  expect(parseReasoning("", "low")).toBe("low");
});
