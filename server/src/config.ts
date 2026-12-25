// Configurazione letta dal file .env (mai segreti nel codice)
import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variabile d'ambiente mancante: ${name}`);
  return value;
}

const isProduction = process.env.NODE_ENV === "production";

// Railway: senza WEB_URL si usa il dominio pubblico generato da Railway
if (!process.env.WEB_URL && process.env.RAILWAY_PUBLIC_DOMAIN) process.env.WEB_URL = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;

// In produzione: segreto lungo e indirizzo pubblico obbligatori (link d'invito e CORS)
if (isProduction) {
  if ((process.env.JWT_SECRET ?? "").length < 32) throw new Error("JWT_SECRET deve avere almeno 32 caratteri in produzione");
  if (/^cambiami/i.test(process.env.JWT_SECRET ?? "")) throw new Error("JWT_SECRET è ancora quello di esempio: in produzione serve una stringa casuale");
  if (!process.env.WEB_URL) throw new Error("WEB_URL obbligatoria in produzione (indirizzo pubblico del sito)");
}

// Proxy di cui fidarsi per l'IP del client. Mai "tutti": chiunque potrebbe inventarsi l'IP con X-Forwarded-For
export function parseTrustProxy(value: string | undefined): string | false {
  const list = value?.trim();
  if (!list) return false;
  if (list.split(",").some((p) => /^(true|\d+|\*)$|\/0+$/i.test(p.trim()))) {
    throw new Error("TRUST_PROXY: indicare gli indirizzi dei proxy (IP o CIDR), non tutti né un numero di passaggi");
  }
  return list;
}

// Guida agentica (docs/agentic-web.md): tutte facoltative, stringa vuota = assente
const envList = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
/** Siti che dal browser possono usare il router del modello (AGENTIC_ROUTER_ORIGINS): solo origini esatte, così un errore si vede all'avvio */
export function parseRouterOrigins(v: string | undefined, production: boolean): string[] {
  const list = envList(v);
  for (const origin of list) {
    const url = URL.canParse(origin) ? new URL(origin) : null;
    const local = !production && url?.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (!url || url.origin !== origin || origin.includes("*") || !(url.protocol === "https:" || local)) {
      throw new Error(`AGENTIC_ROUTER_ORIGINS: "${origin}" non è un'origine esatta, per esempio https://sito.example (http solo per localhost in sviluppo)`);
    }
  }
  return list;
}
const envNum = (v: string | undefined, d: number) => (Number(v) > 0 ? Number(v) : d);
const REASONING = ["minimal", "low", "medium", "high"] as const;
type Reasoning = (typeof REASONING)[number];
export function parseReasoning(v: string | undefined, fallback?: Reasoning): Reasoning | undefined {
  const value = v?.trim().toLowerCase();
  if (!value) return fallback;
  const found = REASONING.find((r) => r === value);
  if (!found) throw new Error(`AGENTIC_LLM_REASONING: valori ammessi ${REASONING.join(", ")}, oppure vuota (anche per AGENTIC_LLM_REASONING_ROOMS)`);
  return found;
}
const BYOK_ROUTERS = [
  "https://eu.api.otari.ai/api/v1",
  "https://api.otari.ai/api/v1",
  "https://api.openai.com/v1",
  "https://openrouter.ai/api/v1",
  "https://api.groq.com/openai/v1",
  "https://generativelanguage.googleapis.com/v1beta/openai",
  "https://api.mistral.ai/v1",
];

export const config = {
  isProduction,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  // Header con l'IP del visitatore. Solo se l'hosting lo riscrive sempre: altrimenti chiunque si inventa l'IP (docs/deploy.md)
  clientIpHeader: (process.env.CLIENT_IP_HEADER ?? "").trim().toLowerCase(),
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: required("JWT_SECRET"),
  webUrl: process.env.WEB_URL ?? "http://localhost:5173",
  // Cartella del sito compilato (web/dist): se impostata, il server serve anche il sito
  webDist: process.env.WEB_DIST,
  inviteTtlDays: 7,
  retentionDays: 180,
  /** Inglese nei giochi completi, non solo nelle demo: si accende dopo la rilettura di una persona del mestiere */
  englishGames: process.env.ENGLISH_GAMES === "1",
  // Azienda a cui sono legati i candidati della demo pubblica
  demoCompanyEmail: process.env.DEMO_COMPANY_EMAIL ?? "demo@example.com",
  agentic: {
    llmBaseUrl: (process.env.AGENTIC_LLM_BASE_URL ?? "").trim().replace(/\/+$/, ""), // "mock" = modello finto
    llmApiKey: (process.env.AGENTIC_LLM_API_KEY ?? "").trim(),
    llmModel: (process.env.AGENTIC_LLM_MODEL ?? "").trim(),
    // Solo per i modelli che ragionano: cambia i campi della richiesta (upstream.ts, forReasoning)
    llmReasoning: parseReasoning(process.env.AGENTIC_LLM_REASONING),
    // Le stanze hanno conti e risposte giuste da non sbagliare: vale solo se il modello ragiona
    llmReasoningRooms: parseReasoning(process.env.AGENTIC_LLM_REASONING_ROOMS, "low"),
    llmMaxTokens: envNum(process.env.AGENTIC_LLM_MAX_TOKENS, 1024),
    dailyRequests: envNum(process.env.AGENTIC_LLM_DAILY_REQUESTS, 1000),
    dailyTokens: envNum(process.env.AGENTIC_LLM_DAILY_TOKENS, 1_000_000),
    byokRouters: process.env.AGENTIC_BYOK_ROUTERS?.trim() ? envList(process.env.AGENTIC_BYOK_ROUTERS) : BYOK_ROUTERS,
    peerTrainingUrl: (process.env.AGENTIC_PEER_TRAINING_URL ?? "").trim(),
    denyOrigins: envList(process.env.AGENTIC_DENY_ORIGINS),
    routerOrigins: parseRouterOrigins(process.env.AGENTIC_ROUTER_ORIGINS, isProduction),
    timeoutMs: 60_000, // non da env: i test lo abbassano
    byokTimeoutMs: 180_000, // fino all'ultimo carattere: un modello che ragiona ci mette di più
  },
};
