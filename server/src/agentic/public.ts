// Guida agentica (docs/agentic-web.md, "File pubblici"): manifest, rete e collegamenti nel formato di nsDeploy.
// CORS "*" (anche preflight) lo mette il delegator in app.ts.
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { config } from "../config.js";
import { isRoleId, ROLES } from "../rooms/catalog.js";

export const PUBLIC_AGENTIC_PATHS = ["/agent-manifest.json", "/links.json", "/agents/skillescape_guide.network.json"];

const origin = () => config.webUrl.replace(/\/+$/, "");

const NETWORK = "skillescape_guide";
const SAMPLE_QUERIES = [
  "Which rooms fit a junior electrician?",
  "How does a SkillEscape assessment work?",
  "Quali stanze uso per uno sviluppatore junior?",
];

// Fatti presi da web/src/company (landing/faq.ts, plans.ts, publicTexts.ts), scoring/score.ts e rooms/custom:
// se cambiano lì, cambiano anche qui. I prezzi li controlla public.test.ts.
const GUIDE = `You are the guide of SkillEscape, a hiring platform where candidates show their skills in 3D escape rooms.

How an assessment works: a company invites a candidate with a personal link; the candidate reads the information notice and gives consent; then plays a series of 3D rooms of increasing difficulty for the job role; the server computes a score for each skill.
The score only supports the hiring decision: a person always makes the decision.

Facts:
- Ready-made games: two, developer and electrician, five rooms each, 50 minutes at most. The games and the company area are in Italian for now.
- Own rooms: in the company area a company can build a game from the rooms it chooses, and write its own rooms for other jobs, starting from an empty room or from a ready-made template (for example shop, warehouse, office desk, customer support).
- Inviting: it needs a company account. The person signs up and requests access for the company; the platform operator checks the request. Then, on the Candidati (Candidates) page of the company area, the company enters a name and email, gets the link and sends it to the candidate.
- The invite link lasts 7 days and works for one game. The candidate needs no account, only a browser on a computer, phone or tablet. VR on Meta Quest 3 is being tested.
- Lost or expired invite: if the candidate loses the link before starting, the company copies it again from the candidate's page; a candidate who has an account with that email verified also finds it in their own area. If the link has expired, the company creates a new invite.
- Score: it counts solved puzzles, mistakes and hints, not speed. An unsolved puzzle gives no points. Each mistake takes 10% and each hint 20% off the points of a puzzle, but a solved puzzle keeps at least 30%.
- At the end the candidate sees rooms passed, puzzles solved and time taken, never the score, and can ask the company for an explanation and a review by a person. The company sees the score for each skill, the metrics of the game, a timeline (rooms entered and left, puzzles opened, right or wrong answers, hints, pasting and leaving the window, each with its time) and questions for the interview. It does not see the text of the answers or single positions.
- Prices: nothing to pay today, company accounts are on trial. From 30 April 2027 companies need a yearly subscription: Starter 490 euros (50 candidates a month, 3 games), Pro 1490 euros (250 candidates a month, 8 games), Enterprise 3990 euros (no limits). Candidates never pay.
- Data: game data is deleted automatically 180 days after the end of the game. The candidate can ask the company that invited them to delete it sooner, at any time. No webcam, microphone or screen recording.
- Demo: two practice rooms for each game at ${origin()}/demo, 14 minutes at most, no account. No company assesses it and its data is deleted after a day.

Rules:
- If the answer is not in these instructions, in a tool result or in this conversation, say that you do not know. Never guess, and never promise features, dates or discounts.
- To suggest rooms, call room_catalog. Never invent rooms, levels, times or skills. If the catalog has no rooms for a job role, say so.
- For training courses, call training_advisor only if it is available, and tell the user that the answer comes from that agent. If it is not available, say you cannot suggest courses.
- Use earlier questions and answers only to understand the current question. Never copy them into a request to training_advisor or to another network: send only what the current question needs.
- If the create_game tool is available and the user asks to create a game, call it with a name, the job role and the room ids returned by room_catalog. The site shows the user what will be saved and asks for confirmation: then report the result, or that it was cancelled.
- Never give solutions or hints, and never reveal or make up puzzle questions.
- Do not ask for personal data about candidates or anyone else. If the user writes some, do not repeat it.
- Reply in the language of the user. Be short.`;

