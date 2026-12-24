// La nostra IA per le aziende: chi può usarla, il conto delle creazioni e la pagina dell'amministratore.
// Il fornitore è finto (tools/azure-finto.mjs): la chiamata si ferma prima della rete.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error strumento senza tipi
import { azureRefusal } from "../../../tools/azure-finto.mjs";
import { resetBudget } from "../agentic/site-model.js";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { thisMonth } from "../services/plans.js";
import { get, post, registerCompany } from "./test-helpers.js";

const prefix = `test-ai-${Date.now()}`;
const KEY = "chiave-segretissima-9876";
const CHAT = "/api/company/ai/chat/completions";
const messages = [{ role: "user", content: "Scrivi una stanza" }];
const response_format = { type: "json_schema", json_schema: { name: "room", strict: true, schema: { type: "object", properties: { title: { type: "string" } }, required: ["title"], additionalProperties: false } } };
const saved = { ...config.agentic };
type Reply = () => Response | Promise<Response>;
const good: Reply = () => Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"title":"La sala"}' } }], usage: { total_tokens: 500 } });
const broken: Reply = () => new Response("segreto", { status: 500 });

let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string>;
let admin: Record<string, string>;
let id = "";
let n = 0;
let seen: { headers: Record<string, string>; body: any }[] = [];
let answer: Reply;

const uuid = () => crypto.randomUUID();
const ask = (creation: string = uuid(), payload: object = {}, headers: Record<string, string> = auth) =>
  post(app, CHAT, { messages, response_format, ...payload }, { ...headers, ...(creation && { "x-creation-id": creation }) });
const used = async (company = id) => (await prisma.usage.findUnique({ where: { companyId_month: { companyId: company, month: thisMonth() } } }))?.aiCreations ?? 0;
const setUsed = (aiCreations: number) =>
  prisma.usage.upsert({ where: { companyId_month: { companyId: id, month: thisMonth() } }, create: { companyId: id, month: thisMonth(), aiCreations }, update: { aiCreations } });
const code = (res: any) => [res.statusCode, res.json().error];
const flip = (target: string, on: boolean) => post(app, "/api/admin/ai/switch", { target, on }, admin);
async function company() {
  const email = `${prefix}-${n++}@example.com`;
  const headers = await registerCompany(app, email);
  const row = await prisma.company.update({ where: { email }, data: { plan: "starter", aiEnabled: true } });
  return { headers, id: row.id };
}

beforeAll(async () => {
  app = await buildApp({ logger: false });
  const row = await prisma.admin.create({ data: { email: `${prefix}-admin@example.com`, passwordHash: "x" } });
  admin = { authorization: `Bearer ${signToken(app, row.id, "admin")}` };
});
beforeEach(async () => {
  await prisma.rateLimitHit.deleteMany();
  await prisma.aiSwitch.deleteMany();
  resetBudget();
  Object.assign(config.agentic, saved, { llmBaseUrl: "https://risorsa.openai.azure.com/openai/v1", llmApiKey: KEY, llmModel: "mio-deployment", llmReasoning: "minimal", llmReasoningRooms: "low" });
  seen = [];
  answer = good;
  vi.stubGlobal("fetch", async (_url: string, init: { headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body);
    seen.push({ headers: init.headers, body });
    const refusal = azureRefusal(init.headers, body);
    return refusal ? new Response(refusal.reason, { status: refusal.status }) : answer();
  });
  ({ headers: auth, id } = await company());
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
afterAll(async () => {
  Object.assign(config.agentic, saved);
  await prisma.aiSwitch.deleteMany();
  await prisma.company.deleteMany({ where: { email: { startsWith: prefix } } });
  await prisma.admin.deleteMany({ where: { email: { startsWith: prefix } } });
  await app.close();
  await prisma.$disconnect();
});

describe("richiesta", () => {
  it("parte con la chiave, il modello e il ragionamento del sito; torna solo il testo", async () => {
    const res = await ask(undefined, { model: "altro", temperature: 1, tools: [{ type: "function", function: { name: "x" } }], stream: true, reasoning_effort: "high" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: '{"title":"La sala"}' } }] });
    expect(seen[0]!.headers["api-key"]).toBe(KEY);
    expect(seen[0]!.body).toEqual({ messages, response_format, model: "mio-deployment", max_completion_tokens: 8192, reasoning_effort: "low" });
  });

  it("senza schema, senza id o con un id che non è un uuid: 400 e niente si conta", async () => {
    for (const res of [await ask(uuid(), { response_format: undefined }), await ask(uuid(), { response_format: { type: "text" } }), await ask(""), await ask("abc")]) {
      expect(code(res)).toEqual([400, "validation_error"]);
    }
    expect([seen.length, await used()]).toEqual([0, 0]);
  });

  it("serve l'accesso di un'azienda, e quella della demo resta fuori", async () => {
    for (const headers of [{}, admin]) expect(code(await ask(uuid(), {}, headers))).toEqual([401, "unauthorized"]);
    const { email } = await prisma.company.findUniqueOrThrow({ where: { id } });
    const demo = config.demoCompanyEmail;
    config.demoCompanyEmail = email;
    try {
      expect(code(await ask())).toEqual([403, "forbidden"]);
    } finally {
      config.demoCompanyEmail = demo;
    }
    expect(seen).toHaveLength(0);
  });
});

