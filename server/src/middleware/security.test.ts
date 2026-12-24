// IP mai nel database, limiti per IP in memoria, log senza query, proxy fidati, header uguali su Netlify
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp, logPath } from "../app.js";
import { config, parseTrustProxy } from "../config.js";
import { prisma } from "../db/client.js";
import { clientIp, ipLimit, registerWindowGuard } from "./rate-limit.js";

const demoEmail = `test-sec-${Date.now()}@example.com`;
const original = { demo: config.demoCompanyEmail, proxy: config.trustProxy };
type App = Awaited<ReturnType<typeof buildApp>>;
let app: App;
const demo = (remoteAddress: string, a: App = app, headers = {}) =>
  a.inject({ method: "POST", url: "/api/demo", payload: { role: "pirata" }, remoteAddress, headers });

beforeAll(async () => {
  config.demoCompanyEmail = demoEmail;
  app = await buildApp({ logger: false });
});
afterEach(() => prisma.rateLimitHit.deleteMany());
afterAll(async () => {
  config.demoCompanyEmail = original.demo;
  config.trustProxy = original.proxy;
  await prisma.company.deleteMany({ where: { email: demoEmail } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: "test-sec-reg-" } } });
  await app.close();
  await prisma.$disconnect();
});

describe("limiti per IP", () => {
  it("conta per IP, raggruppa IPv6 per /64 e riparte dopo la finestra", async () => {
    const check = ipLimit(2, 100);
    const hit = (ip: string) => () => check({ ip } as any);
    hit("2001:db8::1")();
    hit("2001:db8::2")();
    expect(hit("2001:db8::3")).toThrow(expect.objectContaining({ status: 429 }));
    expect(hit("10.0.0.1")).not.toThrow();
    await new Promise((r) => setTimeout(r, 130));
    expect(hit("2001:db8::3")).not.toThrow();
  });

  it("demo: 60 per IP, poi 429 solo per quell'IP; nel database una sola riga senza IP", async () => {
    for (let i = 0; i < 60; i++) expect((await demo("203.0.113.7")).statusCode).toBe(400);
    const blocked = await demo("203.0.113.7");
    expect(blocked.statusCode).toBe(429);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    expect((await demo("203.0.113.8")).statusCode).toBe(400);
    const rows = await prisma.rateLimitHit.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].count).toBe(61); // la richiesta bloccata non arriva al database
  }, 60_000);

  it("demo: tetto complessivo di 200 all'ora anche da IP diversi", async () => {
    await demo("198.51.100.1");
    await prisma.rateLimitHit.updateMany({ data: { count: 200 } });
    expect((await demo("198.51.100.2")).statusCode).toBe(429);
  });

  it("token inventati: oltre 6000 richieste al minuto l'IP si ferma prima del database", async () => {
    const url = "/api/play/token-inventato";
    // Rotta senza database per consumare il limite in fretta
    for (let i = 0; i < 6000; i++) await app.inject({ url: "/api/health", remoteAddress: "192.0.2.1" });
    expect((await app.inject({ url, remoteAddress: "192.0.2.1" })).statusCode).toBe(429);
    // Percorso codificato: stessa rotta, stesso limite
    expect((await app.inject({ url: "/%61pi/play/token-inventato", remoteAddress: "192.0.2.1" })).statusCode).toBe(429);
    expect(await prisma.rateLimitHit.count()).toBe(0);
    expect((await app.inject({ url, remoteAddress: "192.0.2.2" })).statusCode).toBe(404);
  }, 60_000);
});

describe("registrazioni", () => {
  const register = (remoteAddress: string, payload: object) =>
    app.inject({ method: "POST", url: "/api/candidate/register", payload, remoteAddress });
  const valid = () => ({ name: "Mario", email: `test-sec-reg-${Math.random().toString(36).slice(2)}@example.com`, password: "una-password-lunga" });

  it("20 all'ora per IP; le richieste vuote non consumano il contatore comune", async () => {
    for (let i = 0; i < 20; i++) await register("203.0.113.20", {});
    expect((await register("203.0.113.20", valid())).statusCode).toBe(429);
    for (let i = 0; i < 200; i++) await register(`198.18.0.${i}`, {});
    expect((await register("203.0.113.21", valid())).statusCode).toBe(201);
  });

  it("il contatore comune ferma ancora oltre 200 registrazioni valide", async () => {
    for (let i = 0; i < 199; i++) await registerWindowGuard();
    expect((await register("203.0.113.22", valid())).statusCode).toBe(429);
  });
});

