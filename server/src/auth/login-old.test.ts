import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => {
  app = await buildApp({ logger: false });
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe("vecchi endpoint di login", () => {
  it("rispondono 404", async () => {
    for (const url of ["/api/auth/login", "/api/candidate/login", "/api/admin/login"]) {
      const res = await app.inject({ method: "POST", url, payload: { email: "a@example.com", password: "x" } });
      expect(res.statusCode).toBe(404);
    }
  });

  it("limite per email normalizzata, in totale su /api/login", async () => {
    const email = `test-old-${Date.now()}@example.com`;
    for (let i = 0; i < 5; i++) {
      const res = await app.inject({ method: "POST", url: "/api/login", payload: { email: i % 2 ? ` ${email.toUpperCase()} ` : email, password: "sbagliata" } });
      expect(res.statusCode).toBe(401);
    }
    const res = await app.inject({ method: "POST", url: "/api/login", payload: { email, password: "sbagliata" } });
    expect(res.statusCode).toBe(429);
    expect(res.json().error).toBe("rate_limited");
  });
});
