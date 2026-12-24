// Tipi comuni del runtime agentico nel browser (docs/agentic-web.md). Li cambia solo il cervello:
// i moduli del runtime e l'interfaccia li usano come contratto.

export type ErrorCode =
  | "INVALID_NETWORK"
  | "NETWORK_NOT_FOUND"
  | "COMPOSITION_CYCLE"
  | "COMPOSITION_DEPTH"
  | "BUDGET_EXCEEDED"
  | "ORIGIN_DENIED"
  | "CONSENT_REFUSED"
  | "CAPABILITY_UNAVAILABLE"
  | "LLM_NOT_CONFIGURED"
  | "LLM_ERROR"
  | "ACTION_INVALID_ARGS"
  | "ACTION_REJECTED"
  | "ACTION_UNKNOWN_OUTCOME";

export class AgenticError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AgenticError";
  }
}

/** Sottoinsieme di JSON Schema: parametri di agenti, strumenti MCP e azioni del sito */
export interface JsonSchema {
  type?: "object" | "string" | "integer" | "number" | "boolean" | "array" | "null";
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
}

/** Server MCP nei `tools` di un agente */
export interface McpRef {
  url: string;
  tools?: string[];
}

/** Nome di un agente interno o di un link slot, URL di una rete esterna ("/nome" relativo alla base del sito, o http(s)://), oppure server MCP */
export type ToolRef = string | McpRef;

export interface AgentDef {
  name: string;
  function?: { description?: string; parameters?: JsonSchema };
  instructions?: string;
  tools?: ToolRef[];
  allow?: { to_downstream?: { sly_data?: string[] }; to_upstream?: { sly_data?: string[] } };
}

/** Rete nel modello dati di Neuro SAN, in JSON risolto */
export interface NetworkDef {
  metadata?: { description?: string; sample_queries?: string[]; [key: string]: unknown };
  llm_config?: { temperature?: number };
  max_iterations?: number;
  max_execution_seconds?: number;
  tools: AgentDef[];
  link_slots?: Record<string, { callers?: string[] }>;
  link_labels?: Record<string, string>;
  [key: string]: unknown;
}

export interface ManifestNetwork {
  name: string;
  front_man: string;
  hocon: string;
  description?: string;
  tags?: string[];
  sample_queries?: string[];
}

export interface Manifest {
  brand?: string;
  networks: ManifestNetwork[];
  llm_router?: { base_url: string; model: string | null; available: boolean; mock?: boolean; byok_router?: string };
  peer_policy?: { mode?: string; deny_origins?: string[]; note?: string };
  limits?: {
    max_depth?: number;
    max_agent_calls?: number;
    max_remote_calls?: number;
    max_calls_per_peer?: number;
    max_concurrency?: number;
    deadline_seconds?: number;
  };
  [key: string]: unknown;
}

/** Rete validata e pronta da eseguire */
export interface LoadedNetwork {
  name: string;
  frontMan: string;
  /** Origine del sito che la pubblica, es. "http://127.0.0.1:4180" */
  origin: string;
  /** Base del sito (dove sta agent-manifest.json), senza "/" finale */
  base: string;
  /** URL della rete: base + "/" + name */
  url: string;
  description?: string;
  def: NetworkDef;
  /** Da links.json del sito: link slot → URL di rete (assoluto) */
  links: Record<string, string>;
  /** Ponte ufficiale dichiarato dal manifest, sulla stessa origine del sito: azioni offerte agli agenti (agentTools) */
  bridge?: { url: string; actions: string[] };
}

export interface Limits {
  maxDepth: number;
  maxAgentCalls: number;
  maxRemoteCalls: number;
  maxCallsPerPeer: number;
  maxConcurrency: number;
  deadlineMs: number;
  /** Turni del modello per ogni chiamata di un agente */
  maxIterations: number;
}

/** Massimi del runtime: il manifest può solo abbassarli */
export const MAX_LIMITS: Limits = {
  maxDepth: 4,
  maxAgentCalls: 24,
  maxRemoteCalls: 6,
  maxCallsPerPeer: 3,
  maxConcurrency: 2,
  deadlineMs: 90_000,
  maxIterations: 8,
};

// Formato OpenAI chat completions (sottoinsieme)
export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  /** Dati del fornitore che vanno rimandati com'erano (firme di Gemini) */
  extra_content?: unknown;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolSpec {
  type: "function";
  function: { name: string; description?: string; parameters: JsonSchema };
}

export interface LlmRequest {
  messages: ChatMessage[];
  tools?: ToolSpec[];
  temperature?: number;
  signal?: AbortSignal;
  /** Pezzi di testo della risposta mentre arrivano (streaming) */
  onDelta?: (text: string) => void;
}

export interface LlmClient {
  /** Per la traccia, es. "router del sito (mock)" o "BYOK https://eu.api.otari.ai/api/v1". Mai la chiave */
  readonly label: string;
  complete(req: LlmRequest): Promise<ChatMessage>;
}

