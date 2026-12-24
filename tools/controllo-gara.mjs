#!/usr/bin/env node
// Controllo rapido del sito online durante la gara: file pubblici, MCP, modello e server. Una riga per voce, uscita 1 se qualcosa non va.
// Uso: node tools/controllo-gara.mjs https://<sito>     (la domanda al modello conta nel budget del giorno)
const base = process.argv[2];
if (!URL.canParse(base ?? "")) {
  console.error("Uso: node tools/controllo-gara.mjs https://<sito>");
  process.exit(1);
}

async function read(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    // Il server risponde con la pagina del sito agli indirizzi che non conosce
  }
  if (!res.ok || !body) throw new Error(`${url} risponde ${res.status}${body?.message ? `: ${body.message}` : body ? "" : ", non in JSON"}`);
  return body;
}
const post = (url, body) =>
  read(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify(body) });
const need = (ok, problem) => {
  if (!ok) throw new Error(problem);
};

let manifest;
const checks = {
  server: async () => {
    need((await read(new URL("/api/health", base))).ok === true, "/api/health non dice ok");
    return "acceso";
  },
  manifest: async () => {
    const found = await read(new URL("/agent-manifest.json", base));
    need(found.networks?.length && found.llm_router && found.deployment, "mancano rete, modello o MCP");
    manifest = found;
    return found.networks.map((n) => n.name).join(", ");
  },
  rete: async () => {
    const { hocon, front_man } = manifest.networks[0];
    const { tools } = await read(new URL(hocon, new URL("/agent-manifest.json", base)));
    need(tools?.some((agent) => agent.name === front_man), `manca l'agente ${front_man}`);
    return tools.map((agent) => agent.name).join(", ");
  },
  MCP: async () => {
    const url = manifest.deployment.public_mcp;
    const { result } = await post(url, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_roles", arguments: {} } });
    need(result && !result.isError, `${url}: list_roles non funziona`);
    return url;
  },
  modello: async () => {
    const { base_url, model, available, mock } = manifest.llm_router;
    need(available && !mock, mock ? "è quello finto" : "non configurato");
    const start = Date.now();
    const answer = await post(`${base_url}/chat/completions`, { messages: [{ role: "user", content: "Reply with one word: ok" }] });
    need(answer.choices?.[0]?.message?.content?.trim(), `${model}: risposta vuota`);
    return `${model}, ${((Date.now() - start) / 1000).toFixed(1)} secondi`;
  },
};

for (const [name, check] of Object.entries(checks)) {
  try {
    if (!manifest && !["server", "manifest"].includes(name)) throw new Error("non provato: manca il manifest");
    console.log(`OK      ${name}: ${await check()}`);
  } catch (e) {
    console.log(`ERRORE  ${name}: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}`);
    process.exitCode = 1;
  }
}
