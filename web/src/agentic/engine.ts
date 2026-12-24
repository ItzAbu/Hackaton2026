// Motore degli agenti (docs/agentic-web.md, "Regole precise del motore"): esegue una rete pubblicata
// come dati, con limiti per l'intera risposta e fail closed.
import {
  AgenticError,
  MAX_LIMITS,
  type AgentDef,
  type BridgeSession,
  type ChatMessage,
  type ErrorCode,
  type JsonSchema,
  type Limits,
  type LoadedNetwork,
  type Manifest,
  type McpRef,
  type McpTool,
  type RunClock,
  type RunOptions,
  type SiteAction,
  type ToolCall,
  type ToolSpec,
  type TraceEvent,
} from "./types";
import { coerceArgs, validateArgs, WEBSITE } from "./validate";

const HISTORY = 20;
/** Memoria della conversazione: ultime coppie, e caratteri di ogni testo */
const PAST_TURNS = 3;
const PAST_CHARS = 1200;
// shortcut: tetto fisso, non nel manifest; renderlo un limite se una rete legittima lo raggiunge
const MAX_TOOL_CALLS = 48;
// I limiti di una singola chiamata non sono qui: tornano all'agente che chiama (fail closed)
const FATAL: ErrorCode[] = ["LLM_NOT_CONFIGURED", "LLM_ERROR"];
const SHORT_REPLY = "Your reply was empty. Reply now in a few sentences, in the language of the user.";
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
/** Voce "toolbox": non è un agente, è il nome di uno strumento del sito che pubblica la rete */
const toolboxOf = (agent: AgentDef) => (agent as { toolbox?: unknown }).toolbox;
const namesWebsite = (agent: AgentDef) => String(toolboxOf(agent) ?? "").startsWith(WEBSITE);

