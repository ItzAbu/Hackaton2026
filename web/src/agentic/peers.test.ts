import { afterEach, describe, expect, it, vi } from "vitest";
import { createPeerLoader, loadOwnNetwork, parseNetworkUrl } from "./peers";
import { AgenticError, type Consent } from "./types";

const def = { tools: [{ name: "front", function: { description: "d" }, instructions: "i" }] };
const manifest = (hocon = "./agents/n.json") => ({ networks: [{ name: "net", front_man: "front", hocon }] });
const site = (files: Record<string, unknown>) =>
  vi.fn<typeof globalThis.fetch>(async (url) =>
    String(url) in files ? new Response(typeof files[String(url)] === "string" ? (files[String(url)] as string) : JSON.stringify(files[String(url)])) : new Response("", { status: 404 }),
  );
const B = "https://a.example/sub";
const files = (extra: Record<string, unknown> = {}) => ({ [`${B}/agent-manifest.json`]: manifest(), [`${B}/agents/n.json`]: def, ...extra });
const loader = (fetch: ReturnType<typeof site>, consent: Consent = { ensure: async () => {} }) =>
  createPeerLoader({ consent, onTrace: () => {}, fetch: fetch as unknown as typeof globalThis.fetch });

afterEach(() => vi.unstubAllGlobals());

describe("parseNetworkUrl", () => {
  it("base, nome e origine", () => {
    expect(parseNetworkUrl(`${B}/net/`)).toEqual({ base: B, name: "net", origin: "https://a.example" });
    expect(parseNetworkUrl("http://a.example/net").base).toBe("http://a.example");
  });
  it.each(["/net", "ftp://a.example/net", "https://a.example", "https://a.example/a%20b", "https://u:p@a.example/net", "https://a.example/net?x=1"])(
    "rifiuta %s",
    (url) => expect(() => parseNetworkUrl(url)).toThrow(AgenticError),
  );
});

describe("createPeerLoader", () => {
  it("carica, risolve links.json e usa la cache", async () => {
    const fetch = site(files({ [`${B}/links.json`]: { version: 1, networks: { net: { a: "/altro", b: "https://b.example/x", c: "javascript:1" } } } }));
    const l = loader(fetch);
    const net = await l.load(`${B}/net`);
    expect(net).toMatchObject({ name: "net", frontMan: "front", base: B, url: `${B}/net`, links: { a: `${B}/altro`, b: "https://b.example/x" } });
    expect(net.links.c).toBeUndefined();
    expect(await l.load(`${B}/net`)).toBe(net);
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const [, init] of fetch.mock.calls) expect(init).toMatchObject({ credentials: "omit", redirect: "error" });
  });

  it("espande i segnaposto prima di controllare la rete", async () => {
    const real = { commondefs: { replacement_strings: { rules: "Solo fatti." } }, tools: [{ name: "front", instructions: "Aiuta. {rules}" }] };
    const net = await loader(site(files({ [`${B}/agents/n.json`]: real }))).load(`${B}/net`);
    expect(net.def.tools[0].instructions).toBe("Aiuta. Solo fatti.");
    const nested = '{"commondefs":{},"tools":' + "[".repeat(100_000) + "]".repeat(100_000) + "}";
    await expect(loader(site(files({ [`${B}/agents/n.json`]: nested }))).load(`${B}/net`)).rejects.toMatchObject({ code: "INVALID_NETWORK" });
  });

  it("definizione su un'altra origine: consenso anche per quella, prima di leggerla", async () => {
    const other = "https://cdn.example/n.json";
    const fetch = site({ [`${B}/agent-manifest.json`]: manifest(other), [other]: def });
    const ensure = vi.fn(async ({ origin }: { origin: string }) => {
      if (origin === "https://cdn.example") expect(fetch).not.toHaveBeenCalledWith(other, expect.anything());
    });
    expect((await loader(fetch, { ensure }).load(`${B}/net`)).origin).toBe("https://a.example");
    expect(ensure.mock.calls.map(([r]) => r.origin)).toEqual(["https://a.example", "https://cdn.example"]);

    const refuse = { ensure: async ({ origin }: { origin: string }) => { if (origin === "https://cdn.example") throw new AgenticError("CONSENT_REFUSED", "no"); } };
    const second = site({ [`${B}/agent-manifest.json`]: manifest(other), [other]: def });
    await expect(loader(second, refuse).load(`${B}/net`)).rejects.toMatchObject({ code: "CONSENT_REFUSED" });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("ponte solo sull'origine del sito, versione 1 e con azioni dichiarate", async () => {
    const bridge = async (actions: unknown) =>
      (await loader(site(files({ [`${B}/agent-manifest.json`]: { ...manifest(), actions } }))).load(`${B}/net`)).bridge;
    expect(await bridge({ version: 1, bridge: "./bridge/b.html", agentTools: ["get", 1] })).toEqual({ url: `${B}/bridge/b.html`, actions: ["get"] });
    for (const bad of [
      undefined,
      { version: 2, bridge: "./b.html", agentTools: ["get"] },
      { version: 1, bridge: "https://b.example/b.html", agentTools: ["get"] },
      { version: 1, bridge: "javascript:alert(1)", agentTools: ["get"] },
      { version: 1, bridge: "./b.html", agentTools: [] },
      { version: 1, bridge: "./b.html" },
    ])
      expect(await bridge(bad)).toBeUndefined();
  });

  it("senza links.json nessun collegamento", async () => {
    expect((await loader(site(files())).load(`${B}/net`)).links).toEqual({});
  });

  it("consenso rifiutato: nessuna richiesta", async () => {
    const fetch = site(files());
    const consent = { ensure: async () => Promise.reject(new AgenticError("CONSENT_REFUSED", "no")) };
    await expect(loader(fetch, consent).load(`${B}/net`)).rejects.toMatchObject({ code: "CONSENT_REFUSED" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["nome non identico", `${B}/Net`, files(), "NETWORK_NOT_FOUND"],
    ["manifest 404", `${B}/net`, {}, "NETWORK_NOT_FOUND"],
    ["hocon non web", `${B}/net`, files({ [`${B}/agent-manifest.json`]: manifest("data:application/json,{}") }), "INVALID_NETWORK"],
    ["oltre 512 KB", `${B}/net`, files({ [`${B}/agents/n.json`]: " ".repeat(512 * 1024 + 1) }), "INVALID_NETWORK"],
    ["JSON non valido", `${B}/net`, files({ [`${B}/agents/n.json`]: "{" }), "INVALID_NETWORK"],
    ["rete non valida", `${B}/net`, files({ [`${B}/agents/n.json`]: { tools: [] } }), "INVALID_NETWORK"],
  ])("%s", async (_t, url, f, code) => {
    await expect(loader(site(f)).load(url)).rejects.toMatchObject({ code });
  });

  it("redirect o rete caduta", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError("redirect")));
    await expect(loader(fetch).load(`${B}/net`)).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
  });
});

it("loadOwnNetwork usa l'origine della pagina e la prima rete", async () => {
  vi.stubGlobal("location", { origin: "https://noi.example" });
  const fetch = site({ "https://noi.example/agent-manifest.json": manifest(), "https://noi.example/agents/n.json": def });
  const own = await loadOwnNetwork(fetch as unknown as typeof globalThis.fetch);
  expect(own.network.url).toBe("https://noi.example/net");
  expect(own.manifest.networks).toHaveLength(1);
});
