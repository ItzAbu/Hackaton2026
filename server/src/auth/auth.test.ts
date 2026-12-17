import Fastify from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { registerErrorHandler } from "../middleware/errors.js";
import { registerRateLimit } from "../middleware/rate-limit.js";
import { registerAuth } from "./plugin.js";
import { authRoutes } from "./routes.js";

const suffix = `${Date.now()}`;
const email = `test-auth-${suffix}@example.com`;
const password = "una-password-lunga";
let app: Awaited<ReturnType<typeof build>>;
let token = "";

async function build() {
  const a = Fastify();
  registerErrorHandler(a);
  await registerRateLimit(a);
  await registerAuth(a);
  await a.register(authRoutes, { prefix: "/api/auth" });
  await a.ready();
  return a;
}

const post = (url: string, payload: unknown) => app.inject({ method: "POST", url, payload: payload as any });

beforeAll(async () => {
  app = await build();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-auth-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("auth", () => {
  it("register 201", async () => {
    const res = await post("/api/auth/register", { company: "Test Srl", email, password });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.token).toBeTruthy();
    expect(body.company.email).toBe(email);
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    token = body.token;
  });

  it("register stessa email 409", async () => {
    const res = await post("/api/auth/register", { company: "Test Srl", email: email.toUpperCase(), password });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe("conflict");
  });

  it("register corpo errato 400", async () => {
    const res = await post("/api/auth/register", { company: "A", email: "non-email", password: "corta" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
  });

  it("login ok 200", async () => {
    const res = await post("/api/auth/login", { email, password });
    expect(res.statusCode).toBe(200);
    expect(res.json().token).toBeTruthy();
  });

  it("login password errata 401", async () => {
    const res = await post("/api/auth/login", { email, password: "sbagliata-1" });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: "unauthorized", message: "Email o password non corretti" });
  });

  it("me con token 200", async () => {
    const res = await app.inject({ method: "GET", url: "/api/auth/me", headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    expect(res.json().company.email).toBe(email);
  });

  it("me senza token 401", async () => {
    const res = await app.inject({ method: "GET", url: "/api/auth/me" });
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("unauthorized");
  });

  it("sesto login errato in un minuto 429", async () => {
    // fino a qui: 2 login su questa email (ok + errato); ne servono altri per superare 5
    let last = await post("/api/auth/login", { email, password: "sbagliata-2" });
    for (let i = 0; i < 4; i++) last = await post("/api/auth/login", { email, password: "sbagliata-3" });
    expect(last.statusCode).toBe(429);
    expect(last.json().error).toBe("rate_limited");
    expect(last.headers["retry-after"]).toBeTruthy();
  });

  it("login con email inesistente 401", async () => {
    const res = await post("/api/auth/login", { email: `nessuno-${suffix}@example.com`, password: "qualunque-1" });
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("unauthorized");
  });

  it("login con content-type non supportato 415", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/login", headers: { "content-type": "application/xml" }, payload: "<a/>" });
    expect(res.statusCode).toBe(415);
    expect(res.json().error).toBe("validation_error");
  });

  it("register: sesta richiesta con la stessa email 429, altra email no", async () => {
    const same = `test-auth-${suffix}-rl@example.com`;
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push((await post("/api/auth/register", { company: "Rl Srl", email: same, password })).statusCode);
    }
    expect(codes[5]).toBe(429);
    expect(codes[4]).not.toBe(429);
    const other = await post("/api/auth/register", { company: "Altra Srl", email: `test-auth-${suffix}-other@example.com`, password });
    expect(other.statusCode).not.toBe(429);
  });
});
