// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createBridgeOpener } from "./bridge";
import { AgenticError, type LoadedNetwork } from "./types";

const PEER = "https://peer.example";
const protocol = "nsdeploy-actions-v1";
const network = (url = `${PEER}/bridge.html`, origin = PEER) =>
  ({ name: "tours", origin, bridge: { url, actions: ["get_tours", "book", "top"] } }) as unknown as LoadedNetwork;

const read = (name: string, extra = {}) => ({ name, description: "d", effect: "read", availability: "bridge", inputSchema: { type: "object" }, ...extra });
type Asked = { id: number; type: string; name?: string; slyData?: unknown; requestId?: unknown };
/** Il sito dall'altra parte: porta finta che risponde a catalog ed execute */
const site = (catalog: unknown, execute: (m: Asked, port: MessagePort) => void = () => {}) => {
  const asked: Asked[] = [];
  const onPort = (port: MessagePort) => {
    port.onmessage = ({ data }) => {
      asked.push(data);
      if (data.type === "catalog") port.postMessage({ id: data.id, ok: true, value: catalog });
      else execute(data, port);
    };
  };
  return { asked, onPort };
};

/** Aspetta il riquadro e annuncia "ready" come farebbe il ponte */
async function ready(onPort: (port: MessagePort) => void, event: { origin?: string; source?: Window | null; data?: unknown } = {}) {
  const frame = await vi.waitFor(() => document.querySelector("iframe") ?? Promise.reject(new Error("nessun riquadro")));
  const post = vi.fn((_message: unknown, _origin: string, [port]: MessagePort[]) => onPort(port));
  Object.assign(frame.contentWindow!, { postMessage: post });
  window.dispatchEvent(new MessageEvent("message", { source: frame.contentWindow, origin: PEER, data: { protocol, type: "ready" }, ...event }));
  return { frame, post };
}
const make = (ensure = vi.fn(async () => {})) => ({ ensure, open: createBridgeOpener({ consent: { ensure }, onTrace: () => {} }) });

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

it("offre solo le letture del ponte dichiarate dal manifest, e legge senza sly_data", async () => {
  const catalog = [
    read("get_tours", { description: "x".repeat(5000) }),
    read("get_tours"),
    read("book", { effect: "write" }),
    read("top", { availability: "top-level" }),
    read("not_declared"),
    read("bad name"),
    null,
    "testo",
  ];
  const s = site(catalog, (m, port) => port.postMessage({ id: m.id, ok: true, value: { trips: 3, sly_data: { secret: 1 } } }));
  const { open, ensure } = make();
  const opening = open(network());
  const { frame, post } = await ready(s.onPort);
  const session = await opening;
  expect(ensure).toHaveBeenCalledWith(expect.objectContaining({ origin: PEER }));
  expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin");
  expect(post).toHaveBeenCalledWith({ protocol, type: "connect" }, PEER, [expect.anything()]);
  expect(session.actions.map((a) => [a.name, a.description!.length])).toEqual([["get_tours", 1000]]);

  expect(await session.execute("get_tours", { day: 1 })).toBe('{"trips":3}');
  expect(s.asked[1]).toMatchObject({ type: "execute", name: "get_tours", args: { day: 1 }, slyData: {}, requestId: expect.any(String) });
  await expect(session.execute("book", {})).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
  expect(s.asked).toHaveLength(2);
  session.close();
  expect(document.querySelector("iframe")).toBeNull();
});

it("una lettura alla volta; errori e risultati troppo grandi tornano come errori", async () => {
  let open = 0;
  let peak = 0;
  const s = site([read("get_tours")], (m, port) => {
    peak = Math.max(peak, ++open);
    setTimeout(() => {
      open--;
      const n = (m as unknown as { args: { n: number } }).args.n;
      port.postMessage(n === 1 ? { id: m.id, ok: false, error: "chiuso" } : { id: m.id, ok: true, value: n === 2 ? "è".repeat(40_000) : "ok" });
    }, 5);
  });
  const opening = make().open(network());
  await ready(s.onPort);
  const session = await opening;
  const results = await Promise.allSettled([1, 2, 3].map((n) => session.execute("get_tours", { n })));
  expect(results.map((r) => (r.status === "fulfilled" ? r.value : (r.reason as Error).message))).toEqual([
    "The site bridge refused: chiuso",
    "The site bridge sent more than 64 KB",
    "ok",
  ]);
  expect(peak).toBe(1);
  session.close();
});

it.each([
  ["origine sbagliata", { origin: "https://evil.example" }],
  ["un'altra finestra", { source: window }],
  ["un altro protocollo", { data: { protocol: "altro", type: "ready" } }],
  ["nessun messaggio valido", { data: null }],
])("%s: nessuna porta, dopo 10 secondi il ponte non c'è e il riquadro si toglie", async (_, event) => {
  vi.useFakeTimers();
  const opening = make().open(network());
  const failed = expect(opening).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
  const { post } = await ready(() => {}, event);
  await vi.advanceTimersByTimeAsync(10_000);
  await failed;
  expect(post).not.toHaveBeenCalled();
  expect(document.querySelector("iframe")).toBeNull();
});

it("un'azione che non risponde scade dopo 15 secondi", async () => {
  const s = site([read("get_tours")]);
  const opening = make().open(network());
  await ready(s.onPort);
  const session = await opening;
  vi.useFakeTimers();
  const failed = expect(session.execute("get_tours", {})).rejects.toMatchObject({ code: "CAPABILITY_UNAVAILABLE" });
  await vi.advanceTimersByTimeAsync(15_000);
  await failed;
});

it("mai la nostra origine, un'altra origine o senza consenso: nessun riquadro", async () => {
  const cases: [LoadedNetwork, Parameters<typeof make>[0]?][] = [
    [network(`${location.origin}/x`, location.origin)],
    [network("https://altro.example/bridge.html")],
    [network("javascript:alert(1)", "null")],
    [network(), vi.fn(async () => Promise.reject(new AgenticError("CONSENT_REFUSED", "no")))],
  ];
  for (const [net, ensure] of cases) await expect(make(ensure).open(net)).rejects.toBeInstanceOf(AgenticError);
  expect(document.querySelector("iframe")).toBeNull();
});

it("annullata la risposta il riquadro si toglie subito", async () => {
  const stop = new AbortController();
  const opening = make().open(network(), stop.signal);
  await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull());
  stop.abort();
  await expect(opening).rejects.toMatchObject({ name: "AbortError" });
  expect(document.querySelector("iframe")).toBeNull();
});