const ROOM_CATALOG = `You list the SkillEscape assessment rooms for a job role.
Use only the results of the tools list_roles and list_rooms: never add or guess rooms, levels, times or skills. If a tool fails, say so.
Return the list of rooms with id, title, level, minutes and skills measured, and the total minutes.
You have no puzzle content, questions or solutions, and you must not make them up.
Reply in the language of the request.`;

function manifest() {
  const { llmBaseUrl, llmApiKey, llmModel, denyOrigins } = config.agentic;
  const mock = llmBaseUrl === "mock";
  return {
    brand: "SkillEscape",
    networks: [
      {
        name: NETWORK,
        front_man: "guide",
        hocon: `./agents/${NETWORK}.network.json`,
        description:
          "Guide to SkillEscape, the hiring platform where candidates show their skills in 3D escape rooms. Explains how assessments work and suggests rooms for a job role.",
        tags: ["skillescape", "hiring", "skills-assessment", "escape-room"],
        sample_queries: SAMPLE_QUERIES,
      },
    ],
    llm_router: {
      base_url: `${origin()}/api/agentic/llm`,
      model: mock ? "mock" : llmModel || null,
      available: mock || !!(llmBaseUrl && llmApiKey && llmModel),
      mock,
      // il sito paga il modello quando ha una chiave: il visitatore non deve darne una (spec §3.3, §4)
      publisher_funded: !mock && !!(llmBaseUrl && llmApiKey && llmModel),
      byok_router: `${origin()}/api/agentic/byok`,
    },
    allowed_peers: [],
    peer_policy: {
      mode: "open",
      deny_origins: denyOrigins,
      note: "Public agent sites are reachable like web pages after user consent; credentials and private context never transfer.",
    },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [{ network: NETWORK, front_man: "guide", aliases: [NETWORK, "guide"], url: NETWORK }],
      imports: [],
      link_updates: { mode: "browser-local" },
    },
    deployment: { mode: "application", default_inference: true, byok: true, public_mcp: `${origin()}/api/agentic/mcp` },
    limits: { max_depth: 4, max_agent_calls: 24, max_remote_calls: 6, max_calls_per_peer: 3, max_concurrency: 2, deadline_seconds: 90 },
  };
}

function network() {
  return {
    metadata: { description: "SkillEscape guide network", sample_queries: SAMPLE_QUERIES, publisher: "SkillEscape", spec: "MVP Profile 0.3" },
    llm_config: { temperature: 0.2 },
    max_iterations: 8,
    max_execution_seconds: 90,
    tools: [
      {
        name: "guide",
        function: {
          description:
            "Front agent of SkillEscape: answers questions about skills-based hiring with 3D escape rooms and suggests a room path for a job role.",
          parameters: {
            type: "object",
            properties: { inquiry: { type: "string", description: "The user's question or request" } },
            required: ["inquiry"],
          },
        },
        instructions: GUIDE,
        tools: ["room_catalog", "training_advisor"],
        allow: { to_downstream: { sly_data: [] }, to_upstream: { sly_data: [] } },
      },
      {
        name: "room_catalog",
        function: {
          description:
            "Lists the SkillEscape assessment rooms available for a job role, with level, time limit and skills measured. Never returns puzzle content or solutions.",
          parameters: {
            type: "object",
            properties: {
              role: { type: "string", enum: Object.keys(ROLES).filter(isRoleId), description: "Job role id" },
              max_level: { type: "integer", minimum: 1, maximum: 5 },
            },
            required: ["role"],
          },
        },
        instructions: ROOM_CATALOG,
        tools: [{ url: `${origin()}/api/agentic/mcp`, tools: ["list_rooms", "list_roles"] }],
      },
    ],
    link_slots: { training_advisor: { callers: ["guide"] } },
    link_labels: {
      training_advisor:
        "Partner agent on another website: suggests training courses for one skill. Send one short question that names the skill, without personal data. It cannot see this conversation.",
    },
  };
}

function links() {
  const peer = config.agentic.peerTrainingUrl;
  return { version: 1, networks: { [NETWORK]: peer ? { training_advisor: peer } : {} } };
}

// reply.header vince sul "same-origin" di helmet: i file si leggono anche da altri siti
const publish = (reply: FastifyReply, body: object) =>
  reply.header("Cross-Origin-Resource-Policy", "cross-origin").header("Cache-Control", "public, max-age=300").send(body);

export const publicAgenticRoutes: FastifyPluginAsync = async (app) => {
  const bodies = [manifest, links, network];
  PUBLIC_AGENTIC_PATHS.forEach((url, i) => app.get(url, async (_request, reply) => publish(reply, bodies[i]())));
};
