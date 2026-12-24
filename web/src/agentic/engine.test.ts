import { describe, expect, it, vi } from "vitest";
import { limitsFromManifest, runNetwork } from "./engine";
import {
  AgenticError,
  MAX_LIMITS,
  type AgentDef,
  type BridgeSession,
  type ChatMessage,
  type ConfirmRequest,
  type LlmRequest,
  type LoadedNetwork,
  type McpClient,
  type RunClock,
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

  it("la memoria va solo al front man della nostra rete: ultime 3 coppie, accorciate", async () => {
    const history = [1, 2, 3, 4].map((n) => ({ question: `domanda-${n}`, answer: `risposta-${n}` + "x".repeat(5000) }));
    const advisor = net("advisor_net", [agent("advisor", "helper"), agent("helper")], { origin: PEER });
    const inside = { advisor: relay(["helper"]), helper: () => say("corso") };
    const home = net("guide_net", [agent("guide", "catalog", "slot"), agent("catalog")], { slots: ["slot"], links: { slot: advisor.url } });
    const t = setup(home, { ...inside, guide: relay(["catalog"], ["slot"]), catalog: () => say("ok") }, { history }, [advisor]);
    await t.run();
    const [first] = t.requests;
    expect(first.messages.map((m) => m.role)).toEqual(["system", "user", "assistant", "user", "assistant", "user", "assistant", "user"]);
    expect(first.messages[1].content).toBe("domanda-2");
    expect(first.messages[2].content).toHaveLength(1200);
    expect(first.messages[7].content).toBe("ciao");
    const others = t.requests.filter((r) => r.agent !== "guide");
    expect(new Set(others.map((r) => r.agent))).toEqual(new Set(["catalog", "advisor", "helper"]));
    expect(JSON.stringify(others.map((r) => r.messages))).not.toMatch(/domanda-|risposta-/);

    // Neanche quando la rete esterna è quella attiva
    const direct = setup(advisor, inside, { history });
    await direct.run();
    expect(direct.requests.length).toBeGreaterThan(1);
    expect(JSON.stringify(direct.requests.map((r) => r.messages))).not.toMatch(/domanda-|risposta-/);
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

  it("nome doppio: suffisso, e ogni nome porta alla sua destinazione", async () => {
    const root = net("n", [agent("guide", { url: "/a", tools: ["list_rooms"] }, { url: "/b", tools: ["list_rooms"] })]);
    const t = setup(root, { guide: relay(["list_rooms_2", { role: "x" }]) });
    await t.run();
    expect(t.offered("guide")).toEqual(["list_rooms", "list_rooms_2"]);
    expect(t.mcp.callTool).toHaveBeenCalledWith(`${SELF}/b`, "list_rooms", { role: "x" }, expect.anything());
  });

  it("stessa destinazione da link slot e rete collegata: una volta sola, senza errori", async () => {
    const advisor = net("advisor", [agent("adv")], { origin: PEER });
    const namesake = net("training", [agent("oth")], { origin: "https://other.example" });
    const root = net("n", [agent("guide", "training")], { slots: ["training"], links: { training: advisor.url } });
    const t = setup(root, { guide: () => say("ok") }, { connected: [advisor, namesake] });
    await t.run();
    expect(t.offered("guide")).toEqual(["training", "training_2"]);
    expect(t.errors()).toEqual([]);
  });

  it("nomi per il modello: solo caratteri ammessi, al massimo 64, unici", async () => {
    const long = "x".repeat(90);
    const peers = ["my.network", "my_network", `${long}.a`, `${long}.b`].map((n) => net(n, [agent(n)], { origin: PEER }));
    const script = Object.fromEntries(peers.map((p) => [p.name, () => say(p.name)]));
    const x = "x".repeat(64);
    const names = ["my_network", "my_network_2", x, `${x.slice(2)}_2`];
    Object.assign(script, { guide: relay(...names.map((n): [string] => [n])) });
    const t = setup(net("n", [agent("guide", ...peers.map((p) => p.url))]), script, { limits: { ...MAX_LIMITS, maxCallsPerPeer: 9 } }, peers);
    expect(await t.run()).toBe(peers.map((p) => p.name).join("|"));
    expect(t.offered("guide")).toEqual(names);
  });

  it("MCP di un altro sito: elenco e chiamate contano nei limiti remoti", async () => {
    const url = "https://m.example/mcp";
    const root = net("n", [agent("guide", { url, tools: ["list_rooms"] })]);
    const one: [string, unknown] = ["list_rooms", { role: "x" }];
    for (const limits of [{ maxCallsPerPeer: 2 }, { maxRemoteCalls: 2 }]) {
      const t = setup(root, { guide: relay(one, one) }, { limits: { ...MAX_LIMITS, ...limits } });
      expect(await t.run()).toContain("BUDGET_EXCEEDED");
      expect(t.mcp.listTools).toHaveBeenCalledTimes(1);
      expect(t.mcp.callTool).toHaveBeenCalledTimes(1);
    }
    const none = setup(root, { guide: () => say("ok") }, { limits: { ...MAX_LIMITS, maxRemoteCalls: 0 } });
    expect(await none.run()).toBe("ok");
    expect(none.mcp.listTools).not.toHaveBeenCalled();
    expect(none.errors()).toEqual(["BUDGET_EXCEEDED"]);
  });

  it("al massimo 48 chiamate di strumenti per risposta", async () => {
    const root = net("n", [agent("guide", { url: "/api/mcp", tools: ["list_rooms"] })]);
    const t = setup(root, { guide: relay(...Array(50).fill(["list_rooms", { role: "x" }])) });
    expect(await t.run()).toContain("Too many tool calls");
    expect(t.mcp.callTool).toHaveBeenCalledTimes(48);
  });

  it("maxConcurrency vale per l'intera risposta sulle chiamate foglia, senza blocchi", async () => {
    let running = 0;
    let peak = 0;
    const one: [string, unknown] = ["list_rooms", { role: "x" }];
    const root = net("n", [agent("guide", "a", "b"), agent("a", { url: "/api/mcp", tools: ["list_rooms"] }), agent("b", { url: "/api/mcp", tools: ["list_rooms"] })]);
    const t = setup(root, { guide: relay(["a"], ["b"]), a: relay(one, one), b: relay(one, one) });
    vi.mocked(t.mcp.callTool).mockImplementation(async () => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return "ok";
    });
    expect(await t.run()).toBe("ok|ok|ok|ok");
    expect(peak).toBe(2);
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
    expect(t.load).toHaveBeenCalledWith(advisor.url, expect.anything(), "q");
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

  const bridged = (name: string, tools: AgentDef[], extra = {}) =>
    net(name, tools, { origin: PEER, bridge: { url: `${PEER}/bridge.html`, actions: ["get_tours", "get_prices"] }, ...extra });
  const website = (name: string, toolbox = name) => ({ name, toolbox }) as AgentDef;
  const session = () => ({
    actions: ["get_tours", "get_prices"].map((name) => ({ name, parameters: { type: "object" as const, additionalProperties: false } })),
    execute: vi.fn<BridgeSession["execute"]>(async (name) => `dati di ${name}`),
    close: vi.fn(),
  });

  it("ponte: ogni agente ha solo le letture che elenca, un'apertura per risposta, poi si chiude", async () => {
    const tours = bridged("tours", [
      agent("front", "helper", "website_get_tours", "website_book", "website_ghost", "coded"),
      agent("helper", "prices"),
      website("website_get_tours"),
      website("prices", "website_get_prices"),
      website("website_book"),
      website("coded", "altro"),
    ]);
    const s = session();
    const openBridge = vi.fn(async () => s);
    const script = { guide: relay(["tours"]), front: relay(["helper"], ["website_get_tours", {}]), helper: relay(["prices", {}]) };
    const t = setup(net("n", [agent("guide")]), script, { openBridge, connected: [tours] });
    expect(await t.run()).toBe("dati di get_prices|dati di get_tours");
    expect(t.offered("front")).toEqual(["helper", "website_get_tours"]);
    expect(t.offered("helper")).toEqual(["prices"]);
    expect(t.trace).toContainEqual({ type: "tool", name: "prices", kind: "bridge", target: `${PEER}/bridge.html` });
    expect(openBridge).toHaveBeenCalledTimes(1);
    expect(s.close).toHaveBeenCalledTimes(1);
    // Il front man di un altro sito riceve la domanda così com'è
    expect(t.requests.find((r) => r.agent === "front")!.messages[1].content).toBe("q");
  });

  it("ponte: senza voci toolbox tutte le letture a ogni agente; ogni chiamata conta per il sito", async () => {
    const s = session();
    const read: [string, unknown] = ["website_get_tours", {}];
    const t = setup(bridged("old", [agent("x")]), { x: relay(read, read, read) }, { openBridge: async () => s });
    expect(await t.run()).toMatch(/^dati di get_tours\|dati di get_tours\|.*BUDGET_EXCEEDED/);
    expect(t.offered("x")).toEqual(["website_get_tours", "website_get_prices"]);
    expect(s.execute).toHaveBeenCalledTimes(2);
  });

  it("la nostra rete non riceve mai strumenti dal ponte", async () => {
    const openBridge = vi.fn(async () => session());
    const home = bridged("n", [agent("guide", "website_get_tours"), website("website_get_tours")], { origin: SELF });
    const old = bridged("n", [agent("guide")], { origin: SELF });
    for (const ours of [home, old]) {
      const t = setup(ours, { guide: () => say("ok") }, { openBridge, connected: [bridged("tours", [agent("front")])] });
      await t.run();
      expect(t.offered("guide")).toEqual(["tours"]);
    }
    expect(openBridge).not.toHaveBeenCalled();
  });

  it("ponte che non si apre: errore nella traccia e risposta senza quegli strumenti", async () => {
    const openBridge = vi.fn(async () => Promise.reject(new AgenticError("CAPABILITY_UNAVAILABLE", "chiuso")));
    const t = setup(bridged("old", [agent("x", "y"), agent("y")]), { x: relay(["y"]), y: () => say("so solo questo") }, { openBridge });
    expect(await t.run()).toBe("so solo questo");
    expect(t.offered("y")).toEqual([]);
    expect(t.errors()).toEqual(["CAPABILITY_UNAVAILABLE"]);
    expect(openBridge).toHaveBeenCalledTimes(1);
  });

  it("rete chiamata per indirizzo: la descrizione viene da link_labels", async () => {
    const root = net("n", [agent("guide", `${PEER}/x`)]);
    root.def.link_labels = { [`${PEER}/x`]: "Corsi" };
    const t = setup(root, { guide: () => say("ok") });
    await t.run();
    expect(t.requests[0].tools!.map((x) => x.function)).toEqual([expect.objectContaining({ name: "x", description: "Corsi" })]);
  });

  it("link slot con callers di un'altra forma: non offerto", async () => {
    const root = net("n", [agent("guide", "slot")], { links: { slot: `${PEER}/x` } });
    root.def.link_slots = { slot: { callers: "guide" as unknown as string[] } };
    const t = setup(root, { guide: () => say("ok") });
    await t.run();
    expect(t.offered("guide")).toEqual([]);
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

  it("limite per sito e limite remoto totale tornano all'agente che chiama", async () => {
    const same = chain(4, () => PEER);
    const t = setup(same[0], chainScript(4), {}, same);
    expect(await t.run()).toContain("BUDGET_EXCEEDED");
    expect(t.load).toHaveBeenCalledTimes(2);
    expect(t.errors()).toEqual(["BUDGET_EXCEEDED"]);

    const peer = net("p", [agent("p")], { origin: PEER });
    const u = setup(net("n", [agent("guide", peer.url)]), { guide: relay(["p"], ["p"]), p: () => say("ok") }, { limits: { ...MAX_LIMITS, maxRemoteCalls: 1 } }, [peer]);
    expect(await u.run()).toMatch(/^ok\|.*BUDGET_EXCEEDED/);
  });

  it("limiti di chiamate di agenti e di turni: fatali solo i turni del front man", async () => {
    const script = { guide: relay(["catalog"], ["catalog"]), catalog: () => say("ok") };
    const t = setup(net("n", [agent("guide", "catalog"), agent("catalog")]), script, { limits: { ...MAX_LIMITS, maxAgentCalls: 2 } });
    expect(await t.run()).toMatch(/^ok\|.*BUDGET_EXCEEDED/);

    const inner = setup(net("n", [agent("guide", "catalog"), agent("catalog")]), { guide: relay(["catalog"]), catalog: () => call(["nope"]) });
    expect(await inner.run()).toContain("used all its turns");

    const loop = setup(ours, { guide: () => call(["nope"]) });
    await expect(loop.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    expect(loop.requests).toHaveLength(MAX_LIMITS.maxIterations);
    // Cronologia: sistema + al massimo 20, mai un risultato senza richiesta
    const many = setup(ours, { guide: (req) => (req.messages.length > 2 ? say("fine") : call(...Array(25).fill(["nope"]))) });
    await many.run();
    expect(many.requests[1].messages.map((m) => m.role).slice(0, 3)).toEqual(["system", "assistant", "tool"]);
  });

  it("ultimo turno senza strumenti: uno strumento alla volta e poi la risposta", async () => {
    const t = setup(ours, { guide: (req) => (req.tools ? call(["nope"]) : say("chiudo")) });
    expect(await t.run()).toBe("chiudo");
    expect(t.requests).toHaveLength(MAX_LIMITS.maxIterations);
    expect(t.requests.at(-1)!.tools).toBeUndefined();
  });

  it("risposta vuota: un altro giro, uno solo, chiedendo poche frasi", async () => {
    let turns = 0;
    const t = setup(ours, { guide: () => say(turns++ ? "eccomi" : " ") });
    expect(await t.run()).toBe("eccomi");
    expect(t.requests[1].messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining("few sentences") });
    const mute = setup(ours, { guide: () => say("") });
    expect(await mute.run()).toBe("");
    expect(mute.requests).toHaveLength(2);
  });

  it('argomenti: "30" diventa un numero e un facoltativo null si toglie', async () => {
    const run = vi.fn(async () => "ok");
    const parameters: SiteAction["parameters"] = {
      type: "object",
      properties: { minutes: { type: "integer" }, note: { type: "string" }, name: { type: "string" } },
      required: ["name"],
    };
    const t = setup(ours, { guide: relay(["create_game", { name: "30", minutes: "30", note: null }]) }, { actions: [action(run, { parameters })] });
    await t.run();
    expect(run).toHaveBeenCalledWith({ name: "30", minutes: 30 }, expect.anything(), expect.anything());
  });

  it("temperature della nostra rete, non di quelle di altri siti", async () => {
    const warm = (origin?: string) => {
      const n = net("n", [agent("guide")], { origin });
      n.def.llm_config = { temperature: 0.2 };
      return setup(n, { guide: () => say("ok") });
    };
    const own = warm();
    await own.run();
    expect(own.requests[0].temperature).toBe(0.2);
    const other = warm(PEER);
    await other.run();
    expect(other.requests[0].temperature).toBeUndefined();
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
      const requestId = expect.stringMatching(/^[0-9a-f-]{36}$/);
      expect(confirm).toHaveBeenCalledWith({ action: "create_game", method: "POST", url: `${SELF}/api/company/custom-games`, args: { name: "A" }, requestId });
      expect(run).toHaveBeenCalledTimes(ok ? 1 : 0);
      expect(answer).toContain(ok ? "g1" : "ACTION_REJECTED");
      expect(t.trace.some((e) => e.type === "receipt")).toBe(ok);
      if (ok) {
        const id = (confirm.mock.calls[0] as unknown as [ConfirmRequest])[0].requestId;
        expect(run).toHaveBeenCalledWith({ name: "A" }, expect.anything(), id);
        expect(t.trace).toContainEqual({ type: "receipt", action: "create_game", requestId: id, receipt: { id: "g1" } });
      }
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

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it("la conferma ferma la scadenza, e la scadenza non interrompe l'invio", async () => {
    let signal: AbortSignal | undefined;
    const run = vi.fn<SiteAction["run"]>(async (_args, s) => {
      signal = s;
      await wait(60);
      return 1;
    });
    const confirm = async () => (await wait(60), true);
    const t = setup(root, { guide: relay(["create_game", { name: "A" }]) }, { actions: [action(run)], confirm, limits: { ...MAX_LIMITS, deadlineMs: 30 } });
    await expect(t.run()).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    expect(signal!.aborted).toBe(false);
    expect(t.trace.some((e) => e.type === "receipt")).toBe(true);
  });

  it("l'interfaccia ferma l'orologio ricevuto con onClock", async () => {
    let clock: RunClock;
    const guide = async () => {
      clock.pause();
      await wait(60);
      clock.resume();
      return say("ok");
    };
    const t = setup(root, { guide }, { onClock: (c) => (clock = c), limits: { ...MAX_LIMITS, deadlineMs: 30 } });
    expect(await t.run()).toBe("ok");
  });

  it("nessuna scrittura se la conferma arriva dopo l'annullamento", async () => {
    const run = vi.fn(async () => 1);
    const stop = new AbortController();
    const confirm = async () => (stop.abort(), await wait(10), true);
    const t = setup(root, { guide: relay(["create_game", { name: "A" }]) }, { actions: [action(run)], confirm, signal: stop.signal });
    await expect(t.run()).rejects.toMatchObject({ name: "AbortError" });
    await wait(30);
    expect(run).not.toHaveBeenCalled();
  });

  it("azione non disponibile non offerta", async () => {
    const t = setup(root, { guide: () => say("ok") }, { actions: [action(async () => 1, { available: () => false })] });
    await t.run();
    expect(t.offered("guide")).toEqual([]);
  });
});

describe("uscito dalla pagina", () => {
  const sent = (trace: TraceEvent[]) => trace.filter((e) => e.type === "sent");

  it("la domanda per una rete di un altro sito arriva al consenso e alla traccia, parola per parola", async () => {
    const peer = net("advisor", [agent("advisor")], { origin: PEER });
    const t = setup(net("n", [agent("guide", peer.url)]), { guide: relay(["advisor", { inquiry: "Cerco un elettricista" }]), advisor: () => say("ok") }, {}, [peer]);
    await t.run();
    expect(t.load).toHaveBeenCalledWith(peer.url, expect.anything(), "Cerco un elettricista");
    expect(sent(t.trace)).toEqual([{ type: "sent", origin: PEER, text: "Cerco un elettricista" }]);
  });

  it("anche gli argomenti di un MCP esterno, non quelli del nostro", async () => {
    const tools = [agent("guide", { url: PEER + "/mcp", tools: ["list_rooms"] })];
    const t = setup(net("n", tools), { guide: relay(["list_rooms", { role: "x" }]) });
    await t.run();
    expect(sent(t.trace)).toEqual([{ type: "sent", origin: PEER, text: 'list_rooms {"role":"x"}' }]);
    const own = setup(net("n", [agent("guide", { url: "/mcp", tools: ["list_rooms"] })]), { guide: relay(["list_rooms", { role: "x" }]) });
    await own.run();
    expect(sent(own.trace)).toEqual([]);
  });
});
