// Catalogo delle stanze come server MCP pubblico, sola lettura (docs/agentic-web.md, "MCP").
// Solo stanze standard dei ruoli disponibili: mai domande, soluzioni, aiuti o stanze delle aziende.
import type { FastifyPluginAsync } from "fastify";
import { ipLimit } from "../middleware/rate-limit.js";
import { ROLES, getRoom, isRoleId, roleRoomIds, roomSummaryBase, type RoleId } from "../rooms/catalog.js";
import { roomView } from "../routes/company-games.js";

const VERSIONS = ["2025-06-18", "2025-03-26"];
const availableRoles = () => Object.keys(ROLES).filter(isRoleId);

const TOOLS = [
  {
    name: "list_roles",
    description: "List the job roles that have a SkillEscape escape-room game.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "list_rooms",
    description: "List the standard rooms of a role's game: level, title, minutes, skills. No questions or solutions.",
    inputSchema: {
      type: "object",
      properties: {
        role: { type: "string", description: "Role id returned by list_roles" },
        max_level: { type: "integer", minimum: 1, description: "Only rooms up to this level" },
      },
      required: ["role"],
      additionalProperties: false,
    },
  },
];

function roomsOf(role: RoleId) {
  return roleRoomIds(role).map((id) => {
    const room = getRoom(id)!;
    const view = roomView(room);
    return {
      id,
      level: roomSummaryBase(room).level,
      title: view.title,
      minutes: Math.round(view.timeSec / 60),
      skills: view.skills,
      puzzleCount: view.puzzleCount,
      practical: view.views.length > 0,
    };
  });
}

const result = (data: object) => ({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });
const toolError = (text: string) => ({ content: [{ type: "text", text }], isError: true });

class RpcError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}
const invalidParams = () => new RpcError(-32602, "Invalid params");

function callTool(name: unknown, args: unknown) {
  if (typeof args !== "object" || args === null || Array.isArray(args)) throw invalidParams();
  if (name === "list_roles") {
    return result(availableRoles().map((id) => ({ id, title: ROLES[id].title, usesLanguages: ROLES[id].usesLanguages, rooms: roleRoomIds(id).length })));
  }
  if (name !== "list_rooms") throw invalidParams();
  const { role, max_level } = args as { role?: unknown; max_level?: unknown };
  if (typeof role !== "string" || (max_level !== undefined && !(Number.isInteger(max_level) && (max_level as number) >= 1))) throw invalidParams();
  if (!isRoleId(role)) return toolError(`Unknown role. Available roles: ${availableRoles().join(", ")}`);
  const rooms = roomsOf(role).filter((r) => max_level === undefined || r.level <= (max_level as number));
  return result({ role, title: ROLES[role].title, totalMinutes: rooms.reduce((n, r) => n + r.minutes, 0), rooms });
}

function handle(method: string, params: any) {
  switch (method) {
    case "initialize":
      return {
        protocolVersion: VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "skillescape-rooms", version: "1.0.0" },
      };
    case "ping":
      return {};
    case "tools/list":
      return { tools: TOOLS };
    case "tools/call":
      return callTool(params?.name, params?.arguments ?? {});
    default:
      throw new RpcError(-32601, "Method not found");
  }
}

const failure = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
const BAD_JSON = Symbol("bad json");

export const mcpRoutes: FastifyPluginAsync = async (app) => {
  const limit = ipLimit(60, 60_000);
  // Parser solo di questo plugin: un JSON non valido deve dare l'errore JSON-RPC -32700
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "string" }, async (_req: unknown, body: string) => {
    try {
      return JSON.parse(body);
    } catch {
      return BAD_JSON;
    }
  });

  app.get("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST, OPTIONS").send());

  app.post("/mcp", { onRequest: async (req) => limit(req), bodyLimit: 16 * 1024 }, async (req, reply) => {
    const msg = req.body as any;
    if (msg === BAD_JSON) return failure(null, -32700, "Parse error");
    // shortcut: niente batch JSON-RPC (tolti da MCP 2025-06-18)
    if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string") return failure(null, -32600, "Invalid Request");
    // Senza id è una notifica (es. notifications/initialized): nessuna risposta
    if (msg.id === undefined) return reply.code(202).send();
    try {
      return { jsonrpc: "2.0", id: msg.id, result: handle(msg.method, msg.params) };
    } catch (e) {
      if (e instanceof RpcError) return failure(msg.id, e.code, e.message);
      throw e;
    }
  });
};