it("in produzione il segreto di esempio viene rifiutato", async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("WEB_URL", "https://example.com");
  try {
    vi.stubEnv("JWT_SECRET", "cambiami-con-una-stringa-lunga-e-casuale");
    await expect(import("../config.js")).rejects.toThrow(/JWT_SECRET/);
    vi.resetModules();
    vi.stubEnv("JWT_SECRET", "prova-prova-prova-prova-prova-prova");
    await expect(import("../config.js")).resolves.toBeTruthy();
  } finally {
    vi.unstubAllEnvs();
  }
});

describe("log e proxy", () => {
  it("nel log solo il percorso, con il token mascherato", () => {
    expect(logPath("/api/admin/candidates?q=mario@example.com&page=2")).toBe("/api/admin/candidates");
    expect(logPath("/api/play/abc123/events?x=1")).toBe("/api/play/***/events");
    expect(logPath("/play/abc123?code=9")).toBe("/play/***");
  });

  it("TRUST_PROXY: spento per default, mai tutti", () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy(" ")).toBe(false);
    expect(parseTrustProxy("loopback, 10.0.0.0/8")).toBe("loopback, 10.0.0.0/8");
    for (const v of ["true", "TRUE", "1", "*", "0.0.0.0/0", "loopback,::/0"]) expect(() => parseTrustProxy(v)).toThrow(/TRUST_PROXY/);
  });

  it("X-Forwarded-For vale solo se arriva dal proxy indicato", async () => {
    config.trustProxy = "10.0.0.1";
    const proxied = await buildApp({ logger: false });
    proxied.get("/ip", async (req) => req.ip);
    const ip = async (a: App, remoteAddress: string) =>
      (await a.inject({ url: "/ip", remoteAddress, headers: { "x-forwarded-for": "203.0.113.50" } })).body;
    expect(await ip(proxied, "10.0.0.1")).toBe("203.0.113.50");
    expect(await ip(proxied, "10.0.0.2")).toBe("10.0.0.2");
    await proxied.close();
  });

  it("CLIENT_IP_HEADER: senza variabile un header falsificato non conta; con la variabile solo un IP valido", () => {
    const req = (value?: string | string[], ip = "10.0.0.1") => ({ ip, headers: { "x-real-ip": value } }) as any;
    expect(config.clientIpHeader).toBe("");
    const spoofed = ipLimit(1, 60_000);
    spoofed(req("203.0.113.1"));
    expect(() => spoofed(req("203.0.113.2"))).toThrow(/Troppe richieste/);

    config.clientIpHeader = "x-real-ip";
    try {
      const check = ipLimit(1, 60_000);
      check(req("203.0.113.1"));
      check(req(" 203.0.113.2 "));
      expect(() => check(req("203.0.113.1", "10.0.0.9"))).toThrow(/Troppe richieste/);
      expect(clientIp(req("2001:db8:1:2:3::9"))).toBe(clientIp(req("2001:db8:1:2::1")));
      for (const bad of [undefined, "", "ciao", "203.0.113.1, 203.0.113.2", ["203.0.113.1", "203.0.113.2"], "203.0.113.1:80"]) expect(clientIp(req(bad))).toBe("10.0.0.1");
    } finally {
      config.clientIpHeader = "";
    }
  });
});

it("netlify.toml ha gli stessi header di sicurezza del server", async () => {
  const toml = readFileSync(new URL("../../../netlify.toml", import.meta.url), "utf8").split("[headers.values]")[1];
  const pages = Object.fromEntries([...toml.matchAll(/^\s*([A-Za-z-]+) = "(.*)"\r?$/gm)].map((m) => [m[1].toLowerCase(), m[2]]));
  // Come in produzione (Netlify): CSP senza localhost e HSTS
  const { isProduction } = config;
  config.isProduction = true;
  const prod = await buildApp({ logger: false });
  config.isProduction = isProduction;
  const { headers } = await prod.inject("/api/health");
  await prod.close();
  const own = ["vary", "content-type", "content-length", "date", "connection", "access-control-allow-origin"];
  const server = Object.fromEntries(Object.entries(headers).filter(([k]) => !own.includes(k)));
  expect(pages).toEqual(server);
  expect(pages["permissions-policy"]).toContain("xr-spatial-tracking=(self)");
});
