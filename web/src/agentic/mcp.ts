// Client MCP "streamable HTTP" (docs/agentic-web.md), e lettura limitata delle risposte usata anche da peers e llm
import { AgenticError, type Consent, type McpClient, type McpTool, type TraceEvent } from "./types";

export const MAX_RESPONSE_BYTES = 512 * 1024;
const TIMEOUT_MS = 20_000;
const PURPOSE = "leggere i dati che pubblica per gli agenti";
const PROTOCOL = "2025-06-18";
/** L'unico percorso della nostra origine a cui una rete può far fare POST */
const OWN_PATH = "/api/agentic/mcp";

async function* textChunks(res: Response, maxBytes: number) {
  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new AgenticError("INVALID_NETWORK", `Risposta oltre ${maxBytes / 1024} KB`);
      yield decoder.decode(value, { stream: true });
    }
    yield decoder.decode();
  } finally {
    reader.cancel().catch(() => {});
  }
}

export async function readText(res: Response, maxBytes = MAX_RESPONSE_BYTES): Promise<string> {
  let text = "";
  for await (const chunk of textChunks(res, maxBytes)) text += chunk;
  return text;
}

/** Campo `data` di ogni evento SSE, man mano che arriva */
export async function* sseData(res: Response, maxBytes = MAX_RESPONSE_BYTES) {
  let buffer = "";
  let data: string[] = [];
  const take = (line: string) => {
    if (line.startsWith("data:")) data.push(line.slice(line[5] === " " ? 6 : 5));
  };
  for await (const chunk of textChunks(res, maxBytes)) {
    const lines = (buffer + chunk).split("\n");
    buffer = lines.pop()!;
    for (const raw of lines) {
      const line = raw.replace(/\r$/, "");
      if (line) take(line);
      else if (data.length) {
        yield data.join("\n");
        data = [];
      }
    }
  }
  take(buffer.replace(/\r$/, ""));
  if (data.length) yield data.join("\n");
}

interface Session {
  url: string;
  headers: Record<string, string>;
  tools?: McpTool[];
}

interface McpResult {
  protocolVersion?: unknown;
  tools: McpTool[];
  nextCursor?: unknown;
  content?: unknown;
  structuredContent?: unknown;
  isError?: boolean;
}

interface RpcResponse {
  id?: unknown;
  result?: McpResult;
  error?: { message?: string };
}

const unavailable = (message: string) => new AgenticError("CAPABILITY_UNAVAILABLE", message);

export function createMcpClient(opts: { consent: Consent; onTrace(event: TraceEvent): void; fetch?: typeof fetch }): McpClient {
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const sessions = new Map<string, Session>();
  let lastId = 0;

  async function post(session: Session, message: object, signal?: AbortSignal) {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const res = await doFetch(session.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...session.headers },
      body: JSON.stringify({ jsonrpc: "2.0", ...message }),
      credentials: "omit",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!res.ok) throw unavailable(`Il server MCP ha risposto ${res.status}`);
    return res;
  }

  async function rpc(session: Session, method: string, params: object, signal?: AbortSignal) {
    const id = ++lastId;
    const res = await post(session, { id, method, params }, signal);
    let reply: RpcResponse | undefined;
    if (res.headers.get("Content-Type")?.includes("text/event-stream")) {
      // Si esce al messaggio con il nostro id: il server può tenere aperto il flusso
      for await (const data of sseData(res)) {
        const msg = JSON.parse(data) as RpcResponse;
        if (msg.id === id && ("result" in msg || "error" in msg)) {
          reply = msg;
          break;
        }
      }
    } else {
      reply = JSON.parse(await readText(res)) as RpcResponse;
    }
    if (reply?.error) throw unavailable(`Errore MCP: ${reply.error.message ?? "sconosciuto"}`);
    if (reply?.id !== id || !reply.result) throw unavailable("Risposta MCP non valida");
    return { result: reply.result, res };
  }

  async function open(url: string, signal?: AbortSignal): Promise<Session> {
    const session: Session = { url, headers: {} };
    const { result, res } = await rpc(
      session,
      "initialize",
      { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: "skillescape-guide", version: "1.0.0" } },
      signal,
    );
    session.headers["MCP-Protocol-Version"] = typeof result.protocolVersion === "string" ? result.protocolVersion : PROTOCOL;
    const sessionId = res.headers.get("Mcp-Session-Id");
    if (sessionId) session.headers["Mcp-Session-Id"] = sessionId;
    await (await post(session, { method: "notifications/initialized" }, signal)).body?.cancel();
    return session;
  }

  /** Consenso, sessione (una per URL) ed errori uniformi. Dopo un errore la sessione si riapre alla chiamata successiva */
  async function withSession<T>(rawUrl: string, signal: AbortSignal | undefined, work: (session: Session) => Promise<T>) {
    let target: URL;
    try {
      target = new URL(rawUrl, globalThis.location?.origin);
    } catch {
      throw unavailable("Indirizzo MCP non valido");
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") throw unavailable("Indirizzo MCP non valido");
    if (target.origin === globalThis.location?.origin && target.pathname !== OWN_PATH) {
      throw unavailable(`Su questo sito l'unico server MCP è ${OWN_PATH}`);
    }
    await opts.consent.ensure({ origin: target.origin, purpose: PURPOSE });
    const url = target.href;
    try {
      let session = sessions.get(url);
      if (!session) {
        opts.onTrace({ type: "origin", origin: target.origin, purpose: PURPOSE });
        session = await open(url, signal);
        sessions.set(url, session);
      }
      return await work(session);
    } catch (e) {
      sessions.delete(url);
      if (signal?.aborted) throw signal.reason;
      if (e instanceof AgenticError && e.code === "CAPABILITY_UNAVAILABLE") throw e;
      throw unavailable(`Server MCP non disponibile: ${target.origin}`);
    }
  }

  return {
    listTools: (url, signal) =>
      withSession(url, signal, async (session) => {
        if (session.tools) return session.tools;
        const tools: McpTool[] = [];
        let cursor: unknown;
        for (let page = 0; page < 10; page++) {
          const { result } = await rpc(session, "tools/list", cursor ? { cursor } : {}, signal);
          for (const t of result.tools) {
            if (typeof t?.name === "string") tools.push({ name: t.name, description: t.description, inputSchema: t.inputSchema ?? { type: "object" } });
          }
          cursor = result.nextCursor;
          if (!cursor) break;
        }
        return (session.tools = tools);
      }),
    callTool: (url, name, args, signal) =>
      withSession(url, signal, async (session) => {
        const { result } = await rpc(session, "tools/call", { name, arguments: args }, signal);
        const texts = (Array.isArray(result.content) ? result.content : [])
          .filter((c: { type?: unknown; text?: unknown } | null) => c?.type === "text" && typeof c.text === "string")
          .map((c: { text: string }) => c.text);
        const text = texts.length ? texts.join("\n") : JSON.stringify(result.structuredContent ?? {});
        if (result.isError) throw unavailable(`Lo strumento ${name} ha dato errore: ${text.slice(0, 300)}`);
        return text;
      }),
  };
}
