import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { ROLES, getRoom, isRoleId, roleRoomIds } from "../rooms/catalog.js";
import { ALL_ROOMS, addCompanyRoom } from "../rooms/registry.js";
import { hasEnglish, skillEn } from "./english.js";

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
    expect(tools.map((t: any) => [t.name, t.inputSchema.type])).toEqual([["list_roles", "object"], ["list_rooms", "object"], ["plan_assessment", "object"]]);
    expect(tools[2].inputSchema.properties.role.enum).toEqual(roles);
  });

  it("nomi inglesi: ruoli, stanze e competenze, anche del ruolo ancora spento", async () => {
    const [dev] = (await call("list_roles")).structuredContent;
    expect(dev).toMatchObject({ title: "Sviluppatore", titleEn: "Developer", practiceMinutes: 14 });
    const { rooms, titleEn: role } = (await call("list_rooms", { role: "elettricista" })).structuredContent;
    expect(role).toBe("Electrician");
    expect(rooms[0]).toMatchObject({ title: "Apprendista", titleEn: "Apprentice", skillsEn: ["Safety", "Circuits", "Logic"] });
    for (const r of [...roles, "sistemista" as const]) {
      expect(hasEnglish(ROLES[r].title)).toBe(true);
      for (const id of roleRoomIds(r)) {
        expect(hasEnglish(getRoom(id)!.title), id).toBe(true);
        for (const s of getRoom(id)!.skills) expect(hasEnglish(s), s).toBe(true);
      }
    }
    expect(skillEn("sicurezza", "sviluppatore")).toBe("Security");
  });

  it("plan_assessment: più competenze, poi più minuti, poi il livello più basso", async () => {
    const plan = async (args: object) => (await call("plan_assessment", { role: "elettricista", ...args })).structuredContent;
    const full = await plan({ skills: ["sicurezza", "circuiti", "diagnosi"], max_minutes: 30 });
    expect(full.rooms.map((r: any) => r.level)).toEqual([2, 3, 4]);
    expect(full).toMatchObject({ totalMinutes: 30, covered: ["sicurezza", "circuiti", "diagnosi"], notCovered: [] });
    expect(full.planUrl).toBe(`${config.webUrl}/guida?plan=elettricista.el-aiuto.el-qualificato.el-specializzato`);

    const junior = await plan({ skills: ["diagnosi", "circuiti"], max_level: 2 });
    expect(junior).toMatchObject({ totalMinutes: 14, covered: ["circuiti"], notCovered: ["diagnosi"], notCoveredEn: ["Fault finding"] });

    // Vince la competenza anche se le altre stanze riempiono meglio il tempo
    expect((await plan({ skills: ["diagnosi"], max_minutes: 13 })).rooms.map((r: any) => r.id)).toEqual(["el-specializzato"]);
    expect((await plan({})).rooms).toHaveLength(5);

    const none = await plan({ max_minutes: 5 });
    expect(none).toMatchObject({ rooms: [], totalMinutes: 0, reason: "No room fits these limits: the shortest one takes 6 minutes." });
    expect(none.planUrl).toBeUndefined();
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
      expect((await call("plan_assessment", { role })).isError).toBe(true);
    }
    expect((await call("plan_assessment", { role: "elettricista", skills: ["cucina"] })).isError).toBe(true);
    for (const wrong of [{ max_minutes: 4 }, { max_minutes: 121 }, { max_minutes: "30" }, { max_level: 6 }, { skills: "sicurezza" }]) {
      expect((await rpc("tools/call", { name: "plan_assessment", arguments: { role: "elettricista", ...wrong } })).error.code).toBe(-32602);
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
        expect(Object.keys(room)).toEqual(["id", "level", "title", "titleEn", "minutes", "skills", "skillsEn", "puzzleCount", "practical"]);
      }
      bodies.push(JSON.stringify(res.structuredContent), JSON.stringify((await call("plan_assessment", { role })).structuredContent));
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

  it("429 oltre 120 richieste al minuto", async () => {
    for (let i = 0; i < 120; i++) expect((await post({ jsonrpc: "2.0", id: i, method: "ping" })).statusCode).toBe(200);
    const res = await post({ jsonrpc: "2.0", id: 121, method: "ping" });
    expect(res.statusCode).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
  });
});
