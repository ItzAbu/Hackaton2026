// Motore degli agenti (docs/agentic-web.md, "Regole precise del motore"): esegue una rete pubblicata
// come dati, con limiti per l'intera risposta e fail closed.
import {
  AgenticError,
  MAX_LIMITS,
  type AgentDef,
  type ChatMessage,
  type ErrorCode,
  type JsonSchema,
  type Limits,
  type LoadedNetwork,
  type Manifest,
  type McpRef,
  type RunOptions,
  type SiteAction,
  type ToolCall,
  type ToolSpec,
  type TraceEvent,
} from "./types";
import { validateArgs } from "./validate";

const HISTORY = 20;
const FATAL: ErrorCode[] = ["BUDGET_EXCEEDED", "LLM_NOT_CONFIGURED", "LLM_ERROR"];
const INQUIRY: JsonSchema = { type: "object", properties: { inquiry: { type: "string" } }, required: ["inquiry"] };

export function limitsFromManifest(m?: Manifest): Limits {
  const low = (value: unknown, max: number, scale = 1) =>
    typeof value === "number" && value >= 0 ? Math.min(Math.floor(value * scale), max) : max;
  const l = m?.limits ?? {};
  return {
    maxDepth: low(l.max_depth, MAX_LIMITS.maxDepth),
    maxAgentCalls: low(l.max_agent_calls, MAX_LIMITS.maxAgentCalls),
    maxRemoteCalls: low(l.max_remote_calls, MAX_LIMITS.maxRemoteCalls),
    maxCallsPerPeer: low(l.max_calls_per_peer, MAX_LIMITS.maxCallsPerPeer),
    maxConcurrency: Math.max(1, low(l.max_concurrency, MAX_LIMITS.maxConcurrency)),
    deadlineMs: low(l.deadline_seconds, MAX_LIMITS.deadlineMs, 1000),
    maxIterations: MAX_LIMITS.maxIterations,
  };
}

/** Una rete in esecuzione: catena di reti percorsa e dati privati che ha ricevuto */
interface Scope {
  net: LoadedNetwork;
  chain: string[];
  slyData: Record<string, unknown>;
}

interface Tool {
  name: string;
  description?: string;
  schema: JsonSchema;
  kind: Extract<TraceEvent, { type: "tool" }>["kind"];
  target?: string;
  run(args: Record<string, unknown>): Promise<string>;
}

const keyOf = (n: LoadedNetwork) => `${n.origin}|${n.name}`;
const absolute = (url: string, net: LoadedNetwork) => (url.startsWith("/") ? net.base + url : url);

/** Sistema + ultimi messaggi, senza risultati di strumenti rimasti senza la richiesta */
function recent(messages: ChatMessage[]): ChatMessage[] {
  const [system, ...rest] = messages;
  let start = Math.max(0, rest.length - HISTORY);
  while (rest[start]?.role === "tool") start++;
  // Più di HISTORY risultati in un turno solo: meglio tenere tutto il turno
  if (start === rest.length) while (start > 0 && rest[--start].role === "tool");
  return [system, ...rest.slice(start)];
}

