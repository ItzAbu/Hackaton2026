// Demo pubblica: token valido per il gioco, ruoli, errori
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../auth/password.js";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { get, post } from "./test-helpers.js";

const demoEmail = `test-demo-${Date.now()}@example.com`;
const original = config.demoCompanyEmail;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  await prisma.company.create({ data: { name: "Demo Srl", email: demoEmail, passwordHash: await hashPassword("una-password-lunga") } });
  config.demoCompanyEmail = demoEmail;
});

afterAll(async () => {
  config.demoCompanyEmail = original;
  await prisma.company.deleteMany({ where: { email: demoEmail } });
  await app.close();
  await prisma.$disconnect();
});

describe("POST /api/demo", () => {
  it("201 con token che funziona in GET /api/play/:token", async () => {
    const res = await post(app, "/api/demo", {});
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe("sviluppatore");
    const play = await get(app, `/api/play/${res.json().token}`);
    expect(play.statusCode).toBe(200);
    expect(play.json().status).toBe("invited");
    expect(play.json().companyName).toBe("SkillEscape");
  });

  it("ruolo elettricista", async () => {
    const res = await post(app, "/api/demo", { role: "elettricista" });
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe("elettricista");
  });

  it("ruolo non valido: 400", async () => {
    const res = await post(app, "/api/demo", { role: "pirata" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("validation_error");
  });

  it("azienda demo mancante: si crea da sola", async () => {
    const email = `test-demo-host-${Date.now()}@example.com`;
    config.demoCompanyEmail = email;
    const res = await post(app, "/api/demo", {});
    config.demoCompanyEmail = demoEmail;
    expect(res.statusCode).toBe(201);
    expect(await prisma.company.count({ where: { email } })).toBe(1);
    await prisma.company.deleteMany({ where: { email } });
  });
});
