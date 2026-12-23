import { describe, expect, it, vi } from "vitest";
import { limitsFromManifest, runNetwork } from "./engine";
import {
  AgenticError,
  MAX_LIMITS,
  type AgentDef,
  type ChatMessage,
  type LlmRequest,
  type LoadedNetwork,
  type McpClient,
  type RunOptions,
  type SiteAction,
  type TraceEvent,
} from "./types";

const SELF = "https://skill.example";
const PEER = "https://peer.example";

function net(name: string, tools: AgentDef[], extra: Partial<LoadedNetwork> & { slots?: string[] } = {}): LoadedNetwork {
  const { slots = [], origin = SELF, ...rest } = extra;
  return {
    name,
    frontMan: tools[0].name,
    origin,
    base: origin,
    url: `${origin}/${name}`,
    links: {},
    def: { tools, link_slots: Object.fromEntries(slots.map((s) => [s, {}])) },
    ...rest,
  };
}

/** Il system prompt è il nome dell'agente: il copione è per agente */
const agent = (name: string, ...tools: AgentDef["tools"] & {}): AgentDef => ({ name, instructions: name, tools });

const say = (content: string): ChatMessage => ({ role: "assistant", content });
const call = (...calls: [string, unknown?][]): ChatMessage => ({
  role: "assistant",
  content: null,
  tool_calls: calls.map(([name, args], i) => ({
    id: `c${i}`,
    type: "function",
    function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args ?? { inquiry: "q" }) },
  })),
});
const results = (req: LlmRequest) => req.messages.filter((m) => m.role === "tool").map((m) => m.content);
/** Chiama gli strumenti al primo turno, poi ripete i risultati */
const relay =
  (...calls: [string, unknown?][]) =>
  (req: LlmRequest) =>
    results(req).length ? say(results(req).join("|")) : call(...calls);

type Script = Record<string, (req: LlmRequest) => ChatMessage | Promise<ChatMessage>>;

function setup(network: LoadedNetwork, script: Script, extra: Partial<RunOptions> = {}, peers: LoadedNetwork[] = []) {
  const trace: TraceEvent[] = [];
  const requests: (LlmRequest & { agent: string })[] = [];
  const mcp: McpClient = {
    listTools: vi.fn(async () => [
      { name: "hidden", inputSchema: { type: "object" as const } },
      { name: "list_rooms", inputSchema: { type: "object" as const, required: ["role"] } },
    ]),
    callTool: vi.fn(async () => "rooms"),
  };
  const load = vi.fn(async (url: string) => {
    const found = peers.find((p) => p.url === url);
    if (!found) throw new AgenticError("NETWORK_NOT_FOUND", url);
    return found;
  });
  const options: RunOptions = {
    network,
    input: "ciao",
    selfOrigin: SELF,
    llm: {
      label: "finto",
      complete: async (req) => {
        const name = req.messages[0].content!;
        requests.push({ ...req, agent: name });
        return script[name](req);
      },
    },
    mcp,
    peers: { load },
    actions: [],
    connected: [],
    confirm: async () => true,
    slyData: { companyLoggedIn: true, page: "/guida" },
    limits: MAX_LIMITS,
    onTrace: (e) => trace.push(e),
    ...extra,
  };
  const errors = () => trace.flatMap((e) => (e.type === "error" ? [e.code] : []));
  const offered = (name: string) => requests.find((r) => r.agent === name)!.tools?.map((t) => t.function.name) ?? [];
  return { run: () => runNetwork(options), trace, requests, mcp, load, errors, offered };
}

const action = (run: SiteAction["run"], extra: Partial<SiteAction> = {}): SiteAction => ({
  name: "create_game",
  description: "Crea",
  parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
  effect: "write",
  target: { method: "POST", url: "/api/company/custom-games" },
  available: () => true,
  run,
  ...extra,
});

