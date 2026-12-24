// Molti candidati che partono nello stesso istante: con più connessioni a SQLite metà degli avvii falliva dopo 5 secondi.
import { afterAll, beforeAll, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { get, post } from "../routes/test-helpers.js";
import { oneWriter, prisma } from "./client.js";

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp({ logger: false }); await app.ready(); });
afterAll(async () => { await app.close(); await prisma.$disconnect(); });

it("una connessione sola per SQLite, le altre basi dati restano come sono", () => {
  expect(oneWriter("file:./a.db")).toBe("file:./a.db?connection_limit=1");
  expect(oneWriter("file:./a.db?x=1")).toBe("file:./a.db?x=1&connection_limit=1");
  expect(oneWriter("file:./a.db?connection_limit=3")).toBe("file:./a.db?connection_limit=3");
  expect(oneWriter("postgresql://h/db")).toBe("postgresql://h/db");
  expect(oneWriter(undefined)).toBeUndefined();
});

it("8 candidati avviano la prova insieme: nessun errore", async () => {
  const tokens: string[] = [];
  for (let i = 0; i < 8; i++) tokens.push((await post(app, "/api/demo", { role: "elettricista" })).json().token);
  const { version } = (await get(app, `/api/play/${tokens[0]}`)).json().consent;
  for (const t of tokens) await post(app, `/api/play/${t}/consent`, { accepted: true, version });
  const started = await Promise.all(tokens.map((t) => post(app, `/api/play/${t}/start`, {})));
  expect(started.map((r) => r.statusCode)).toEqual(tokens.map(() => 200));
}, 20_000);
