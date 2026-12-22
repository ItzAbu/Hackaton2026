import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { signToken } from "../auth/plugin.js";
import { prisma } from "../db/client.js";
import { contentSchema } from "./content.js";

const suffix = `${Date.now()}cnt`;
const IDS = ["market", "business-plan", "updates", "developer"];
let app: Awaited<ReturnType<typeof buildApp>>;
let adminAuth: Record<string, string> = {};
let wrongRoles: Record<string, string>[] = [];

const get = (id: string, headers: Record<string, string>) =>
  app.inject({ method: "GET", url: `/api/admin/content/${id}`, headers });
const bearer = (id: string, role: "admin" | "company" | "candidate") => ({ authorization: `Bearer ${signToken(app, id, role)}` });

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  const data = { email: `cnt-${suffix}@example.com`, passwordHash: "x" };
  const admin = await prisma.admin.create({ data });
  const company = await prisma.company.create({ data: { ...data, name: "Azienda contenuti" } });
  const account = await prisma.candidateAccount.create({ data: { ...data, name: "Candidato contenuti" } });
  adminAuth = bearer(admin.id, "admin");
  wrongRoles = [bearer(company.id, "company"), bearer(account.id, "candidate")];
});

afterAll(async () => {
  const where = { email: `cnt-${suffix}@example.com` };
  await prisma.admin.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.candidateAccount.deleteMany({ where });
  await app.close();
  await prisma.$disconnect();
});

describe("contenuti admin", () => {
  it("senza token o con un altro ruolo: 401", async () => {
    for (const headers of [{}, ...wrongRoles]) {
      for (const id of [...IDS, "boh"]) expect((await get(id, headers)).statusCode).toBe(401);
    }
  });

  it("id sconosciuto: 404", async () => {
    for (const id of ["boh", "constructor", "__proto__"]) {
      const res = await get(id, adminAuth);
      expect(res.statusCode).toBe(404);
      expect(res.json().error).toBe("not_found");
    }
  });

  it("i contenuti hanno la forma concordata e non si mettono in cache", async () => {
    for (const id of IDS) {
      const res = await get(id, adminAuth);
      expect(res.statusCode).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(contentSchema.safeParse(res.json()).success).toBe(true);
    }
  });
});
