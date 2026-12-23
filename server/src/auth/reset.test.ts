import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { outbox } from "../mail/mailer.js";
import { hashPassword } from "./password.js";

const p = `reset-${Date.now()}`;
const OLD = "vecchia-password-1";
const NEW = "nuova-password-22";
let app: FastifyInstance;

const post = (url: string, payload: object) => app.inject({ method: "POST", url, payload });
const login = async (email: string, password: string) => (await post("/api/login", { email, password })).statusCode;
const codeFor = (to: string) => /code=(\S+)/.exec(outbox.filter((m) => m.to === to).pop()!.text)![1];

beforeAll(async () => {
  app = await buildApp();
  const passwordHash = await hashPassword(OLD);
  const owner = await prisma.candidateAccount.create({ data: { name: "Anna", email: `${p}-u@example.test`, passwordHash } });
  await prisma.company.create({ data: { name: "Di Anna", email: `${p}-u@example.test`, passwordHash, ownerAccountId: owner.id } });
  await prisma.company.create({ data: { name: "Storica", email: `${p}-c@example.test`, passwordHash } });
});
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { startsWith: p } } });
  await prisma.candidateAccount.deleteMany({ where: { email: { startsWith: p } } });
  await app.close();
});

it("email sconosciuta: stessa risposta e nessuna email", async () => {
  const before = outbox.length;
  const unknown = await post("/api/password/forgot", { email: `${p}-nessuno@example.test` });
  expect(outbox.length).toBe(before);
  const known = await post("/api/password/forgot", { email: `${p}-c@example.test` });
  expect([unknown.statusCode, unknown.body]).toEqual([known.statusCode, known.body]);
});

it("il link cambia la password di account e azienda, una volta sola", async () => {
  const email = `${p}-u@example.test`;
  const tokens: Record<string, string> = (await post("/api/login", { email, password: OLD })).json();
  const sessions = async () =>
    Promise.all([["/api/candidate/me", tokens.candidate], ["/api/auth/me", tokens.company]].map(async ([url, t]) =>
      (await app.inject({ url, headers: { authorization: `Bearer ${t}` } })).statusCode));
  expect(await sessions()).toEqual([200, 200]);
  await post("/api/password/forgot", { email });
  // Il nome lo sceglie chi registra l'account: non va nelle email a indirizzi non suoi
  expect(outbox.filter((m) => m.to === email).pop()!.text).not.toContain("Anna");
  const code = codeFor(email);
  const results = await Promise.all([1, 2].map(() => post("/api/password/reset", { code, newPassword: NEW })));
  expect(results.map((r) => r.statusCode).sort()).toEqual([204, 400]);
  expect(await sessions()).toEqual([401, 401]);
  expect(await login(email, OLD)).toBe(401);
  const ok = await post("/api/login", { email, password: NEW });
  expect(Object.keys(ok.json()).sort()).toEqual(["candidate", "company"]);
  expect((await post("/api/password/reset", { code, newPassword: "altra-password-3" })).statusCode).toBe(400);
});

it("azienda senza account utente: recupera la propria password", async () => {
  const email = `${p}-c@example.test`;
  expect((await post("/api/password/reset", { code: codeFor(email), newPassword: NEW })).statusCode).toBe(204);
  expect(await login(email, NEW)).toBe(200);
});

it("codici manomessi o scaduti: 400", async () => {
  const email = `${p}-u@example.test`;
  await post("/api/password/forgot", { email });
  const [kind, id, exp, sig] = codeFor(email).split(".");
  const other = (await prisma.company.findUniqueOrThrow({ where: { email: `${p}-c@example.test` } })).id;
  for (const code of [`${kind}.${id}.${Number(exp) + 1}.${sig}`, `company.${other}.${exp}.${sig}`, `${kind}.${id}.${Date.now() - 1}.${sig}`, `${kind}.${id}.abc.${sig}`, "x", `admin.${id}.${exp}.${sig}`]) {
    expect((await post("/api/password/reset", { code, newPassword: NEW })).statusCode).toBe(400);
  }
  expect((await post("/api/password/reset", { code: `${kind}.${id}.${exp}.${sig}`, newPassword: "corta" })).statusCode).toBe(400);
});

it("oltre 3 richieste all'ora per la stessa email: 429", async () => {
  const email = `${p}-limite@example.test`;
  const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await post("/api/password/forgot", { email })).statusCode);
  expect(codes).toEqual([200, 200, 200, 429]);
});
