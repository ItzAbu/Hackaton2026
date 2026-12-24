// Manifest e reti dei siti (docs/agentic-web.md, "Manifest e reti esterne")
import { readText } from "./mcp";
import { AgenticError, type Consent, type LoadedNetwork, type Manifest, type NetworkDef, type PeerLoader, type TraceEvent } from "./types";
import { expandDefs, validateNetwork } from "./validate";

const TIMEOUT_MS = 20_000;
const PURPOSE = "usare i suoi agenti per rispondere";

export function parseNetworkUrl(url: string): { base: string; name: string; origin: string } {
  const invalid = () => new AgenticError("INVALID_NETWORK", "Indirizzo di rete non valido: serve un URL http(s) che finisce col nome della rete");
  if (!URL.canParse(url)) throw invalid();
  const u = new URL(url);
  const path = u.pathname.replace(/\/+$/, "");
  const cut = path.lastIndexOf("/");
  const name = path.slice(cut + 1);
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash || !/^[A-Za-z0-9_.-]{1,100}$/.test(name)) {
    throw invalid();
  }
  return { base: u.origin + path.slice(0, cut), name, origin: u.origin };
}

/** Testo del file; null per 404 */
async function get(doFetch: typeof fetch, url: string, signal?: AbortSignal): Promise<string | null> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const res = await doFetch(url, { credentials: "omit", redirect: "error", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (res.status === 404) return null;
    if (!res.ok) throw new AgenticError("CAPABILITY_UNAVAILABLE", `${url} ha risposto ${res.status}`);
    return await readText(res);
  } catch (e) {
    if (signal?.aborted) throw signal.reason;
    if (e instanceof AgenticError) throw e;
    throw new AgenticError("CAPABILITY_UNAVAILABLE", `Non raggiungibile (rete, CORS o redirect): ${url}`);
  }
}

function json<T>(text: string, what: string): T {
  try {
    return JSON.parse(text);
  } catch {
    throw new AgenticError("INVALID_NETWORK", `${what}: JSON non valido`);
  }
}

function parseNetwork(text: string): NetworkDef {
  const def = json<NetworkDef>(text, "Rete");
  try {
    return expandDefs(def) as NetworkDef;
  } catch (e) {
    if (e instanceof AgenticError) throw e;
    // Troppi livelli uno dentro l'altro: finisce lo stack
    throw new AgenticError("INVALID_NETWORK", "The network has too many nested levels");
  }
}

/** Il ponte ufficiale, solo sull'origine del sito che lo dichiara; altrimenti le sue azioni non si offrono */
function bridgeOf(manifest: Manifest, base: string): LoadedNetwork["bridge"] {
  const { version, bridge, agentTools } = (manifest.actions ?? {}) as { version?: unknown; bridge?: unknown; agentTools?: unknown };
  if (version !== 1 || typeof bridge !== "string" || !Array.isArray(agentTools) || !URL.canParse(bridge, `${base}/`)) return undefined;
  const url = new URL(bridge, `${base}/`);
  const actions = agentTools.filter((name) => typeof name === "string");
  return url.origin === new URL(base).origin && !url.username && !url.password && actions.length ? { url: url.href, actions } : undefined;
}

/**
 * Manifest, rete e collegamenti del sito in `base`. Senza `name`, la prima rete del manifest.
 * `visit` chiede il consenso per la definizione che sta su un'altra origine; senza, è un errore
 */
async function loadSite(doFetch: typeof fetch, base: string, name?: string, signal?: AbortSignal, visit?: (origin: string) => Promise<void>) {
  const origin = new URL(base).origin;
  const manifestText = await get(doFetch, `${base}/agent-manifest.json`, signal);
  if (manifestText === null) throw new AgenticError("NETWORK_NOT_FOUND", `Nessun agent-manifest.json in ${base}`);
  const manifest = json<Manifest>(manifestText, "agent-manifest.json");
  if (!Array.isArray(manifest?.networks)) throw new AgenticError("INVALID_NETWORK", "Il manifest non elenca reti");
  const entry = name === undefined ? manifest.networks[0] : manifest.networks.find((n) => n?.name === name);
  if (!entry) throw new AgenticError("NETWORK_NOT_FOUND", `Il sito non pubblica la rete ${name ?? ""}`.trim());
  const { hocon, front_man: frontMan } = entry;
  if (typeof entry.name !== "string" || typeof frontMan !== "string" || typeof hocon !== "string" || !URL.canParse(hocon, `${base}/`)) {
    throw new AgenticError("INVALID_NETWORK", "Voce della rete incompleta nel manifest");
  }
  const file = new URL(hocon, `${base}/`);
  if (file.origin !== origin) {
    // Un altro sito non ci fa leggere le nostre rotte come se fossero una rete
    if (!visit || !/^https?:$/.test(file.protocol) || file.origin === globalThis.location?.origin) throw new AgenticError("INVALID_NETWORK", "La definizione della rete sta su un'altra origine");
    await visit(file.origin);
  }

  const defText = await get(doFetch, file.href, signal);
  if (defText === null) throw new AgenticError("NETWORK_NOT_FOUND", `Definizione della rete non trovata: ${file.href}`);
  const def = parseNetwork(defText);
  const errors = validateNetwork(def, frontMan);
  if (errors.length) throw new AgenticError("INVALID_NETWORK", errors.slice(0, 3).join("; "));

  const links: Record<string, string> = {};
  const linksText = await get(doFetch, `${base}/links.json`, signal);
  const slots = linksText === null ? undefined : json<{ networks?: Record<string, object> } | null>(linksText, "links.json")?.networks?.[entry.name];
  for (const [slot, value] of Object.entries(slots ?? {})) {
    if (typeof value !== "string" || !value) continue;
    // "/nome" è relativo alla base del sito, non alla radice dell'origine
    const target = /^\/(?!\/)/.test(value) ? base + value : value;
    if (!URL.canParse(target, `${base}/`)) continue;
    const link = new URL(target, `${base}/`);
    if (/^https?:$/.test(link.protocol)) links[slot] = link.href;
  }

  const network: LoadedNetwork = {
    name: entry.name,
    frontMan,
    origin,
    base,
    url: `${base}/${entry.name}`,
    description: entry.description,
    def,
    links,
    bridge: bridgeOf(manifest, base),
  };
  return { manifest, network };
}

export function createPeerLoader(opts: { consent: Consent; onTrace(event: TraceEvent): void; fetch?: typeof fetch }): PeerLoader {
  const doFetch = opts.fetch ?? ((input, init) => fetch(input, init));
  const cache = new Map<string, LoadedNetwork>();
  return {
    async load(networkUrl, signal) {
      const { base, name, origin } = parseNetworkUrl(networkUrl);
      const key = `${base}/${name}`;
      const cached = cache.get(key);
      if (cached) return cached;
      const visit = async (site: string) => {
        await opts.consent.ensure({ origin: site, network: name, purpose: PURPOSE });
        opts.onTrace({ type: "origin", origin: site, purpose: PURPOSE });
      };
      await visit(origin);
      const { network } = await loadSite(doFetch, base, name, signal, visit);
      cache.set(key, network);
      return network;
    },
  };
}

export async function loadOwnNetwork(doFetch: typeof fetch = (input, init) => fetch(input, init)) {
  return loadSite(doFetch, location.origin);
}
