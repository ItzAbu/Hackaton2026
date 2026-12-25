// File pubblici della guida agentica, CORS e CSP (docs/agentic-web.md)
import { existsSync, readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { gameMinutes } from "./mcp.js";
import { PUBLIC_AGENTIC_PATHS } from "./public.js";

const original = { ...config.agentic };
const origin = config.webUrl.replace(/\/+$/, "");
let app: Awaited<ReturnType<typeof buildApp>>;
const get = async (url: string) => (await app.inject(url)).json();
const preflight = (url: string, method: string, from = "https://altro.example") =>
  app.inject({ method: "OPTIONS", url, headers: { origin: from, "access-control-request-method": method } });

beforeAll(async () => {
  app = await buildApp({ logger: false });
});
afterEach(() => {
  Object.assign(config.agentic, original);
});
afterAll(() => app.close());

describe("file pubblici", () => {
  it.each(PUBLIC_AGENTIC_PATHS)("%s: GET, HEAD e OPTIONS aperti a tutti, senza cookie", async (url) => {
    for (const method of ["GET", "HEAD"] as const) {
      const res = await app.inject({ method, url, headers: { origin: "https://altro.example" } });
      expect(res.statusCode).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBe("*");
      expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
      expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
      expect(res.headers["content-type"]).toBe("application/json; charset=utf-8");
      expect(res.headers["cache-control"]).toBe("public, max-age=300");
      expect(res.headers["set-cookie"]).toBeUndefined();
    }
    const pre = await preflight(url, "GET");
    expect(pre.statusCode).toBe(204);
    expect(pre.headers["access-control-allow-origin"]).toBe("*");
    expect(pre.headers["access-control-allow-methods"]).toBe("GET, HEAD, OPTIONS");
    expect((await app.inject({ method: "POST", url })).statusCode).toBe(404);
  });

  it("manifest: indirizzi da WEB_URL e stato del modello", async () => {
    Object.assign(config.agentic, { llmBaseUrl: "", llmApiKey: "", llmModel: "", denyOrigins: [] });
    const empty = await get("/agent-manifest.json");
    expect(empty.networks[0]).toMatchObject({ name: "skillescape_guide", front_man: "guide", hocon: "./agents/skillescape_guide.network.json" });
    expect(empty.llm_router).toEqual({
      base_url: `${origin}/api/agentic/llm`,
      model: null,
      available: false,
      mock: false,
      publisher_funded: false,
      byok_router: `${origin}/api/agentic/byok`,
    });
    expect(empty.peer_policy.deny_origins).toEqual([]);
    expect(empty.deployment.public_mcp).toBe(`${origin}/api/agentic/mcp`);

    Object.assign(config.agentic, { llmBaseUrl: "https://llm.example/v1", llmModel: "m1", denyOrigins: ["https://no.example"] });
    const noKey = await get("/agent-manifest.json");
    expect(noKey.llm_router).toMatchObject({ model: "m1", available: false, publisher_funded: false });
    expect(noKey.peer_policy.deny_origins).toEqual(["https://no.example"]);
    config.agentic.llmApiKey = "segreta";
    const ready = await app.inject("/agent-manifest.json");
    expect(ready.json().llm_router).toMatchObject({ model: "m1", available: true, mock: false, publisher_funded: true });
    expect(ready.body).not.toContain("segreta");
    expect(ready.body).not.toContain("llm.example");

    Object.assign(config.agentic, { llmBaseUrl: "mock", llmApiKey: "", llmModel: "" });
    expect((await get("/agent-manifest.json")).llm_router).toMatchObject({ model: "mock", available: true, mock: true, publisher_funded: false });
  });

  it("rete: due agenti e MCP del sito; il sito dei corsi solo se c'è", async () => {
    config.agentic.peerTrainingUrl = "";
    const net = await get("/agents/skillescape_guide.network.json");
    const [guide, planner] = net.tools;
    expect([guide.name, planner.name]).toEqual(["guide", "assessment_planner"]);
    expect(guide.tools).toEqual(["assessment_planner"]);
    expect(guide.instructions).toContain("a person always makes the decision");
    expect(planner.instructions).toContain("Call plan_assessment once");
    expect(planner.tools).toEqual([{ url: `${origin}/api/agentic/mcp`, tools: ["plan_assessment"] }]);
    expect(JSON.stringify(net)).not.toMatch(/training course|link_slots|link_labels/);

    const peer = "https://corsi.example/sito/training_advisor";
    config.agentic.peerTrainingUrl = peer;
    const linked = await get("/agents/skillescape_guide.network.json");
    expect(linked.tools[0].tools).toEqual(["assessment_planner", peer]);
    expect(linked.tools[0].instructions).toContain("call training_advisor and tell the user");
    expect(linked.link_labels[peer]).toContain("training courses");
  });

  it("la guida conosce i prezzi e i limiti del listino, i giorni di invito e di conservazione", async () => {
    const [guide] = (await get("/agents/skillescape_guide.network.json")).tools;
    const plans = readFileSync(new URL("../../../web/src/company/plans.ts", import.meta.url), "utf8");
    const listed = [...plans.matchAll(/name: "(\w+)", yearlyPriceEur: (\d+), candidatesPerMonth: (\w+), games: (\w+)/g)];
    expect(listed).toHaveLength(3);
    for (const [, name, price, candidates, games] of listed)
      expect(guide.instructions).toContain(`${name} ${price} euros (${candidates === "null" ? "no limits" : `${candidates} candidates a month, ${games} games`})`);
    expect(guide.instructions).toContain(`lasts ${config.inviteTtlDays} days`);
    expect(guide.instructions).toContain(`${config.retentionDays} days after the end`);
    expect(guide.instructions).toContain(`${origin}/demo`);
    expect(guide.instructions).toContain("say that you do not know");
  });

  it("la guida conosce le funzioni nuove, e le lezioni che cita esistono", async () => {
    const [guide] = (await get("/agents/skillescape_guide.network.json")).tools;
    for (const fact of ["Without 3D", "25% or 50% more time", "The system never suggests an outcome", "asks for a review by a person",
      "Access log", "open position", "recruiter", "only in the demo, the player sees the score", `${origin}/impara:`])
      expect(guide.instructions).toContain(fact);
    const lessons = [...guide.instructions.matchAll(/\/impara\/(\w+)/g)].map((m) => m[1]);
    expect(lessons).toEqual(["luce", "rete"]);
    for (const id of lessons) expect(existsSync(new URL(`../../../web/src/learn/lessons/${id}.ts`, import.meta.url))).toBe(true);
  });

  it("tempi detti dal sito e dalla guida: mai meno di quelli delle stanze, anche con gli impianti accesi", async () => {
    const read = (file: string) => readFileSync(new URL(`../../../web/src/company/landing/${file}`, import.meta.url), "utf8");
    const [guide] = (await get("/agents/skillescape_guide.network.json")).tools;
    const full = Math.max(gameMinutes("sviluppatore"), gameMinutes("elettricista"));
    const demo = Math.max(gameMinutes("demo-sviluppatore"), gameMinutes("demo-elettricista"));
    expect(guide.instructions).toContain(`five rooms each, ${full} minutes at most`);
    expect(guide.instructions).toContain(`${demo} minutes at most, no account`);
    expect(Number(read("faq.ts").match(/(\d+) minutes at most/)![1])).toBeGreaterThanOrEqual(full);
    expect(Number(read("texts.ts").match(/trial rooms: (\d+)/)![1])).toBeGreaterThanOrEqual(demo);
  });

  it("links.json con e senza la rete collegata", async () => {
    config.agentic.peerTrainingUrl = "";
    expect(await get("/links.json")).toEqual({ version: 1, networks: { skillescape_guide: {} } });
    config.agentic.peerTrainingUrl = "https://corsi.example/training_advisor";
    expect(await get("/links.json")).toEqual({
      version: 1,
      networks: { skillescape_guide: { training_advisor: "https://corsi.example/training_advisor" } },
    });
  });
});

describe("CORS e CSP", () => {
  it("MCP aperto anche in preflight", async () => {
    const res = await preflight("/api/agentic/mcp", "POST");
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("*");
    expect(res.headers["access-control-allow-methods"]).toBe("POST, OPTIONS");
    expect(res.headers["access-control-allow-headers"]).toBe("Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id");
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
  });

  it("il resto solo per il nostro sito", async () => {
    for (const url of ["/api/health", "/api/agentic/llm/chat/completions", "/api/agentic/byok/chat/completions"]) {
      expect((await preflight(url, "POST")).headers["access-control-allow-origin"]).toBe(config.webUrl);
    }
    const res = await app.inject({ url: "/api/health", headers: { origin: "https://altro.example" } });
    expect(res.headers["access-control-allow-origin"]).toBe(config.webUrl);
    expect(res.headers["cross-origin-resource-policy"]).toBe("same-origin");
  });

  it("connect-src: https: sempre, localhost solo fuori produzione", async () => {
    const csp = (await app.inject("/api/health")).headers["content-security-policy"];
    expect(csp).toContain("connect-src 'self' https: http://localhost:* http://127.0.0.1:*;");
    const { isProduction } = config;
    config.isProduction = true;
    const prod = await buildApp({ logger: false });
    config.isProduction = isProduction;
    expect((await prod.inject("/api/health")).headers["content-security-policy"]).toContain("connect-src 'self' https:;");
    await prod.close();
  });
});
