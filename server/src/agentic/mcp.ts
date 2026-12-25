// Catalogo delle stanze come server MCP pubblico, sola lettura (docs/agentic-web.md, "MCP").
// Solo stanze standard dei ruoli disponibili: mai domande, soluzioni, aiuti o stanze delle aziende.
import type { FastifyPluginAsync } from "fastify";
import { config } from "../config.js";
import { ipLimit } from "../middleware/rate-limit.js";
import { ROLES, getRoom, isRoleId, roleRoomIds, roomSummaryBase, type RoleId } from "../rooms/catalog.js";
import { roomView } from "../routes/company-games.js";
import { skillEn, titleEn } from "./english.js";

const VERSIONS = ["2025-06-18", "2025-03-26"];
/** Tempo massimo di un gioco intero: cambia con NETWORK_ENABLED */
export const gameMinutes = (gameId: string) => Math.ceil(roleRoomIds(gameId).reduce((n, r) => n + getRoom(r)!.timeLimitSec, 0) / 60);
const availableRoles = () => Object.keys(ROLES).filter(isRoleId);
/** Titoli inglesi accanto agli id: il modello legge annunci in altre lingue */
const ROLE_PARAMETER = {
  type: "string",
  enum: availableRoles(),
  description: `Job role id: ${availableRoles().map((id) => `${id} = ${titleEn(ROLES[id].title)}`).join(", ")}`,
};
const SKILLS = [...new Set(availableRoles().flatMap((role) => roleRoomIds(role).flatMap((id) => getRoom(id)!.skills)))];
const skillLabel = (id: string) => `${id} = ${id === "sicurezza" ? "safety or security" : skillEn(id, "elettricista")}`;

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
  {
    name: "plan_assessment",
    description:
      "Choose the rooms of an assessment for a job role: the group that measures most of the requested skills within the time and level limits. Returns the rooms, the total minutes, the requested skills that are covered or not, and a link that opens the plan. No questions or solutions.",
    inputSchema: {
      type: "object",
      properties: {
        role: ROLE_PARAMETER,
        skills: { type: "array", items: { type: "string", enum: SKILLS }, description: `Skills to measure: ${SKILLS.map(skillLabel).join(", ")}` },
        max_minutes: { type: "integer", minimum: 5, maximum: 120, description: "Longest total time" },
        max_level: { type: "integer", minimum: 1, maximum: 5, description: "Hardest room allowed: 2 for a junior, 3 for an intermediate, 5 for an expert" },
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
      titleEn: titleEn(view.title),
      minutes: Math.round(view.timeSec / 60),
      skills: view.skills,
      skillsEn: view.skills.map((s) => skillEn(s, role)),
      puzzleCount: view.puzzleCount,
      practical: view.views.length > 0,
    };
  });
}

type PlanRoom = ReturnType<typeof roomsOf>[number];
const minutesOf = (rooms: PlanRoom[]) => rooms.reduce((n, r) => n + r.minutes, 0);
const names = (role: RoleId) => ({ role, title: ROLES[role].title, titleEn: titleEn(ROLES[role].title) });

/**
 * Vince chi misura più competenze chieste, poi chi usa più minuti, poi chi ha il livello massimo più basso.
 * shortcut: prova tutti i gruppi, 31 con 5 stanze; da cambiare se un ruolo supera le 15
 */
function bestRooms(rooms: PlanRoom[], skills: string[], maxMinutes: number): PlanRoom[] {
  let best: PlanRoom[] = [];
  let bestScore = [-1, 0, 0];
  for (let mask = 1; mask < 1 << rooms.length; mask++) {
    const group = rooms.filter((_, i) => mask & (1 << i));
    const minutes = minutesOf(group);
    if (minutes > maxMinutes) continue;
    const score = [skills.filter((s) => group.some((r) => r.skills.includes(s))).length, minutes, -Math.max(...group.map((r) => r.level))];
    const at = score.findIndex((n, i) => n !== bestScore[i]);
    if (at >= 0 && score[at] > bestScore[at]) [best, bestScore] = [group, score];
  }
  return best;
}

function planAssessment(role: RoleId, skills: string[], maxMinutes = Infinity, maxLevel = Infinity) {
  const allowed = roomsOf(role).filter((r) => r.level <= maxLevel);
  const rooms = bestRooms(allowed, skills, maxMinutes);
  const covered = skills.filter((s) => rooms.some((r) => r.skills.includes(s)));
  const notCovered = skills.filter((s) => !covered.includes(s));
  return {
    ...names(role),
    totalMinutes: minutesOf(rooms),
    rooms,
    covered,
    coveredEn: covered.map((s) => skillEn(s, role)),
    notCovered,
    notCoveredEn: notCovered.map((s) => skillEn(s, role)),
    ...(rooms.length
      ? { planUrl: `${config.webUrl.replace(/\/+$/, "")}/guida?plan=${[role, ...rooms.map((r) => r.id)].join(".")}` }
      : { reason: `No room fits these limits: the shortest one takes ${Math.min(...allowed.map((r) => r.minutes))} minutes.` }),
  };
}

const result = (data: object) => ({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });
const toolError = (text: string) => ({ content: [{ type: "text", text }], isError: true });
const unknownRole = () => toolError(`Unknown role. Available roles: ${availableRoles().join(", ")}`);

class RpcError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}
const invalidParams = () => new RpcError(-32602, "Invalid params");
const optionalInt = (v: unknown, min: number, max = Infinity): v is number | undefined =>
  v === undefined || (Number.isInteger(v) && (v as number) >= min && (v as number) <= max);

function listRoles() {
  return result(availableRoles().map((id) => ({
    id,
    title: ROLES[id].title,
    titleEn: titleEn(ROLES[id].title),
    usesLanguages: ROLES[id].usesLanguages,
    rooms: roleRoomIds(id).length,
    // Le due stanze fisse di POST /api/demo
    practiceMinutes: gameMinutes(`demo-${id}`),
  })));
}

function listRooms({ role, max_level }: Record<string, unknown>) {
  if (typeof role !== "string" || !optionalInt(max_level, 1)) throw invalidParams();
  if (!isRoleId(role)) return unknownRole();
  const rooms = roomsOf(role).filter((r) => r.level <= (max_level ?? Infinity));
  return result({ ...names(role), totalMinutes: minutesOf(rooms), rooms });
}

function planTool({ role, skills = [], max_minutes, max_level }: Record<string, unknown>) {
  if (typeof role !== "string" || !Array.isArray(skills) || !optionalInt(max_minutes, 5, 120) || !optionalInt(max_level, 1, 5)) throw invalidParams();
  if (!isRoleId(role)) return unknownRole();
  if (!skills.every((s) => SKILLS.includes(s))) return toolError(`Unknown skill. Available skills: ${SKILLS.join(", ")}`);
  return result(planAssessment(role, [...new Set<string>(skills)], max_minutes, max_level));
}

function callTool(name: unknown, args: unknown) {
  if (typeof args !== "object" || args === null || Array.isArray(args)) throw invalidParams();
  switch (name) {
    case "list_roles": return listRoles();
    case "list_rooms": return listRooms(args as Record<string, unknown>);
    case "plan_assessment": return planTool(args as Record<string, unknown>);
    default: throw invalidParams();
  }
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
  const limit = ipLimit(120, 60_000);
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
