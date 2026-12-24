import { execFile } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";

const TOOL = fileURLToPath(new URL("../../../tools/controllo-gara.mjs", import.meta.url));
const run = (url: string) =>
  new Promise<{ code: number; lines: string[] }>((resolve) =>
    execFile(process.execPath, [TOOL, url], { windowsHide: true }, (err, out) => resolve({ code: err ? Number(err.code) : 0, lines: out.trim().split("\n") })),
  );

test("controllo-gara: una riga per voce, uscita 1 se il modello non risponde", async () => {
  const saved = { webUrl: config.webUrl, agentic: { ...config.agentic } };
  let status = 200;
  const provider = createServer((_req, res) => {
    res.writeHead(status, { "Content-Type": "application/json" }).end('{"choices":[{"message":{"content":"ok"}}]}');
  });
  await new Promise<void>((r) => provider.listen(0, "127.0.0.1", r));
  const app = await buildApp({ logger: false });
  try {
    const url = await app.listen({ port: 0, host: "127.0.0.1" });
    config.webUrl = url;
    Object.assign(config.agentic, { llmBaseUrl: `http://127.0.0.1:${(provider.address() as AddressInfo).port}/v1`, llmApiKey: "k", llmModel: "m" });
    const good = await run(url);
    expect(good.lines.map((l) => l.split(":")[0])).toEqual(["server", "manifest", "rete", "MCP", "modello"].map((n) => `OK      ${n}`));
    expect(good.code).toBe(0);

    status = 429;
    const bad = await run(url);
    expect(bad.lines.filter((l) => l.startsWith("ERRORE"))).toEqual([expect.stringContaining("modello: ")]);
    expect(bad.code).toBe(1);
  } finally {
    Object.assign(config, { webUrl: saved.webUrl });
    Object.assign(config.agentic, saved.agentic);
    app.server.closeAllConnections();
    await app.close();
    provider.closeAllConnections();
    provider.close();
  }
}, 20_000);
