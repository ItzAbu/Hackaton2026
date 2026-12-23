// Link d'invito ridato all'azienda: presente prima dell'inizio, assente dopo.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { consentAndStart, createCandidate, get, registerCompany } from "./test-helpers.js";

const suffix = `${Date.now()}l`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, `test-link-${suffix}@example.com`, "Test link Srl");
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: `test-link-${suffix}` } } });
  await app.close();
  await prisma.$disconnect();
});

describe("link d'invito nell'elenco e nel dettaglio", () => {
  it("c'è finché il candidato non ha iniziato, poi sparisce", async () => {
    const { id, play } = await createCandidate(app, auth, "Anna Neri", "anna@example.com");
    const token = play.split("/").pop();
    const item = () => get(app, "/api/candidates", auth).then((r) => r.json().candidates.find((c: any) => c.id === id));
    expect((await item()).inviteUrl).toMatch(new RegExp(`/play/${token}$`));
    expect((await get(app, `/api/candidates/${id}`, auth)).json().candidate.inviteUrl).toMatch(new RegExp(`/play/${token}$`));
    const expiry = (inviteExpiresAt: Date) => prisma.candidate.update({ where: { id }, data: { inviteExpiresAt } });
    await expiry(new Date(Date.now() - 1000));
    expect((await item()).inviteUrl).toBeNull(); // scaduto: non funziona più, non si copia
    await expiry(new Date(Date.now() + 86_400_000));
    await consentAndStart(app, play, "python");
    expect((await item()).inviteUrl).toBeNull();
    expect((await get(app, `/api/candidates/${id}`, auth)).json().candidate.inviteUrl).toBeNull();
  });
});

it("40 letture in un minuto non bloccano un invito nuovo; il limite di 30 creazioni resta", async () => {
  const own = await registerCompany(app, `test-link-${suffix}-limiti@example.com`, "Test limiti Srl");
  for (let i = 0; i < 40; i++) expect((await get(app, "/api/candidates", own)).statusCode).toBe(200);
  const invite = () => app.inject({ method: "POST", url: "/api/candidates", headers: own, payload: { name: "Anna Neri", email: "anna@example.com" } });
  expect((await invite()).statusCode).toBe(201);
  const codes = await Promise.all(Array.from({ length: 30 }, () => invite().then((r) => r.statusCode)));
  expect(codes.filter((c) => c === 429)).toHaveLength(1);
});