describe("limitsFromManifest", () => {
  it("il manifest può solo abbassare i massimi", () => {
    expect(limitsFromManifest()).toEqual(MAX_LIMITS);
    const limits = limitsFromManifest({ networks: [], limits: { max_depth: 99, max_agent_calls: 3, max_concurrency: 0, deadline_seconds: 5 } });
    expect(limits).toEqual({ ...MAX_LIMITS, maxAgentCalls: 3, maxConcurrency: 1, deadlineMs: 5000 });
  });
});

describe("runNetwork", () => {
  const ours = net("guide_net", [agent("guide", "catalog"), agent("catalog", { url: "/api/mcp", tools: ["list_rooms"] })]);

  it("front man, agente interno, MCP, risposta; onDelta solo dal front man", async () => {
    const onDelta = vi.fn();
    const t = setup(ours, { guide: relay(["catalog"]), catalog: relay(["list_rooms", { role: "x" }]) }, { onDelta });
    expect(await t.run()).toBe("rooms");
    expect(t.mcp.callTool).toHaveBeenCalledWith(`${SELF}/api/mcp`, "list_rooms", { role: "x" }, expect.anything());
    expect(t.offered("catalog")).toEqual(["list_rooms"]);
    expect(t.requests[1].messages[1].content).toBe('{"inquiry":"q"}');
    expect(t.requests.map((r) => r.onDelta !== undefined)).toEqual([true, false, false, true]);
    expect(t.trace[0]).toEqual({ type: "router", label: "finto" });
    expect(t.errors()).toEqual([]);
  });

  it("argomenti non validi, JSON rotto e strumento ignoto tornano all'agente", async () => {
    const t = setup(ours, { guide: relay(["catalog", {}], ["catalog", "{"], ["ghost"]), catalog: () => say("no") });
    const answer = await t.run();
    expect(answer).toContain("inquiry: required");
    expect(t.errors()).toEqual(["ACTION_INVALID_ARGS", "ACTION_INVALID_ARGS", "CAPABILITY_UNAVAILABLE"]);
    expect(t.requests.some((r) => r.agent === "catalog")).toBe(false);
  });

  it("MCP irraggiungibile: strumenti non offerti ed errore in traccia", async () => {
    const t = setup(net("n", [agent("guide", { url: "/api/mcp" })]), { guide: () => say("ok") });
    vi.mocked(t.mcp.listTools).mockRejectedValue(new TypeError("fetch"));
    expect(await t.run()).toBe("ok");
    expect(t.offered("guide")).toEqual([]);
    expect(t.errors()).toEqual(["CAPABILITY_UNAVAILABLE"]);
  });

  it("nome doppio: vince il primo", async () => {
    const t = setup(net("n", [agent("guide", { url: "/a" }, { url: "/b", tools: ["list_rooms"] })]), { guide: () => say("ok") });
    await t.run();
    expect(t.offered("guide")).toEqual(["hidden", "list_rooms"]);
    expect(t.errors()).toEqual(["CAPABILITY_UNAVAILABLE"]);
  });

  it("link slot e URL esterno; slot senza indirizzo non offerto", async () => {
    const advisor = net("advisor", [agent("adv")], { origin: PEER });
    const local = net("local", [agent("loc")]);
    const root = net("n", [agent("guide", "training", "empty", "/local")], {
      slots: ["training", "empty"],
      links: { training: advisor.url },
    });
    const t = setup(root, { guide: relay(["training"], ["local"]), adv: () => say("A"), loc: () => say("L") }, {}, [advisor, local]);
    expect(await t.run()).toBe("A|L");
    expect(t.offered("guide")).toEqual(["training", "local"]);
    expect(t.load).toHaveBeenCalledWith(advisor.url, expect.anything());
    expect(t.trace).toContainEqual({ type: "network", name: "advisor", origin: PEER, depth: 1 });
  });

  it("azioni e reti collegate mai date alle reti esterne", async () => {
    const other = net("other", [agent("oth")], { origin: PEER });
    const external = net("ext", [agent("x")], { origin: PEER });
    const extra = { actions: [action(async () => 1)], connected: [external, other] };
    const t = setup(net("n", [agent("guide")]), { guide: relay(["ext"]), x: () => say("X") }, extra);
    expect(await t.run()).toBe("X");
    expect(t.load).not.toHaveBeenCalled();
    expect(t.offered("guide")).toEqual(["create_game", "ext", "other"]);
    expect(t.offered("x")).toEqual([]);

    // Rete esterna scelta come attiva: niente azioni, niente reti collegate, niente sly_data
    const active = setup(external, { x: () => say("X") }, extra);
    await active.run();
    expect(active.offered("x")).toEqual([]);
    expect(active.trace).toContainEqual({ type: "sly_data", network: "ext", origin: PEER, keys: [] });
  });

  it("sly_data negato di default, passato solo se allow", async () => {
    const probe = net("probe", [agent("p")], { origin: PEER });
    for (const [allow, keys] of [
      [undefined, []],
      [{ to_downstream: { sly_data: ["page", "missing"] } }, ["page"]],
    ] as const) {
      const root = net("n", [{ ...agent("guide", probe.url), allow: allow as AgentDef["allow"] }]);
      const t = setup(root, { guide: relay(["probe"]), p: () => say("ok") }, {}, [probe]);
      await t.run();
      expect(t.trace).toContainEqual({ type: "sly_data", network: "probe", origin: PEER, keys });
      expect(JSON.stringify(t.requests)).not.toContain("companyLoggedIn");
    }
  });

  it("ciclo tra reti loop_a e loop_b", async () => {
    const a = net("loop_a", [agent("a", `${PEER}/loop_b`)], { origin: PEER });
    const b = net("loop_b", [agent("b", `${PEER}/loop_a`)], { origin: PEER });
    const t = setup(a, { a: relay(["loop_b"]), b: relay(["loop_a"]) }, {}, [a, b]);
    expect(await t.run()).toContain("COMPOSITION_CYCLE");
    expect(t.errors()).toEqual(["COMPOSITION_CYCLE"]);
  });

  const chain = (n: number, origin = (i: number) => `https://s${i}.example`) =>
    Array.from({ length: n }, (_, i) =>
      net(`chain_${i + 1}`, [agent(`k${i + 1}`, ...(i + 1 < n ? [`${origin(i + 1)}/chain_${i + 2}`] : []))], { origin: origin(i) }),
    );
  const chainScript = (n: number): Script =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i + 1}`, relay([`chain_${i + 2}`])]));

  it("profondità oltre il limite", async () => {
    const nets = chain(5);
    const t = setup(nets[0], chainScript(5), {}, nets);
    expect(await t.run()).toContain("COMPOSITION_DEPTH");
    expect(t.requests.some((r) => r.agent === "k5")).toBe(false);
  });

  it("limite per sito e limite remoto totale fermano la risposta", async () => {
    const same = chain(4, () => PEER);
    const t = setup(same[0], chainScript(4), {}, same);
    await expect(t.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    expect(t.load).toHaveBeenCalledTimes(2);
    expect(t.errors()).toEqual(["BUDGET_EXCEEDED"]);

    const peer = net("p", [agent("p")], { origin: PEER });
    const u = setup(net("n", [agent("guide", peer.url)]), { guide: relay(["p"], ["p"]), p: () => say("ok") }, { limits: { ...MAX_LIMITS, maxRemoteCalls: 1 } }, [peer]);
    await expect(u.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
  });

  it("limiti di chiamate di agenti e di turni", async () => {
    const script = { guide: relay(["catalog"], ["catalog"]), catalog: () => say("ok") };
    const t = setup(net("n", [agent("guide", "catalog"), agent("catalog")]), script, { limits: { ...MAX_LIMITS, maxAgentCalls: 2 } });
    await expect(t.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });

    const loop = setup(ours, { guide: () => call(["nope"]) });
    await expect(loop.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    expect(loop.requests).toHaveLength(MAX_LIMITS.maxIterations);
    // Cronologia: sistema + al massimo 20, mai un risultato senza richiesta
    const many = setup(ours, { guide: (req) => (req.messages.length > 2 ? say("fine") : call(...Array(25).fill(["nope"]))) });
    await many.run();
    expect(many.requests[1].messages.map((m) => m.role).slice(0, 3)).toEqual(["system", "assistant", "tool"]);
  });

  it("al massimo maxConcurrency strumenti insieme", async () => {
    let running = 0;
    let peak = 0;
    const t = setup(ours, {
      guide: relay(["catalog"], ["catalog"], ["catalog"]),
      catalog: async () => {
        peak = Math.max(peak, ++running);
        await new Promise((r) => setTimeout(r, 5));
        running--;
        return say("ok");
      },
    });
    expect(await t.run()).toBe("ok|ok|ok");
    expect(peak).toBe(2);
  });

  it("tempo scaduto anche se il modello ignora il segnale", async () => {
    const t = setup(ours, { guide: () => new Promise(() => {}) }, { limits: { ...MAX_LIMITS, deadlineMs: 20 } });
    await expect(t.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    expect(t.errors()).toEqual(["BUDGET_EXCEEDED"]);
  });

  it("annullamento e errori del modello fermano tutto", async () => {
    const stop = new AbortController();
    const t = setup(ours, { guide: () => new Promise(() => stop.abort()) }, { signal: stop.signal });
    await expect(t.run()).rejects.toMatchObject({ name: "AbortError" });

    const failing = setup(ours, {
      guide: relay(["catalog"]),
      catalog: () => Promise.reject(new TypeError("boom")),
    });
    await expect(failing.run()).rejects.toMatchObject({ code: "LLM_ERROR" });
  });

  const root = net("n", [agent("guide")]);

  it("conferma sì: ricevuta; conferma no: ACTION_REJECTED", async () => {
    for (const ok of [true, false]) {
      const run = vi.fn(async () => ({ id: "g1" }));
      const confirm = vi.fn(async () => ok);
      const t = setup(root, { guide: relay(["create_game", { name: "A" }]) }, { actions: [action(run)], confirm });
      const answer = await t.run();
      expect(confirm).toHaveBeenCalledWith({ action: "create_game", method: "POST", url: "/api/company/custom-games", args: { name: "A" } });
      expect(run).toHaveBeenCalledTimes(ok ? 1 : 0);
      expect(answer).toContain(ok ? "g1" : "ACTION_REJECTED");
      expect(t.trace.some((e) => e.type === "receipt")).toBe(ok);
    }
  });

  it("esito sconosciuto: nessun nuovo tentativo, nemmeno se il modello richiama", async () => {
    const run = vi.fn(async () => {
      throw new AgenticError("ACTION_UNKNOWN_OUTCOME", "timeout");
    });
    const confirm = vi.fn(async () => true);
    let turns = 0;
    const script = { guide: () => (++turns < 3 ? call(["create_game", { name: "A" }]) : say("fine")) };
    const t = setup(root, script, { actions: [action(run)], confirm });
    expect(await t.run()).toBe("fine");
    expect(run).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(t.errors()).toEqual(["ACTION_UNKNOWN_OUTCOME", "ACTION_UNKNOWN_OUTCOME"]);
  });

  it("nessuna scrittura se la conferma arriva dopo la scadenza", async () => {
    const run = vi.fn(async () => 1);
    const confirm = () => new Promise<boolean>((r) => setTimeout(() => r(true), 40));
    const t = setup(root, { guide: relay(["create_game", { name: "A" }]) }, { actions: [action(run)], confirm, limits: { ...MAX_LIMITS, deadlineMs: 10 } });
    await expect(t.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    await new Promise((r) => setTimeout(r, 50));
    expect(run).not.toHaveBeenCalled();
  });

  it("azione non disponibile non offerta", async () => {
    const t = setup(root, { guide: () => say("ok") }, { actions: [action(async () => 1, { available: () => false })] });
    await t.run();
    expect(t.offered("guide")).toEqual([]);
  });
});