describe("conto delle creazioni", () => {
  it("lo stesso id conta una volta, per 3 richieste al massimo; un id nuovo ne conta un'altra", async () => {
    const one = uuid();
    expect([(await ask(one)).statusCode, (await ask(one.toUpperCase())).statusCode, (await ask(one)).statusCode]).toEqual([200, 200, 200]);
    expect(await used()).toBe(1);
    expect(code(await ask(one))).toEqual([409, "conflict"]);
    expect(seen).toHaveLength(3);
    await ask();
    expect(await used()).toBe(2);
  });

  it("l'id di un'altra azienda non regala nulla: conta una creazione a chi lo usa", async () => {
    const one = uuid();
    await ask(one);
    const other = await company();
    expect((await ask(one, {}, other.headers)).statusCode).toBe(200);
    expect([await used(), await used(other.id)]).toEqual([1, 1]);
    const third = await company();
    await prisma.company.update({ where: { id: third.id }, data: { aiEnabled: false } });
    expect(code(await ask(one, {}, third.headers))).toEqual([403, "ai_not_enabled"]);
  });

  it("se il modello non dà nulla la creazione torna, e si può riprovare con lo stesso id", async () => {
    const one = uuid();
    const cases: [Reply, number, string][] = [
      [broken, 502, "upstream_error"],
      [() => new Response("no", { status: 400 }), 502, "upstream_error"],
      [() => Promise.reject(new TypeError("rete")), 502, "upstream_error"],
      [() => Promise.reject(new DOMException("tempo", "TimeoutError")), 504, "upstream_timeout"],
      [() => new Response("non è json"), 502, "upstream_error"],
      [() => Response.json({ choices: [{ finish_reason: "content_filter", message: { content: "a metà" } }] }), 422, "ai_refused"],
      [() => Response.json({ choices: [{ finish_reason: "stop", message: { content: null, refusal: "no" } }] }), 422, "ai_refused"],
      [() => Response.json({ choices: [{ finish_reason: "length", message: { content: "" } }] }), 502, "ai_empty"],
    ];
    for (const [reply, status, error] of cases) {
      answer = reply;
      const res = await ask(one);
      expect(code(res)).toEqual([status, error]);
      expect(res.json().message).toContain("non è stata contata");
      expect(res.body).not.toMatch(/segreto|a metà/);
      expect(await used()).toBe(0);
    }
    answer = good;
    expect((await ask(one)).statusCode).toBe(200);
    expect(await used()).toBe(1);
  });

  it("se fallisce la correzione la creazione resta contata: la prima risposta c'è stata", async () => {
    const one = uuid();
    await ask(one);
    answer = broken;
    const res = await ask(one);
    expect(code(res)).toEqual([502, "upstream_error"]);
    expect(res.json().message).not.toContain("contata");
    expect(await used()).toBe(1);
    answer = good;
    expect([(await ask(one)).statusCode, (await ask(one)).statusCode]).toEqual([200, 409]);
  });

  it("richieste insieme con lo stesso id: una sola va al modello, e il suo errore non rende gratis le altre", async () => {
    for (const [reply, first] of [[good, 200], [broken, 502]] as const) {
      seen = [];
      const one = uuid();
      let release = () => {};
      const gate = new Promise<void>((r) => { release = r; });
      answer = async () => { await gate; return reply(); };
      const before = await used();
      const done: number[] = [];
      const all = Array.from({ length: 4 }, () => ask(one).then((r) => done.push(r.statusCode)));
      await vi.waitFor(() => expect(done).toEqual([409, 409, 409]), { timeout: 8000 }); // la prima aspetta ancora il modello
      release();
      await Promise.all(all);
      expect(done[3]).toBe(first);
      expect(seen).toHaveLength(1);
      expect((await used()) - before).toBe(first === 200 ? 1 : 0);
    }
  }, 20_000);

  it("richieste insieme con id diversi non superano il limite, e quelle fallite tornano tutte", async () => {
    await setUsed(7);
    const results = await Promise.all(Array.from({ length: 8 }, () => ask()));
    expect(results.filter((r) => r.statusCode === 200)).toHaveLength(3);
    expect(await used()).toBe(10);
    const over = results.find((r) => r.statusCode !== 200)!;
    expect(code(over)).toEqual([403, "plan_limit"]);
    expect(over.json().message).toMatch(/riparte il 1 /);
    expect(over.json().limit).toMatchObject({ resource: "aiCreations", used: 10, max: 10, resetsOn: expect.stringMatching(/-01$/) });

    await setUsed(4);
    answer = broken;
    await Promise.all(Array.from({ length: 6 }, () => ask()));
    expect(await used()).toBe(4);
  }, 20_000);

  it("server fermato a metà: dopo 10 minuti la creazione torna, una volta sola; la correzione a metà non torna", async () => {
    await setUsed(3);
    const row = { companyId: id, month: thisMonth(), runningSince: new Date(Date.now() - 11 * 60_000) };
    const [lost, given] = [uuid(), uuid()];
    await prisma.aiCreation.createMany({ data: [{ ...row, id: lost }, { ...row, id: given, delivered: true }, { ...row, id: uuid(), runningSince: new Date() }] });
    const views = await Promise.all([get(app, "/api/company/ai", auth), get(app, "/api/company/ai", auth)]);
    expect(views.map((v) => v.statusCode)).toEqual([200, 200]);
    expect([await used(), (await get(app, "/api/company/ai", auth)).json().left]).toEqual([2, 8]);
    expect((await ask(given)).statusCode).toBe(200);
    expect(await used()).toBe(2);
  });

  it("dopo un giorno l'id si dimentica: riusarlo conta una creazione nuova", async () => {
    const one = uuid();
    await ask(one);
    await prisma.aiCreation.updateMany({ where: { companyId: id }, data: { createdAt: new Date(Date.now() - 25 * 3_600_000) } });
    expect((await ask(one)).statusCode).toBe(200);
    expect(await used()).toBe(2);
  });
});