/** Router scelto dal visitatore */
export type RouterChoice = { kind: "default" } | { kind: "byok"; router: string; model: string; key: string };

export interface McpTool {
  name: string;
  description?: string;
  inputSchema: JsonSchema;
}

export interface McpClient {
  listTools(url: string, signal?: AbortSignal): Promise<McpTool[]>;
  /** Testo del risultato. Strumento in errore o server non raggiungibile: AgenticError CAPABILITY_UNAVAILABLE */
  callTool(url: string, name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<string>;
}

export interface ConsentRequest {
  origin: string;
  network?: string;
  purpose: string;
  /** Testo esatto che andrà all'altro sito, da mostrare prima del sì */
  request?: string;
}

export interface Consent {
  /**
   * Stessa origine della pagina: subito. Origine negata dal nostro manifest: ORIGIN_DENIED senza contattarla.
   * Altrimenti chiede all'utente una volta per origine e per sessione della pagina; rifiuto: CONSENT_REFUSED.
   */
  ensure(req: ConsentRequest): Promise<void>;
}

/** Carica una rete di un altro sito: consenso, origini negate, nome identico, validazione */
export interface PeerLoader {
  /** `request`: testo che si vuole mandare a quel sito, per la finestra di consenso */
  load(networkUrl: string, signal?: AbortSignal, request?: string): Promise<LoadedNetwork>;
}

export interface SiteAction {
  name: string;
  description: string;
  parameters: JsonSchema;
  effect: "read" | "write";
  /** Mostrati all'utente nella conferma delle scritture */
  target: { method: string; url: string };
  available(): boolean;
  /**
   * Ricevuta. Dopo l'invio, timeout o rete caduta: AgenticError ACTION_UNKNOWN_OUTCOME, mai nuovi tentativi.
   * `requestId` è lo stesso mostrato nella conferma (va inviato come Idempotency-Key).
   */
  run(args: Record<string, unknown>, signal: AbortSignal, requestId?: string): Promise<unknown>;
}

/** Azione in sola lettura che un altro sito offre col suo ponte (protocollo nsdeploy-actions-v1) */
export interface BridgeAction {
  name: string;
  description?: string;
  parameters: JsonSchema;
}

/** Un ponte aperto: vive per una risposta, poi si chiude */
export interface BridgeSession {
  actions: BridgeAction[];
  /** Testo del risultato. Scaduto, troppo grande o in errore: AgenticError CAPABILITY_UNAVAILABLE */
  execute(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<string>;
  close(): void;
}

export interface ConfirmRequest {
  action: string;
  method: string;
  /** Indirizzo assoluto, con l'origine */
  url: string;
  args: Record<string, unknown>;
  /** Identificativo della richiesta: lega conferma, invio e ricevuta (spec §5) */
  requestId: string;
}

/** Orologio della scadenza: si ferma mentre l'utente legge una finestra (consenso, conferma) */
export interface RunClock {
  pause(): void;
  resume(): void;
}

export type TraceEvent =
  | { type: "router"; label: string }
  | { type: "origin"; origin: string; purpose: string }
  | { type: "consent"; origin: string; granted: boolean }
  /** Testo uscito verso un altro sito o un suo strumento */
  | { type: "sent"; origin: string; text: string }
  | { type: "network"; name: string; origin: string; depth: number }
  | { type: "agent"; name: string; network: string; depth: number }
  | { type: "tool"; name: string; kind: "agent" | "mcp" | "network" | "action" | "bridge"; target?: string }
  | { type: "sly_data"; network: string; origin: string; keys: string[] }
  | { type: "receipt"; action: string; requestId: string; receipt: unknown }
  | { type: "error"; code: ErrorCode; message: string };

/** Una domanda già fatta con la sua risposta */
export interface PastTurn {
  question: string;
  answer: string;
}

export interface RunOptions {
  network: LoadedNetwork;
  /** Testo del visitatore */
  input: string;
  /** Conversazione precedente, dalla più vecchia: la riceve solo il front man della nostra rete, accorciata */
  history?: PastTurn[];
  /** Origine della pagina (location.origin) */
  selfOrigin: string;
  llm: LlmClient;
  mcp: McpClient;
  peers: PeerLoader;
  /** Apre il ponte di una rete di un altro sito, dopo il consenso. Assente: quelle azioni non si offrono */
  openBridge?(network: LoadedNetwork, signal?: AbortSignal): Promise<BridgeSession>;
  /** Solo per il front man della nostra rete, mai per reti esterne */
  actions: SiteAction[];
  /** Reti collegate dal visitatore: chiamabili dal front man della nostra rete */
  connected: LoadedNetwork[];
  confirm(req: ConfirmRequest): Promise<boolean>;
  slyData: Record<string, unknown>;
  limits: Limits;
  onTrace(event: TraceEvent): void;
  /** Testo della risposta del front man mentre arriva */
  onDelta?(text: string): void;
  /** Riceve l'orologio della risposta: l'interfaccia lo ferma mentre chiede un consenso */
  onClock?(clock: RunClock): void;
  signal?: AbortSignal;
}
