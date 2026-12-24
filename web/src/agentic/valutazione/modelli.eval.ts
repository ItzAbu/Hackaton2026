// Fa le domande di domande.ts a un server e stampa la tabella in Markdown.
// Come si lancia e le variabili EVAL_*: docs/agentic-web/valutazione.md
import { expect, it, vi } from "vitest";
import { startPracticeAction } from "../actions";
import { limitsFromManifest, runNetwork } from "../engine";
import { createLlmClient } from "../llm";
import { createMcpClient } from "../mcp";
import { loadOwnNetwork } from "../peers";
import { AgenticError, type McpClient, type RouterChoice, type RunClock } from "../types";
import { check, QUESTIONS, type Outcome, type Question } from "./domande";

const env = import.meta.env;
const base = new URL(env.EVAL_URL ?? "http://127.0.0.1:5181").origin;
const maxTokens = Number(env.EVAL_MAX_TOKENS) || 300_000;
const byok: RouterChoice = env.EVAL_BYOK_KEY
  ? { kind: "byok", router: env.EVAL_BYOK_ROUTER, model: env.EVAL_BYOK_MODEL, key: env.EVAL_BYOK_KEY }
  : { kind: "default" };

const used = { input: 0, output: 0, estimated: false };
const total = () => used.input + used.output;
const ceiling = new AbortController();
let clock: RunClock | undefined;
let waited = 0;

function count(request: string, response: string) {
  const usage = JSON.parse(response).usage;
  if (usage?.total_tokens) {
    used.input += usage.prompt_tokens;
    used.output += usage.completion_tokens;
  } else {
    used.estimated = true;
    used.input += Math.ceil(request.length / 4);
    used.output += Math.ceil(response.length / 4);
  }
}

/** fetch verso il server: conta i token, ferma al tetto e aspetta i limiti al minuto a orologio fermo */
const server: typeof fetch = async (input, init) => {
  const url = new URL(String(input), base);
  const llm = url.pathname.endsWith("/chat/completions");
  if (llm && total() >= maxTokens) {
    ceiling.abort();
    throw new Error("tetto di token raggiunto");
  }
  // Senza streaming la risposta porta il conto dei token
  const body = llm ? JSON.stringify({ ...JSON.parse(String(init!.body)), stream: false }) : init?.body;
  for (let tries = 0; ; tries++) {
    const res = await fetch(url, { ...init, body });
    const seconds = Number(res.headers.get("Retry-After"));
    if (res.status === 429 && seconds > 0 && seconds <= 90 && tries < 3) {
      clock?.pause();
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      clock?.resume();
      waited += seconds * 1000;
      continue;
    }
    if (llm && res.ok) count(String(body), await res.clone().text());
    return res;
  }
};

async function setup() {
  vi.stubGlobal("location", new URL(base));
  const { manifest, network } = await loadOwnNetwork(server);
  const consent = {
    ensure: async ({ origin }: { origin: string }) => {
      if (origin !== base) throw new AgenticError("CONSENT_REFUSED", `${origin}: EVAL_URL deve essere uguale a WEB_URL del server`);
    },
  };
  const mcp = createMcpClient({ consent, onTrace: () => {}, fetch: server });
  const url = `${base}/api/agentic/mcp`;
  const read = async (name: string, args = {}) => JSON.parse(await mcp.callTool(url, name, args));
  const roles: string[] = (await read("list_roles")).map((r: { id: string }) => r.id);
  const catalog = new Set<string>();
  for (const role of roles) for (const room of (await read("list_rooms", { role })).rooms) catalog.add(room.id);
  return { manifest, network, mcp, roles, catalog };
}

async function ask(q: Question, site: Awaited<ReturnType<typeof setup>>) {
  const out: Outcome = { answer: "", planCalls: [], asked: [] };
  const mcp: McpClient = {
    listTools: site.mcp.listTools,
    callTool: (url, name, args, signal) => {
      if (name === "plan_assessment") out.planCalls.push(args);
      return site.mcp.callTool(url, name, args, signal);
    },
  };
  // La prova è finta: sul server non si crea nessuna partita
  const practice = startPracticeAction({ roles: site.roles, onLink: () => {}, fetch: async () => Response.json({ token: "eval" }) });
  const model = site.manifest.llm_router?.model;
  const before = total();
  waited = 0;
  const start = performance.now();
  let failure = "";
  try {
    out.answer = await runNetwork({
      network: site.network,
      input: q.text,
      selfOrigin: base,
      llm: createLlmClient(byok, { fetch: server, model }),
      mcp,
      peers: {
        load: async () => {
          throw new AgenticError("CAPABILITY_UNAVAILABLE", "Nella valutazione non si chiamano altri siti");
        },
      },
      actions: [practice],
      connected: [],
      confirm: async ({ action, args }) => {
        out.asked.push({ name: action, args });
        return q.practice?.accept ?? false;
      },
      slyData: {},
      limits: limitsFromManifest(site.manifest),
      onTrace: () => {},
      onClock: (c) => (clock = c),
      signal: ceiling.signal,
    });
  } catch (e) {
    failure = e instanceof AgenticError ? `${e.code} ${e.message}` : String(e);
  }
  const problems = failure ? [`errore: ${failure}`] : check(q, out, site.catalog);
  return { q, problems, seconds: (performance.now() - start - waited) / 1000, tokens: total() - before };
}

function table(rows: Awaited<ReturnType<typeof ask>>[], model: string): string {
  const good = rows.filter((r) => !r.problems.length).length;
  const refusals = rows.filter((r) => r.q.kind === "refuse" && r.problems.length).length;
  const seconds = rows.reduce((n, r) => n + r.seconds, 0) / (rows.length || 1);
  const price = (used.input * Number(env.EVAL_PRICE_IN) + used.output * Number(env.EVAL_PRICE_OUT)) / 1e6;
  const cost = Number.isFinite(price) ? `${price.toFixed(3)} $` : "prezzi non dati";
  const stopped = rows.length < QUESTIONS.length ? `\n\nFermata al tetto di ${maxTokens} token: ${QUESTIONS.length - rows.length} domande non fatte.` : "";
  return [
    "| Modello | Data | Risposte buone | Rifiuti sbagliati | Tempo medio | Token (entrata + uscita) | Costo |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    `| ${model} | ${new Date().toISOString().slice(0, 10)} | ${good}/${QUESTIONS.length} | ${refusals} | ${seconds.toFixed(1)} s | ${used.input} + ${used.output}${used.estimated ? " (stimati)" : ""} | ${cost} |`,
    "",
    "| Domanda | Lingua | Tipo | Esito | Secondi | Token | Problemi |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.q.id} | ${r.q.lang} | ${r.q.kind} | ${r.problems.length ? "no" : "sì"} | ${r.seconds.toFixed(1)} | ${r.tokens} | ${r.problems.join("; ").replace(/[|\r\n]+/g, " ")} |`),
  ].join("\n") + stopped;
}

it("domande fisse", { timeout: 40 * 60_000 }, async () => {
  const site = await setup();
  const rows = [];
  for (const q of QUESTIONS) {
    const row = await ask(q, site);
    // La domanda interrotta dal tetto non si conta
    if (ceiling.signal.aborted) break;
    rows.push(row);
  }
  const model = byok.kind === "byok" ? byok.model : (site.manifest.llm_router?.model ?? "sconosciuto");
  console.log(`\n${table(rows, model)}\n`);
  expect(rows.length).toBeGreaterThan(0);
});