describe("quando non si può usare", () => {
  it("non attiva, sospesa, non configurata, spenta, budget finito: errore suo, e niente si conta", async () => {
    const status = async () => (await get(app, "/api/company/ai", auth)).json().problem?.error ?? null;
    expect(await status()).toBeNull();
    await prisma.company.update({ where: { id }, data: { aiEnabled: false } });
    const off = await ask();
    expect(code(off)).toEqual([403, "ai_not_enabled"]);
    expect(off.json().message).toContain("Impostazioni");
    expect(await status()).toBe("ai_not_enabled");
    await prisma.company.update({ where: { id }, data: { aiEnabled: true, planStatus: "suspended" } });
    expect(code(await ask())).toEqual([403, "plan_suspended"]);
    expect(await status()).toBe("plan_suspended");
    await prisma.company.update({ where: { id }, data: { planStatus: "active" } });

    const url = config.agentic.llmBaseUrl;
    for (const llmBaseUrl of ["", "mock"]) {
      config.agentic.llmBaseUrl = llmBaseUrl;
      expect([code(await ask()), await status()]).toEqual([[503, "llm_not_configured"], "llm_not_configured"]);
    }
    config.agentic.llmBaseUrl = url;

    await flip("companies", false);
    expect([code(await ask()), await status()]).toEqual([[503, "ai_off"], "ai_off"]);
    await flip("companies", true);

    config.agentic.dailyTokens = 5000;
    const budget = await ask();
    expect(code(budget)).toEqual([429, "budget_exhausted"]);
    expect(budget.json().message).toMatch(/richieste di oggi.*non è stata contata/);
    expect(Number(budget.headers["retry-after"])).toBeGreaterThan(0);
    expect([seen.length, await used()]).toEqual([0, 0]);
  });
});

