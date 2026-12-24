// Finché una persona del mestiere non ha riletto i contenuti (ROLE_DEFS.idraulico e sistemista, available) questi giochi non compaiono e non si avviano da nessuna parte.
import { afterAll, beforeAll, expect, it } from "vitest";
import { PUBLIC_AGENTIC_PATHS } from "../../agentic/public.js";
import { buildApp } from "../../app.js";
import { prisma } from "../../db/client.js";
import { get, post, registerCompany } from "../../routes/test-helpers.js";
import { isKnownRole, isRoleId, roleRoomIds } from "../catalog.js";

const email = `test-idraulico-${Date.now()}@example.com`;
const IDS = ["idraulico", "demo-idraulico", "sistemista", "demo-sistemista"];
const hidden = /idraulic|sistemist|"(demo-)?(id|si)-/i;
let app: Awaited<ReturnType<typeof buildApp>>;
let auth: Record<string, string>;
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

it("conosciuto dal server ma non selezionabile", () => {
  expect(IDS.map((id) => [isKnownRole(id), isRoleId(id), roleRoomIds(id).length])).toEqual([[true, false, 5], [true, false, 2], [true, false, 5], [true, false, 2]]);
});

it("né demo né inviti", async () => {
  for (const role of IDS) {
    expect((await post(app, "/api/demo", { role })).statusCode, role).toBe(400);
    expect((await post(app, "/api/candidates", { name: "Ada Conti", email: "ada@example.com", role }, auth)).statusCode, role).toBe(400);
  }
  expect(await prisma.candidate.count({ where: { role: { in: IDS } } })).toBe(0);
});

it("area aziende: fuori da elenco, dettaglio e risultati, e le sue stanze non entrano nei giochi composti", async () => {
  const list = await get(app, "/api/company/games", auth);
  expect(list.statusCode).toBe(200);
  expect(list.body).not.toMatch(hidden);
  const rooms = ["idraulico", "sistemista"].map((r) => roleRoomIds(r)[0]);
  for (const role of IDS) {
    expect((await get(app, `/api/company/games/${role}`, auth)).statusCode, role).toBe(404);
    expect((await get(app, `/api/company/reports?role=${role}`, auth)).statusCode, role).toBe(400);
    expect((await post(app, "/api/company/custom-games", { name: "Prova", role, roomIds: roleRoomIds(role) }, auth)).statusCode, role).toBe(400);
  }
  for (const role of ["sviluppatore", "personalizzato"]) for (const room of rooms) {
    expect((await post(app, "/api/company/custom-games", { name: "Prova", role, roomIds: [room] }, auth)).statusCode, role).toBe(400);
  }
});

it("agenti pubblici e MCP", async () => {
  for (const path of PUBLIC_AGENTIC_PATHS) {
    const res = await get(app, path);
    expect(res.statusCode, path).toBe(200);
    expect(res.body, path).not.toMatch(hidden);
  }
  const call = async (name: string, args = {}) =>
    (await post(app, "/api/agentic/mcp", { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json().result;
  expect(JSON.stringify(await call("list_roles"))).not.toMatch(hidden);
  for (const role of IDS) {
    const res = await call("list_rooms", { role });
    expect(res.isError, role).toBe(true);
    expect(JSON.stringify(res)).not.toMatch(hidden);
  }
});
