// Anteprima dei link: og:image con l'indirizzo del sito preso dalla configurazione.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { config } from "../config.js";

const saved = { webDist: config.webDist, webUrl: config.webUrl };
const dir = mkdtempSync(path.join(tmpdir(), "og-"));
let app: FastifyInstance;

beforeAll(async () => {
  writeFileSync(path.join(dir, "index.html"), "<head><!-- og:image: dal server --></head>");
  writeFileSync(path.join(dir, "llms.txt"), "# SkillEscape\n");
  config.webDist = dir;
  app = await buildApp({ logger: false });
});
afterAll(async () => {
  await app.close();
  Object.assign(config, saved);
  rmSync(dir, { recursive: true, force: true });
});

it("mette og:image con l'indirizzo del sito, nella home e nelle altre pagine", async () => {
  config.webUrl = "https://sito.example/";
  for (const url of ["/", "/guida", "/play"]) {
    const res = await app.inject({ url });
    expect(res.body).toBe('<head><meta property="og:image" content="https://sito.example/og.jpg" /></head>');
    expect(Number(res.headers["content-length"])).toBe(Buffer.byteLength(res.body));
  }
  expect((await app.inject({ method: "HEAD", url: "/" })).statusCode).toBe(200);
  expect((await app.inject({ url: "/llms.txt" })).body).toBe("# SkillEscape\n");
});

it("senza un indirizzo pubblico la riga non c'è", async () => {
  config.webUrl = "http://localhost:5173";
  expect((await app.inject({ url: "/guida" })).body).not.toContain("property=");
});
