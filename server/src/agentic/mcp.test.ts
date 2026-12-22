import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { ROLES, getRoom, isRoleId, roleRoomIds } from "../rooms/catalog.js";
import { ALL_ROOMS, addCompanyRoom } from "../rooms/registry.js";

const URL = "/api/agentic/mcp";
const roles = Object.keys(ROLES).filter(isRoleId);
let app: FastifyInstance;

// Un'app per test: il limite per IP riparte da zero
beforeAll(async () => {
  addCompanyRoom({ ...getRoom(roleRoomIds("sviluppatore")[0])!, id: "azienda-segreta", title: "Stanza riservata azienda", puzzles: [], companyId: "c1" });
});
beforeEach(async () => {
  await app?.close();
  app = await buildApp({ logger: false });
});
afterAll(() => app.close());

const post = (payload: unknown) =>
  app.inject({ method: "POST", url: URL, headers: { "content-type": "application/json" }, payload: typeof payload === "string" ? payload : JSON.stringify(payload) });
const rpc = async (method: string, params?: unknown) => (await post({ jsonrpc: "2.0", id: 1, method, params })).json();
const call = async (name: string, args?: unknown) => (await rpc("tools/call", { name, arguments: args })).result;

describe("MCP del catalogo", () => {
  it("initialize: le due versioni note, per le altre la più recente", async () => {
    for (const [asked, given] of [["2025-06-18", "2025-06-18"], ["2025-03-26", "2025-03-26"], ["1999-01-01", "2025-06-18"]]) {
      expect((await rpc("initialize", { protocolVersion: asked })).result).toEqual({
        protocolVersion: given,
        capabilities: { tools: {} },
        serverInfo: { name: "skillescape-rooms", version: "1.0.0" },
      });
    }
    const note = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect([note.statusCode, note.body]).toEqual([202, ""]);
    expect((await rpc("ping")).result).toEqual({});
  });

  it("tools/list", async () => {
    const { tools } = (await rpc("tools/list")).result;
    expect(tools.map((t: any) => [t.name, t.inputSchema.type])).toEqual([["list_roles", "object"], ["list_rooms", "object"]]);
  });

  it("list_roles e list_rooms, con max_level", async () => {
    const list = await call("list_roles");
    expect(list.structuredContent.map((r: any) => r.id)).toEqual(roles);
    expect(JSON.parse(list.content[0].text)).toEqual(list.structuredContent);

    const all = (await call("list_rooms", { role: "elettricista" })).structuredContent;
    expect(all.rooms.map((r: any) => r.id)).toEqual(roleRoomIds("elettricista"));
    expect(all.totalMinutes).toBe(all.rooms.reduce((n: number, r: any) => n + r.minutes, 0));
    expect(all.rooms.some((r: any) => r.practical)).toBe(true);
    const low = (await call("list_rooms", { role: "elettricista", max_level: 2 })).structuredContent;
    expect(low.rooms.map((r: any) => r.level)).toEqual([1, 2]);
  });

  it("errori", async () => {
    for (const role of ["contabile", "personalizzato", "demo-sviluppatore", "__proto__"]) {
      expect((await call("list_rooms", { role })).isError).toBe(true);
    }
    expect((await rpc("resources/list")).error.code).toBe(-32601);
    for (const params of [{ name: "nope" }, { name: "list_rooms" }, { name: "list_rooms", arguments: { role: "elettricista", max_level: "2" } }, { name: "list_roles", arguments: [] }]) {
      expect((await rpc("tools/call", params)).error.code).toBe(-32602);
    }
    expect((await post("{no")).json().error.code).toBe(-32700);
    expect((await post("")).json().error.code).toBe(-32700);
    expect((await post("null")).json().error.code).toBe(-32600);
    expect((await app.inject({ method: "GET", url: URL })).statusCode).toBe(405);
  });

  it("nessuna domanda, soluzione, aiuto o stanza aziendale in tutto il catalogo", async () => {
    const bodies = [JSON.stringify(await rpc("tools/list")), JSON.stringify(await call("list_roles"))];
    for (const role of roles) {
      const res = await call("list_rooms", { role });
      for (const room of res.structuredContent.rooms) {
        expect(Object.keys(room)).toEqual(["id", "level", "title", "minutes", "skills", "puzzleCount", "practical"]);
      }
      bodies.push(JSON.stringify(res.structuredContent));
    }
    const out = bodies.join("\n");
    expect(out).not.toContain("azienda-segreta");
    expect(out).not.toContain("Stanza riservata");

    const publicText = new Set(ALL_ROOMS.flatMap((r) => [r.title, ...r.skills]));
    const secrets = new Set<string>();
    const collect = (v: unknown) => {
      // sotto gli 8 caratteri (id di opzioni, numeri) i confronti non dicono nulla
      if (typeof v === "string") {
        if (v.length >= 8 && !publicText.has(v)) secrets.add(v);
      } else if (v && typeof v === "object") Object.values(v).forEach(collect);
    };
    for (const role of roles) {
      for (const id of roleRoomIds(role)) {
        for (const p of getRoom(id)!.puzzles) collect([p.title, p.prompt, p.data, p.hints, p.solution, p.variants]);
      }
    }
    expect(secrets.size).toBeGreaterThan(100);
    expect([...secrets].filter((s) => out.includes(JSON.stringify(s).slice(1, -1)))).toEqual([]);
  });

  it("preflight aperta a tutti, senza credenziali", async () => {
    const res = await app.inject({
      method: "OPTIONS",
      url: URL,
      headers: { origin: "https://altro.example", "access-control-request-method": "POST" },
    });
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("*");
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
    expect(config.webUrl).not.toBe("*");
  });

  it("429 oltre 60 richieste al minuto", async () => {
    for (let i = 0; i < 60; i++) expect((await post({ jsonrpc: "2.0", id: i, method: "ping" })).statusCode).toBe(200);
    const res = await post({ jsonrpc: "2.0", id: 61, method: "ping" });
    expect(res.statusCode).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
  });
});