export async function runNetwork(opts: RunOptions): Promise<string> {
  const { limits, llm, mcp, selfOrigin, onTrace } = opts;
  const stop = new AbortController();
  const deadline = AbortSignal.timeout(limits.deadlineMs);
  const signal = AbortSignal.any([stop.signal, deadline, ...(opts.signal ? [opts.signal] : [])]);
  let agentCalls = 0;
  let remoteCalls = 0;
  const callsPerPeer = new Map<string, number>();
  const unknownOutcome = new Set<string>();
  let confirmQueue: Promise<unknown> = Promise.resolve();

  /** La scadenza e l'annullamento valgono anche se chi è chiamato ignora il segnale */
  const until = <T>(promise: Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
      if (signal.aborted) abort();
    });

  const isFatal = (e: unknown) => signal.aborted || (e instanceof AgenticError && FATAL.includes(e.code));

  /** Traccia l'errore e lo restituisce nella forma che legge il modello */
  const report = (e: unknown) => {
    const error =
      e instanceof AgenticError
        ? { code: e.code, message: e.message }
        : { code: "CAPABILITY_UNAVAILABLE" as const, message: "Tool failed" };
    onTrace({ type: "error", ...error });
    return JSON.stringify({ error });
  };

  function countRemote(origin: string) {
    const perPeer = (callsPerPeer.get(origin) ?? 0) + 1;
    if (++remoteCalls > limits.maxRemoteCalls) throw new AgenticError("BUDGET_EXCEEDED", "Too many remote calls");
    if (perPeer > limits.maxCallsPerPeer) throw new AgenticError("BUDGET_EXCEEDED", `Too many calls to ${origin}`);
    callsPerPeer.set(origin, perPeer);
  }

  async function runAgent(scope: Scope, name: string, input: string, top: boolean): Promise<string> {
    signal.throwIfAborted();
    if (++agentCalls > limits.maxAgentCalls) throw new AgenticError("BUDGET_EXCEEDED", "Too many agent calls");
    const agent = scope.net.def.tools.find((a) => a.name === name);
    if (!agent) throw new AgenticError("INVALID_NETWORK", `Agent "${name}" not found`);
    onTrace({ type: "agent", name, network: scope.net.name, depth: scope.chain.length - 1 });

    const tools = await toolsFor(scope, agent, top);
    const specs: ToolSpec[] = [...tools.values()].map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.schema },
    }));
    const messages: ChatMessage[] = [
      { role: "system", content: agent.instructions ?? agent.function?.description ?? "" },
      { role: "user", content: input },
    ];

    for (let turn = 1; turn <= limits.maxIterations; turn++) {
      signal.throwIfAborted();
      let reply: ChatMessage;
      try {
        reply = await until(
          llm.complete({
            messages: recent(messages),
            tools: specs.length ? specs : undefined,
            signal,
            onDelta: top ? opts.onDelta : undefined,
          }),
        );
      } catch (e) {
        if (signal.aborted || e instanceof AgenticError) throw e;
        throw new AgenticError("LLM_ERROR", "The model request failed");
      }
      const calls = reply.tool_calls;
      if (!calls?.length) return reply.content ?? "";
      // All'ultimo turno nessuno leggerebbe i risultati: non si esegue nulla
      if (turn === limits.maxIterations) break;
      messages.push({ role: "assistant", content: reply.content, tool_calls: calls });
      messages.push(...(await runCalls(tools, calls)));
    }
    throw new AgenticError("BUDGET_EXCEEDED", `Agent "${name}" used all its turns`);
  }

  async function runCalls(tools: Map<string, Tool>, calls: ToolCall[]): Promise<ChatMessage[]> {
    const results: ChatMessage[] = [];
    let next = 0;
    const worker = async () => {
      while (next < calls.length) {
        signal.throwIfAborted();
        const i = next++;
        results[i] = { role: "tool", tool_call_id: calls[i].id, content: await runCall(tools, calls[i]) };
      }
    };
    await Promise.all(Array.from({ length: Math.min(limits.maxConcurrency, calls.length) }, worker));
    return results;
  }

  async function runCall(tools: Map<string, Tool>, call: ToolCall): Promise<string> {
    try {
      const { name, arguments: raw } = call.function;
      const tool = tools.get(name);
      if (!tool) throw new AgenticError("CAPABILITY_UNAVAILABLE", `Unknown tool "${name}"`);
      let args: unknown;
      try {
        args = JSON.parse(raw || "{}");
      } catch {
        throw new AgenticError("ACTION_INVALID_ARGS", `${name}: arguments are not valid JSON`);
      }
      const errors = validateArgs({ ...tool.schema, type: "object" }, args);
      if (errors.length) throw new AgenticError("ACTION_INVALID_ARGS", `${name}: ${errors.join("; ")}`);
      onTrace({ type: "tool", name, kind: tool.kind, target: tool.target });
      return await tool.run(args as Record<string, unknown>);
    } catch (e) {
      if (isFatal(e)) throw e;
      return report(e);
    }
  }

  /** Strumenti offerti al modello, nell'ordine di `tools`; con due nomi uguali vince il primo */
  async function toolsFor(scope: Scope, agent: AgentDef, top: boolean): Promise<Map<string, Tool>> {
    const { net } = scope;
    const tools = new Map<string, Tool>();
    const add = (tool: Tool) => {
      if (tools.has(tool.name)) report(new AgenticError("CAPABILITY_UNAVAILABLE", `Duplicate tool name "${tool.name}" ignored`));
      else tools.set(tool.name, tool);
    };
    for (const ref of agent.tools ?? []) {
      if (typeof ref !== "string") {
        for (const tool of await mcpTools(ref, net)) add(tool);
        continue;
      }
      const inner = net.def.tools.find((a) => a.name === ref);
      if (inner) {
        add({
          name: ref,
          description: inner.function?.description,
          schema: inner.function?.parameters ?? INQUIRY,
          kind: "agent",
          run: (args) => runAgent(scope, ref, JSON.stringify(args), false),
        });
      } else if (net.def.link_slots && Object.hasOwn(net.def.link_slots, ref)) {
        if (Object.hasOwn(net.links, ref) && net.links[ref])
          add(remoteTool(scope, agent, ref, net.links[ref], net.def.link_labels?.[ref]));
      } else {
        const url = absolute(ref, net);
        const name = url.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop()!;
        add(remoteTool(scope, agent, name, url));
      }
    }
    // Azioni del sito e reti collegate: solo il front man della nostra rete
    if (top && net.origin === selfOrigin) {
      for (const action of opts.actions) if (action.available()) add(actionTool(action));
      for (const peer of opts.connected) add(remoteTool(scope, agent, peer.name, peer.url, peer.description, peer));
    }
    return tools;
  }

  async function mcpTools(ref: McpRef, net: LoadedNetwork): Promise<Tool[]> {
    const url = absolute(ref.url, net);
    try {
      const listed = await until(mcp.listTools(url, signal));
      const wanted = ref.tools ? ref.tools.flatMap((n) => listed.find((t) => t.name === n) ?? []) : listed;
      return wanted.map((t) => ({
        name: t.name,
        description: t.description,
        schema: t.inputSchema ?? { type: "object" },
        kind: "mcp",
        target: url,
        run: (args) => until(mcp.callTool(url, t.name, args, signal)),
      }));
    } catch (e) {
      if (isFatal(e)) throw e;
      report(e);
      return [];
    }
  }

  function remoteTool(
    scope: Scope,
    caller: AgentDef,
    name: string,
    url: string,
    description?: string,
    loaded?: LoadedNetwork,
  ): Tool {
    return {
      name,
      description,
      schema: INQUIRY,
      kind: "network",
      target: url,
      run: async (args) => {
        countRemote(loaded?.origin ?? new URL(url).origin);
        const net = loaded ?? (await until(opts.peers.load(url, signal)));
        if (scope.chain.includes(keyOf(net))) throw new AgenticError("COMPOSITION_CYCLE", `Cycle through ${net.url}`);
        if (scope.chain.length >= limits.maxDepth)
          throw new AgenticError("COMPOSITION_DEPTH", `Too many nested networks at ${net.url}`);
        const allowed = caller.allow?.to_downstream?.sly_data;
        const slyData = Object.fromEntries(
          Object.entries(scope.slyData).filter(([k]) => Array.isArray(allowed) && allowed.includes(k)),
        );
        // La risposta è solo testo: nessun campo di sly_data torna indietro
        return enter({ net, chain: [...scope.chain, keyOf(net)], slyData }, JSON.stringify(args), false);
      },
    };
  }

  function actionTool(action: SiteAction): Tool {
    const { name, description, parameters, effect, target } = action;
    return {
      name,
      description,
      schema: parameters,
      kind: "action",
      target: target.url,
      run: async (args) => {
        const assertKnown = () => {
          if (unknownOutcome.has(name))
            throw new AgenticError("ACTION_UNKNOWN_OUTCOME", `${name}: outcome unknown, not retried`);
        };
        assertKnown();
        if (effect === "write") {
          // Una conferma alla volta
          const asked = confirmQueue.then(() => {
            signal.throwIfAborted();
            assertKnown();
            return opts.confirm({ action: name, method: target.method, url: target.url, args });
          });
          confirmQueue = asked.catch(() => {});
          const ok = await until(asked);
          signal.throwIfAborted();
          assertKnown();
          if (!ok) throw new AgenticError("ACTION_REJECTED", `${name}: rejected by the user`);
        }
        try {
          // Senza until: dopo l'invio è l'azione a dire se l'esito è sconosciuto
          const receipt = (await action.run(args, signal)) ?? null;
          onTrace({ type: "receipt", action: name, receipt });
          return JSON.stringify(receipt);
        } catch (e) {
          if (e instanceof AgenticError && e.code === "ACTION_UNKNOWN_OUTCOME") {
            unknownOutcome.add(name);
            // Si traccia anche se intanto è scaduto il tempo
            if (signal.aborted) report(e);
          }
          throw e;
        }
      },
    };
  }

  /** Esegue il front man di una rete; quelle di altri siti dichiarano cosa hanno ricevuto */
  function enter(scope: Scope, input: string, top: boolean): Promise<string> {
    const { net, chain } = scope;
    if (!top || net.origin !== selfOrigin) {
      onTrace({ type: "network", name: net.name, origin: net.origin, depth: chain.length - 1 });
      onTrace({ type: "sly_data", network: net.name, origin: net.origin, keys: Object.keys(scope.slyData) });
    }
    return runAgent(scope, net.frontMan, input, top);
  }

  onTrace({ type: "router", label: llm.label });
  try {
    signal.throwIfAborted();
    const net = opts.network;
    const own = net.origin === selfOrigin;
    if (!own) countRemote(net.origin);
    // Una rete di un altro sito scelta come attiva non riceve nulla: nessun agente l'ha autorizzata
    return await enter({ net, chain: [keyOf(net)], slyData: own ? opts.slyData : {} }, opts.input, true);
  } catch (e) {
    stop.abort(); // ferma le chiamate parallele ancora in corso
    if (opts.signal?.aborted) throw opts.signal.reason;
    const error =
      e instanceof AgenticError && FATAL.includes(e.code)
        ? e
        : deadline.aborted
          ? new AgenticError("BUDGET_EXCEEDED", "Time limit reached")
          : e;
    if (error instanceof AgenticError) onTrace({ type: "error", code: error.code, message: error.message });
    throw error;
  }
}