/** Scadenza fermabile; le pause si possono sovrapporre (consenso e conferma insieme) */
function deadlineClock(ms: number) {
  const expired = new AbortController();
  let left = ms;
  let since = 0;
  let paused = 0;
  let done = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    since = performance.now();
    timer = setTimeout(() => expired.abort(new DOMException("Time limit reached", "TimeoutError")), left);
  };
  start();
  const clock: RunClock = {
    pause() {
      if (done || paused++) return;
      clearTimeout(timer);
      left -= performance.now() - since;
    },
    resume() {
      if (!done && paused && !--paused) start();
    },
  };
  const end = () => {
    done = true;
    clearTimeout(timer);
  };
  return { clock, signal: expired.signal, end };
}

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
  const time = deadlineClock(limits.deadlineMs);
  const deadline = time.signal;
  const signal = AbortSignal.any([stop.signal, deadline, ...(opts.signal ? [opts.signal] : [])]);
  let agentCalls = 0;
  let remoteCalls = 0;
  let toolCalls = 0;
  let busy = 0;
  const waiting: (() => void)[] = [];
  const listed = new Map<string, Promise<McpTool[]>>();
  const callsPerPeer = new Map<string, number>();
  const unknownOutcome = new Set<string>();
  /** Un ponte per rete e per risposta; null: non si è aperto */
  const bridges = new Map<string, Promise<BridgeSession | null>>();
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

  /** maxConcurrency per l'intera risposta, solo sulle chiamate foglia: sulle deleghe bloccherebbe */
  async function leaf<T>(work: () => Promise<T>): Promise<T> {
    while (busy >= limits.maxConcurrency) await new Promise<void>((resolve) => waiting.push(resolve));
    signal.throwIfAborted();
    busy++;
    try {
      return await work();
    } finally {
      busy--;
      waiting.shift()?.();
    }
  }

  /** Una chiamata rifiutata non consuma il limite */
  function countRemote(origin: string) {
    const perPeer = (callsPerPeer.get(origin) ?? 0) + 1;
    if (remoteCalls >= limits.maxRemoteCalls) throw new AgenticError("BUDGET_EXCEEDED", "Too many remote calls");
    if (perPeer > limits.maxCallsPerPeer) throw new AgenticError("BUDGET_EXCEEDED", `Too many calls to ${origin}`);
    remoteCalls++;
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
    // Mai a reti di altri siti né agli agenti interni
    const past = top && scope.net.origin === selfOrigin ? (opts.history ?? []).slice(-PAST_TURNS) : [];
    const messages: ChatMessage[] = [
      { role: "system", content: agent.instructions ?? agent.function?.description ?? "" },
      ...past.flatMap(({ question, answer }): ChatMessage[] => [
        { role: "user", content: question.slice(0, PAST_CHARS) },
        { role: "assistant", content: answer.slice(0, PAST_CHARS) },
      ]),
      { role: "user", content: input },
    ];

    const temperature = scope.net.origin === selfOrigin ? scope.net.def.llm_config?.temperature : undefined;
    const ask = async (withTools: boolean): Promise<ChatMessage> => {
      signal.throwIfAborted();
      try {
        return await until(
          llm.complete({
            messages: recent(messages),
            tools: withTools && specs.length ? specs : undefined,
            temperature,
            signal,
            onDelta: top ? opts.onDelta : undefined,
          }),
        );
      } catch (e) {
        if (signal.aborted || e instanceof AgenticError) throw e;
        throw new AgenticError("LLM_ERROR", "The model request failed");
      }
    };

    for (let turn = 1; turn <= limits.maxIterations; turn++) {
      // All'ultimo turno senza strumenti: chiude con ciò che sa
      const withTools = turn < limits.maxIterations;
      let reply = await ask(withTools);
      if (!reply.tool_calls?.length && !reply.content?.trim()) {
        messages.push({ role: "user", content: SHORT_REPLY });
        reply = await ask(withTools);
      }
      const calls = reply.tool_calls;
      if (!calls?.length) return reply.content ?? "";
      // Chiede strumenti anche senza averli: nessuno leggerebbe i risultati, non si esegue nulla
      if (!withTools) break;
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
      if (++toolCalls > MAX_TOOL_CALLS) throw new AgenticError("BUDGET_EXCEEDED", "Too many tool calls");
      const tool = tools.get(name);
      if (!tool) throw new AgenticError("CAPABILITY_UNAVAILABLE", `Unknown tool "${name}"`);
      let args: unknown;
      try {
        args = JSON.parse(raw || "{}");
      } catch {
        throw new AgenticError("ACTION_INVALID_ARGS", `${name}: arguments are not valid JSON`);
      }
      const schema: JsonSchema = { ...tool.schema, type: "object" };
      args = coerceArgs(schema, args);
      const errors = validateArgs(schema, args);
      if (errors.length) throw new AgenticError("ACTION_INVALID_ARGS", `${name}: ${errors.join("; ")}`);
      onTrace({ type: "tool", name, kind: tool.kind, target: tool.target });
      return await tool.run(args as Record<string, unknown>);
    } catch (e) {
      if (isFatal(e)) throw e;
      return report(e);
    }
  }

  /** Strumenti offerti al modello, nell'ordine di `tools`, con nomi accettati dal modello e unici */
  async function toolsFor(scope: Scope, agent: AgentDef, top: boolean): Promise<Map<string, Tool>> {
    const { net } = scope;
    const tools = new Map<string, Tool>();
    const added = new Set<string>();
    const add = (tool: Tool) => {
      // Stessa destinazione (es. rete collegata a mano e già in un link slot): una volta sola
      const target = [tool.kind, tool.target ?? tool.name, tool.kind === "network" ? "" : tool.name].join("|");
      if (added.has(target)) return;
      added.add(target);
      const base = tool.name.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) || "tool";
      let name = base;
      for (let i = 2; tools.has(name); i++) name = `${base.slice(0, 63 - String(i).length)}_${i}`;
      tools.set(name, { ...tool, name });
    };
    for (const ref of agent.tools ?? []) {
      if (typeof ref !== "string") {
        for (const tool of await mcpTools(ref, net)) add(tool);
        continue;
      }
      const inner = net.def.tools.find((a) => a.name === ref);
      if (inner && toolboxOf(inner) !== undefined) {
        // Senza ponte, o con un'azione che il ponte non offre in lettura, lo strumento non c'è
        if (namesWebsite(inner)) for (const tool of await bridgeTools(net)) if (tool.name === toolboxOf(inner)) add({ ...tool, name: ref });
      } else if (inner) {
        add({
          name: ref,
          description: inner.function?.description,
          schema: inner.function?.parameters ?? INQUIRY,
          kind: "agent",
          run: (args) => runAgent(scope, ref, JSON.stringify(args), false),
        });
      } else if (net.def.link_slots && Object.hasOwn(net.def.link_slots, ref)) {
        const callers: unknown = net.def.link_slots[ref]?.callers ?? [];
        if (Array.isArray(callers) && Object.hasOwn(net.links, ref) && net.links[ref])
          add(remoteTool(scope, agent, ref, net.links[ref], net.def.link_labels?.[ref]));
      } else if (!ref.startsWith(WEBSITE)) {
        const url = absolute(ref, net);
        const name = url.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop()!;
        add(remoteTool(scope, agent, name, url, net.def.link_labels?.[ref]));
      }
    }
    // Reti pubblicate prima delle voci "toolbox": ogni agente riceve tutte le letture del ponte
    if (!net.def.tools.some(namesWebsite)) for (const tool of await bridgeTools(net)) add(tool);
    // Azioni del sito e reti collegate: solo il front man della nostra rete
    if (top && net.origin === selfOrigin) {
      for (const action of opts.actions) if (action.available()) add(actionTool(action));
      for (const peer of opts.connected) add(remoteTool(scope, agent, peer.name, peer.url, peer.description, peer));
    }
    return tools;
  }

  /** Azioni in lettura del ponte di un altro sito, con nome "website_...". Mai per la nostra rete */
  async function bridgeTools(net: LoadedNetwork): Promise<Tool[]> {
    const { bridge } = net;
    if (!bridge || !opts.openBridge || net.origin === selfOrigin) return [];
    let opening = bridges.get(net.url);
    if (!opening) {
      opening = leaf(() => opts.openBridge!(net, signal)).catch((e) => {
        if (isFatal(e)) throw e;
        report(e);
        return null;
      });
      bridges.set(net.url, opening);
    }
    const session = await until(opening);
    return (session?.actions ?? []).map((action) => ({
      name: WEBSITE + action.name,
      description: action.description,
      schema: action.parameters,
      kind: "bridge",
      target: bridge.url,
      run: async (args) => {
        countRemote(net.origin);
        onTrace({ type: "sent", origin: net.origin, text: `${action.name} ${JSON.stringify(args)}` });
        return until(leaf(() => session!.execute(action.name, args, signal)));
      },
    }));
  }

  async function mcpTools(ref: McpRef, net: LoadedNetwork): Promise<Tool[]> {
    const url = absolute(ref.url, net);
    try {
      const origin = new URL(url, selfOrigin).origin;
      const count = () => {
        if (origin !== selfOrigin) countRemote(origin);
      };
      // Un elenco per indirizzo e per risposta: conta una volta sola
      let listing = listed.get(url);
      if (!listing) {
        count();
        listing = leaf(() => mcp.listTools(url, signal));
        listed.set(url, listing);
      }
      const all = await until(listing);
      const wanted = ref.tools ? ref.tools.flatMap((n) => all.find((t) => t.name === n) ?? []) : all;
      return wanted.map((t) => ({
        name: t.name,
        description: t.description,
        schema: t.inputSchema ?? { type: "object" },
        kind: "mcp",
        target: url,
        run: async (args) => {
          count();
          if (origin !== selfOrigin) onTrace({ type: "sent", origin, text: `${t.name} ${JSON.stringify(args)}` });
          return until(leaf(() => mcp.callTool(url, t.name, args, signal)));
        },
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
        const inquiry = String(args.inquiry);
        const net = loaded ?? (await until(leaf(() => opts.peers.load(url, signal, inquiry))));
        if (scope.chain.includes(keyOf(net))) throw new AgenticError("COMPOSITION_CYCLE", `Cycle through ${net.url}`);
        if (scope.chain.length >= limits.maxDepth)
          throw new AgenticError("COMPOSITION_DEPTH", `Too many nested networks at ${net.url}`);
        const allowed = caller.allow?.to_downstream?.sly_data;
        const slyData = Object.fromEntries(
          Object.entries(scope.slyData).filter(([k]) => Array.isArray(allowed) && allowed.includes(k)),
        );
        // La risposta è solo testo: nessun campo di sly_data torna indietro
        // Il front man di un altro sito si aspetta una domanda, come dal suo visitatore
        return enter({ net, chain: [...scope.chain, keyOf(net)], slyData }, inquiry, false);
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
        const requestId = crypto.randomUUID();
        if (effect === "write") {
          // Una conferma alla volta
          const asked = confirmQueue.then(async () => {
            signal.throwIfAborted();
            assertKnown();
            const url = new URL(target.url, selfOrigin).href;
            time.clock.pause();
            try {
              return await opts.confirm({ action: name, method: target.method, url, args, requestId });
            } finally {
              time.clock.resume();
            }
          });
          confirmQueue = asked.catch(() => {});
          const ok = await until(asked);
          signal.throwIfAborted();
          assertKnown();
          if (!ok) throw new AgenticError("ACTION_REJECTED", `${name}: rejected by the user`);
        }
        try {
          // Senza until: dopo l'invio è l'azione a dire se l'esito è sconosciuto
          // Solo l'annullamento dell'utente, non la scadenza: l'azione ha il suo timeout
          const cancel = opts.signal ?? new AbortController().signal;
          const receipt =
            (await leaf(async () => {
              assertKnown();
              return action.run(args, cancel, requestId);
            })) ?? null;
          onTrace({ type: "receipt", action: name, requestId, receipt });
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
    // Gli agenti di un altro sito ricevono il testo: conta come uscito
    if (net.origin !== selfOrigin) onTrace({ type: "sent", origin: net.origin, text: input });
    return runAgent(scope, net.frontMan, input, top);
  }

  onTrace({ type: "router", label: llm.label });
  opts.onClock?.(time.clock);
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
  } finally {
    time.end();
    for (const opening of bridges.values()) opening.then((session) => session?.close(), () => {});
  }
}
