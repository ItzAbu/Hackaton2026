// Origini di altri siti ammesse sul router del modello (AGENTIC_ROUTER_ORIGINS, docs/deploy.md)
import { afterAll, beforeAll, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config, parseRouterOrigins } from "../config.js";

const ROUTER = "/api/agentic/llm/chat/completions";
const BOARD = "https://bacheca.example";
const original = { ...config.agentic };
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});
afterAll(async () => {
  Object.assign(config.agentic, original);
  await app.close();
});

const preflight = (url: string, origin: string) =>
  app.inject({ method: "OPTIONS", url, headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });
const allowed = async (url: string, origin: string) => (await preflight(url, origin)).headers["access-control-allow-origin"] === origin;

it("elenco vuoto: il router è solo del nostro sito", async () => {
  config.agentic.routerOrigins = [];
  expect(await allowed(ROUTER, BOARD)).toBe(false);
  expect(await allowed(ROUTER, config.webUrl)).toBe(true);
});

it("origine in elenco: solo sul router, senza credenziali, anche sugli errori", async () => {
  config.agentic.routerOrigins = [BOARD];
  const pre = await preflight(ROUTER, BOARD);
  expect(pre.headers["access-control-allow-origin"]).toBe(BOARD);
  expect(pre.headers["access-control-allow-headers"]).toBe("Content-Type");
  expect(pre.headers["access-control-allow-credentials"]).toBeUndefined();
  expect(pre.headers.vary).toMatch(/Origin/);
  expect(await allowed(ROUTER, config.webUrl)).toBe(true);
  // Corpo non valido: la pagina deve poter leggere l'errore
  const bad = await app.inject({ method: "POST", url: ROUTER, headers: { origin: BOARD }, payload: {} });
  expect(bad.statusCode).toBeGreaterThanOrEqual(400);
  expect(bad.headers["access-control-allow-origin"]).toBe(BOARD);

  for (const url of ["/api/demo", "/api/login", "/api/agentic/byok/chat/completions", "/api/company/custom-games", "/api/health"]) {
    expect(await allowed(url, BOARD), url).toBe(false);
  }
});

it("origine non in elenco: nessun permesso, nemmeno per nomi simili", async () => {
  config.agentic.routerOrigins = [BOARD];
  for (const origin of ["https://altro.example", "http://bacheca.example", "https://bacheca.example:8443", "https://sub.bacheca.example", "https://bacheca.example.altro.example", "null"]) {
    expect(await allowed(ROUTER, origin), origin).toBe(false);
  }
});

it("variabile: solo origini esatte, http solo in locale e non in produzione", () => {
  expect(parseRouterOrigins(undefined, true)).toEqual([]);
  expect(parseRouterOrigins("https://a.example/, https://b.example:8443", true)).toEqual(["https://a.example", "https://b.example:8443"]);
  expect(parseRouterOrigins("http://localhost:8080,http://127.0.0.1:1,http://[::1]:2", false)).toHaveLength(3);
  for (const bad of ["*", "https://*.example", "https://a.example/pagina", "a.example", "null", "http://a.example", "https://user:x@a.example", "file:///x"]) {
    expect(() => parseRouterOrigins(bad, false), bad).toThrow("AGENTIC_ROUTER_ORIGINS");
  }
  expect(() => parseRouterOrigins("http://localhost:8080", true)).toThrow("AGENTIC_ROUTER_ORIGINS");
});
