// Impianti accesi: un'azienda pubblica un modello con la parete, la stanza si rilegge dal database e il candidato la risolve.
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { NETWORK_CATALOG } from "../rooms/network/parts.js";
import { consentAndStart, correctAnswer, get, post, registerCompany } from "./test-helpers.js";

vi.mock("../rooms/network/enabled.js", () => ({ NETWORK_ENABLED: true }));

const API = "/api/company";
const email = `test-impianti-${Date.now()}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string> = {};

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
  auth = await registerCompany(app, email);
});
afterAll(async () => {
  await prisma.company.deleteMany({ where: { email } });
  await app.close();
  await prisma.$disconnect();
});

it("componenti nell'elenco degli ambienti, modello pubblicato e giocato", async () => {
  expect((await get(app, `${API}/room-environments`, auth)).json().network).toEqual(JSON.parse(JSON.stringify(NETWORK_CATALOG)));
  const { templates } = (await get(app, `${API}/room-templates`, auth)).json();
  const { draft } = templates.find((t: any) => t.id === "impianto-idraulico");
  const { id, problems } = (await post(app, `${API}/custom-rooms`, { draft }, auth)).json();
  expect(problems).toEqual([]);
  expect((await post(app, `${API}/custom-rooms/${id}/publish`, { confirmed: true }, auth)).statusCode).toBe(200);
  const game = (await post(app, `${API}/custom-games`, { name: "Impianti", role: "personalizzato", roomIds: [id] }, auth)).json();
  const invite = (await post(app, "/api/candidates", { name: "Prova", email: "prova@example.com", customGameId: game.id }, auth)).json();
  const play = `/api/play/${invite.inviteUrl.split("/play/")[1]}`;
  await consentAndStart(app, play);

  const res = await get(app, `${play}/rooms/${id}`);
  for (const key of ["solution", "nets", "groups", "links"]) expect(res.body).not.toContain(`"${key}"`);
  const [plan, ...others] = res.json().puzzles;
  expect(plan.type).toBe("network");
  const answer = async (puzzleId: string, value: unknown) => post(app, `${play}/rooms/${id}/answers`, { puzzleId, answer: value });
  const { links } = draft.items[0].activity;
  expect((await answer(plan.id, { links: [{ from: "x.1", to: "x.2", material: "fredda" }] })).statusCode).toBe(400);
  // una risposta sbagliata qui bloccherebbe la successiva per un secondo: si prova nell'anteprima
  const wrong = await post(app, `${API}/custom-rooms/preview/answer`, { draft, puzzleId: "az-anteprima-p1", answer: { links: links.slice(1) } }, auth);
  expect(wrong.json()).toEqual({ correct: false });
  expect((await answer(plan.id, { links })).json().correct).toBe(true);
  for (const p of others) expect((await answer(p.id, correctAnswer(p.id))).json().correct).toBe(true);
});
