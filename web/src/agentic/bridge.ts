// Ponte ufficiale di un altro sito ("nsdeploy-actions-v1", docs/agentic-web.md): una sua pagina in un riquadro nascosto
// esegue le sue azioni in lettura. Mai scritture, mai la nostra origine; ciò che arriva è un dato non fidato.
import { AgenticError, type BridgeAction, type BridgeSession, type Consent, type JsonSchema, type LoadedNetwork, type TraceEvent } from "./types";

const PROTOCOL = "nsdeploy-actions-v1";
const PURPOSE = "leggere i dati che pubblica per gli agenti";
const READY_MS = 10_000;
const REPLY_MS = 15_000;
const MAX_RESULT_BYTES = 64 * 1024;
/** Voci del catalogo guardate, azioni tenute e dimensioni di ognuna */
const MAX_ENTRIES = 100;
const MAX_ACTIONS = 20;
const MAX_DESCRIPTION = 1000;
const MAX_SCHEMA_CHARS = 8 * 1024;

const unavailable = (message: string) => new AgenticError("CAPABILITY_UNAVAILABLE", message);

/** Come `work`, ma finisce anche per tempo scaduto o annullamento */
function limited<T>(ms: number, late: string, signal: AbortSignal | undefined, work: (resolve: (value: T) => void, reject: (e: unknown) => void) => void) {
  let end = () => {};
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(unavailable(late)), ms);
    const abort = () => reject(signal!.reason);
    end = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    else work(resolve, reject);
  }).finally(() => end());
}

/** Solo letture offerte dal ponte e dichiarate nel manifest, in misura ragionevole */
function readActions(catalog: unknown, declared: string[]): BridgeAction[] {
  const actions = new Map<string, BridgeAction>();
  for (const entry of Array.isArray(catalog) ? catalog.slice(0, MAX_ENTRIES) : []) {
    const { name, description, inputSchema, effect, availability } = (entry ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(name) || !declared.includes(name) || actions.has(name)) continue;
    if (effect !== "read" || availability !== "bridge") continue;
    try {
      const schema = JSON.stringify(inputSchema ?? { type: "object" });
      const parameters = JSON.parse(schema) as JsonSchema;
      if (schema.length > MAX_SCHEMA_CHARS || parameters.type !== "object") continue;
      actions.set(name, { name, description: typeof description === "string" ? description.slice(0, MAX_DESCRIPTION) : undefined, parameters });
    } catch {
      continue; // schema che non è JSON
    }
    if (actions.size === MAX_ACTIONS) break;
  }
  return [...actions.values()];
}

function resultText(value: unknown): string {
  let text: string;
  try {
    // sly_data è privato del loro sito: il modello non lo legge
    text = typeof value === "string" ? value : (JSON.stringify(value, (key, item) => (key === "sly_data" ? undefined : item)) ?? "null");
  } catch {
    throw unavailable("The site bridge sent a result that is not JSON");
  }
  if (new TextEncoder().encode(text).length > MAX_RESULT_BYTES) throw unavailable(`The site bridge sent more than ${MAX_RESULT_BYTES / 1024} KB`);
  return text;
}

/** La porta creata da noi, dopo il primo "ready" di quella finestra e di quella origine */
async function connect(frame: HTMLIFrameElement, origin: string, signal?: AbortSignal): Promise<MessagePort> {
  let receive: (event: MessageEvent) => void = () => {};
  try {
    return await limited<MessagePort>(READY_MS, "The site bridge did not answer", signal, (resolve) => {
      receive = ({ source, origin: from, data }) => {
        if (!source || source !== frame.contentWindow || from !== origin || data?.protocol !== PROTOCOL || data.type !== "ready") return;
        window.removeEventListener("message", receive);
        const { port1, port2 } = new MessageChannel();
        frame.contentWindow!.postMessage({ protocol: PROTOCOL, type: "connect" }, origin, [port2]);
        resolve(port1);
      };
      window.addEventListener("message", receive);
      document.body.append(frame);
    });
  } finally {
    window.removeEventListener("message", receive);
  }
}

/** Domande e risposte numerate sulla porta. Una alla volta: il ponte ufficiale rifiuta quelle insieme */
function requester(port: MessagePort) {
  const pending = new Map<number, (data: { ok?: unknown; value?: unknown; error?: unknown }) => void>();
  let lastId = 0;
  let queue: Promise<unknown> = Promise.resolve();
  port.onmessage = ({ data }) => pending.get(data?.id)?.(data);
  const send = async (message: object, signal?: AbortSignal) => {
    const id = ++lastId;
    try {
      return await limited<unknown>(REPLY_MS, "The site bridge took too long", signal, (resolve, reject) => {
        pending.set(id, ({ ok, value, error }) => (ok === true ? resolve(value) : reject(unavailable(`The site bridge refused: ${typeof error === "string" ? error.slice(0, 300) : "no reason"}`))));
        port.postMessage({ ...message, id });
      });
    } finally {
      pending.delete(id);
    }
  };
  return (message: object, signal?: AbortSignal) => {
    const answer = queue.then(() => send(message, signal));
    queue = answer.catch(() => {});
    return answer;
  };
}

export function createBridgeOpener(opts: { consent: Consent; onTrace(event: TraceEvent): void }) {
  return async function openBridge(network: LoadedNetwork, signal?: AbortSignal): Promise<BridgeSession> {
    const { bridge, origin } = network;
    // Con allow-same-origin una pagina della nostra origine uscirebbe dal riquadro
    if (!bridge || !/^https?:/.test(bridge.url) || new URL(bridge.url).origin !== origin || origin === location.origin) throw unavailable("This site has no usable bridge");
    await opts.consent.ensure({ origin, network: network.name, purpose: PURPOSE });
    signal?.throwIfAborted();
    opts.onTrace({ type: "origin", origin, purpose: PURPOSE });

    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Site action bridge";
    // Niente finestre, moduli, avvisi o navigazione della nostra pagina
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    frame.referrerPolicy = "no-referrer";
    frame.src = bridge.url;
    let port: MessagePort | undefined;
    const close = () => {
      port?.close();
      frame.remove();
    };
    try {
      port = await connect(frame, origin, signal);
      const request = requester(port);
      const actions = readActions(await request({ type: "catalog" }, signal), bridge.actions);
      return {
        actions,
        async execute(name, args, stop) {
          if (!actions.some((a) => a.name === name)) throw unavailable(`The site bridge does not offer ${name}`);
          return resultText(await request({ type: "execute", name, args, requestId: crypto.randomUUID(), slyData: {} }, stop));
        },
        close,
      };
    } catch (e) {
      close();
      throw e;
    }
  };
}
