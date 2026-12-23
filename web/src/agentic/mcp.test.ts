import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMcpClient } from "./mcp";
import { AgenticError, type Consent } from "./types";

const URL_MCP = "https://m.example/mcp";

function server(opts: { sse?: boolean; call?: object; status?: number } = {}) {
  return vi.fn(async (_url: string, init?: RequestInit) => {
    const msg = JSON.parse(init!.body as string);
    if (opts.status) return new Response("", { status: opts.status });
    if (msg.id === undefined) return new Response(null, { status: 202 });
    const result =
      msg.method === "initialize"
        ? { protocolVersion: "2025-06-18" }
        : msg.method === "tools/list"
          ? { tools: [{ name: "t", inputSchema: { type: "object" } }] }
          : (opts.call ?? { content: [{ type: "text", text: "uno" }, { type: "text", text: "due" }] });
    const reply = JSON.stringify({ jsonrpc: "2.0", id: msg.id, result });
    const headers = { "Content-Type": opts.sse ? "text/event-stream" : "application/json", "Mcp-Session-Id": "s1" };
    return new Response(opts.sse ? `event: message\ndata: {"jsonrpc":"2.0","method":"log"}\n\ndata: ${reply}\r\n\r\n` : reply, { headers });
  });
}
const client = (fetch: ReturnType<typeof server>, consent: Consent = { ensure: async () => {} }) =>
  createMcpClient({ consent, onTrace: () => {}, fetch: fetch as unknown as typeof globalThis.fetch });

beforeEach(() => vi.stubGlobal("location", { origin: "https://noi.example" }));
afterEach(() => vi.unstubAllGlobals());

describe("mcp", () => {
  it.each([false, true])("initialize, lista in cache, chiamata (sse=%s)", async (sse) => {
    const fetch = server({ sse });
    const c = client(fetch);
    expect((await c.listTools(URL_MCP)).map((t) => t.name)).toEqual(["t"]);
    await c.listTools(URL_MCP);
    expect(await c.callTool(URL_MCP, "t", {})).toBe("uno\ndue");
    const methods = fetch.mock.calls.map(([, i]) => JSON.parse(i!.body as string).method);
    expect(methods).toEqual(["initialize", "notifications/initialized", "tools/list", "tools/call"]);
    expect(fetch.mock.calls[3]![1]).toMatchObject({ credentials: "omit", headers: { "Mcp-Session-Id": "s1", "MCP-Protocol-Version": "2025-06-18" } });
  });

  it("senza testi usa structuredContent", async () => {
    expect(await client(server({ call: { structuredContent: { a: 1 } } })).callTool("/api/agentic/mcp", "t", {})).toBe('{"a":1}');
  });

  it.each([{ call: { isError: true, content: [{ type: "text", text: "no" }] } }, { status: 500 }])("errore %o", async (opts) => {
    await expect(client(server(opts)).callTool(URL_MCP, "t", {})).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
  });

  it.each(["/api/demo", "https://noi.example/api/agentic/mcp/x", "/api/agentic/mcp/../../demo"])(
    "sulla nostra origine solo /api/agentic/mcp: %s",
    async (url) => {
      const fetch = server();
      await expect(client(fetch).listTools(url)).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
      await expect(client(fetch).callTool(url, "t", {})).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("consenso rifiutato: nessuna richiesta", async () => {
    const fetch = server();
    const ensure = vi.fn(async () => Promise.reject(new AgenticError("CONSENT_REFUSED", "no")));
    await expect(client(fetch, { ensure }).listTools(URL_MCP)).rejects.toMatchObject({ code: "CONSENT_REFUSED" });
    expect(ensure).toHaveBeenCalledWith({ origin: "https://m.example", purpose: "leggere i dati che pubblica per gli agenti" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