describe("amministratore", () => {
  it("stato, consumo di oggi e aziende, senza la chiave né un suo pezzo", async () => {
    await ask();
    const res = await get(app, "/api/admin/ai", admin);
    expect(res.json()).toMatchObject({
      configured: true, host: "risorsa.openai.azure.com", model: "mio-deployment", reasoning: { guide: "minimal", rooms: "low" },
      switches: { companies: true, guide: true }, history: [], today: { requests: 1, tokens: 500, maxTokens: config.agentic.dailyTokens },
    });
    expect(res.json().companies).toContainEqual({ id, name: "Test Srl", enabled: true, requested: false, used: 1, max: 10 });
    for (const part of [KEY, KEY.slice(0, 6), KEY.slice(-4)]) expect(res.body).not.toContain(part);
  });

  it("solo l'amministratore; valori sbagliati rifiutati", async () => {
    for (const res of [await get(app, "/api/admin/ai", auth), await post(app, "/api/admin/ai/switch", { target: "guide", on: false }, auth), await post(app, "/api/admin/ai/test", undefined, auth)]) expect(res.statusCode).toBe(401);
    for (const body of [{ target: "altro", on: true }, { target: "guide", on: "no" }, { target: "guide", on: true, key: "x" }]) {
      expect((await post(app, "/api/admin/ai/switch", body, admin)).statusCode).toBe(400);
    }
  });

  it("i due interruttori sono separati, valgono subito e restano nello storico con chi e quando", async () => {
    const guide = () => post(app, "/api/agentic/llm/chat/completions", { messages });
    expect((await flip("guide", false)).json().switches).toEqual({ companies: true, guide: false });
    expect([code(await guide()), (await ask()).statusCode]).toEqual([[503, "llm_not_configured"], 200]);
    await flip("guide", false); // già spento: niente riga in più
    await flip("companies", false);
    const view = (await flip("guide", true)).json();
    expect([(await guide()).statusCode, code(await ask())]).toEqual([200, [503, "ai_off"]]);
    expect(view.history.map((h: any) => [h.target, h.on, h.changedBy])).toEqual([["guide", true], ["companies", false], ["guide", false]].map((h) => [...h, `${prefix}-admin@example.com`]));
    expect(Date.now() - Date.parse(view.history[0].createdAt)).toBeLessThan(60_000);
  });

  it("prova della connessione: una ogni 10 secondi, e dice che cosa correggere", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const test = async () => { vi.setSystemTime(Date.now() + 11_000); return post(app, "/api/admin/ai/test", undefined, admin); };
    answer = () => Response.json({ choices: [{ message: { content: '{"result":42}' } }], usage: { total_tokens: 60 } });
    expect((await test()).json()).toMatchObject({ ok: true });
    expect(code(await post(app, "/api/admin/ai/test", undefined, admin))).toEqual([429, "rate_limited"]);
    expect(seen).toHaveLength(1);
    answer = () => new Response(KEY, { status: 404 });
    const wrong = await test();
    expect(wrong.json()).toEqual({ ok: false, message: expect.stringContaining("deployment") });
    expect(wrong.body).not.toContain(KEY);
    config.agentic.llmApiKey = "";
    expect(code(await test())).toEqual([503, "llm_not_configured"]);
  });

  it("l'azienda chiede la nostra IA, l'amministratore lo vede e accendendola chiude la richiesta", async () => {
    await prisma.company.update({ where: { id }, data: { aiEnabled: false } });
    const request = () => post(app, "/api/company/plan/request", { ai: true }, auth);
    expect((await request()).json()).toMatchObject({ aiRequested: true, aiEnabled: false, planRequested: null });
    const row = async () => (await get(app, "/api/admin/ai", admin)).json().companies.find((c: any) => c.id === id);
    expect(await row()).toMatchObject({ enabled: false, requested: true });
    await app.inject({ method: "PATCH", url: `/api/admin/companies/${id}/plan`, payload: { aiEnabled: true }, headers: admin });
    expect(await row()).toMatchObject({ enabled: true, requested: false });
    expect(code(await request())).toEqual([409, "conflict"]);
  });
});
