import { describe, expect, it } from "vitest";
import type { NetworkConfig, NetworkData, NetworkLink, NetworkNode } from "../types/api";
import { explainLan } from "./lan-explain";
import { lanData, type LanSpec } from "./lan-parts";

const cat = (from: string, to: string, material = "cat6"): NetworkLink => ({ from, to, material });
const fixed = (ip: string, gateway = "192.168.60.1", prefix = "24") => ({ mode: "static", ip, prefix, gateway });
const LAN1 = { "ip.lan1": "192.168.60.1", "prefix.lan1": "24" };
const LAN2 = { "ip.lan2": "192.168.61.1", "prefix.lan2": "24" };
const parts = (router: Record<string, string>): Record<string, LanSpec> =>
  ({ net: ["internet", 0], r: ["router", 1, "Router", router], s: ["switch", 2], a: ["pc", 5, "Uno"], b: ["pc", 6, "Due"] });
const data = lanData("it", parts(LAN1), [["a", "b"], ["a", "net"], ["b", "net"]]);
const LINKS = [cat("net.out", "r.wan", "fibra"), cat("r.lan1", "s.1"), cat("a.lan", "s.2"), cat("b.lan", "s.3")];
const CONFIG: NetworkConfig = { a: fixed("192.168.60.10"), b: fixed("192.168.60.11") };
const swap = (i: number, ...link: NetworkLink[]) => [...LINKS.slice(0, i), ...link, ...LINKS.slice(i + 1)];
const ids = (d: NetworkData, links: NetworkLink[], config: NetworkConfig) => explainLan(d, { links, config }, "it").map((p) => p.id);
const b = (change: Record<string, string>): NetworkConfig => ({ ...CONFIG, b: { ...CONFIG.b, ...change } });

it("rete giusta: nessun problema", () => expect(ids(data, LINKS, CONFIG)).toEqual([]));

// un errore solo: il problema è quello e non ce ne sono altri, anche se le richieste che saltano sono due o tre
const cases: [name: string, links: NetworkLink[], config: NetworkConfig, expected: string[]][] = [
  ["cavo mancante", swap(3), CONFIG, ["unplugged-b"]],
  ["router staccato dallo switch", swap(1), CONFIG, ["unplugged-r"]],
  ["fibra mancante", swap(0), CONFIG, ["fibre"]],
  ["cavo telefonico", swap(3, cat("b.lan", "s.3", "telefono")), CONFIG, ["cable-b.lan-s.3"]],
  ["fibra tra router e switch", swap(1, cat("r.lan1", "s.1", "fibra")), CONFIG, ["cable-r.lan1-s.1"]],
  ["rame al posto della fibra", swap(0, cat("net.out", "r.wan")), CONFIG, ["cable-net.out-r.wan"]],
  ["fibra in una porta LAN", swap(0, cat("net.out", "r.lan3", "fibra")), CONFIG, ["port-net.out-r.lan3"]],
  ["linea nello switch", swap(0, cat("net.out", "s.8", "fibra")), CONFIG, ["port-net.out-s.8"]],
  ["switch nella porta WAN", [cat("s.1", "r.wan"), ...LINKS.slice(2)], CONFIG, ["port-r.wan-s.1"]],
  ["porta LAN non configurata", swap(1, cat("r.lan2", "s.1")), CONFIG, ["lan-r.lan2"]],
  ["VLAN diversa", LINKS, { ...CONFIG, s: { "vlan.3": "10" } }, ["vlan-s.3"]],
  ["VLAN diversa sulla porta del router", LINKS, { ...CONFIG, s: { "vlan.1": "10" } }, ["vlan-s.1"]],
  ["etichetta sulla LAN del router", LINKS, { ...CONFIG, r: { "vlan.lan1": "10" } }, ["vlan-r.lan1"]],
  ["nessun DHCP", LINKS, { a: CONFIG.a }, ["dhcp"]],
  ["nessun DHCP per due apparati", LINKS, {}, ["dhcp"]],
  ["indirizzo mancante", LINKS, b({ ip: "" }), ["address-b"]],
  ["maschera mancante", LINKS, b({ prefix: "" }), ["mask-b"]],
  ["indirizzo di broadcast", LINKS, b({ ip: "192.168.60.255" }), ["reserved-b"]],
  ["indirizzo doppio", LINKS, b({ ip: "192.168.60.10" }), ["duplicate-192.168.60.10"]],
  ["indirizzo del router", LINKS, b({ ip: "192.168.60.1" }), ["duplicate-192.168.60.1"]],
  ["fuori dalla sottorete", LINKS, b({ ip: "192.168.66.11" }), ["outside-b"]],
  ["maschera stretta", LINKS, b({ ip: "192.168.60.200", prefix: "28" }), ["narrow-b"]],
  ["gateway mancante", LINKS, b({ gateway: "" }), ["gateway-b"]],
  ["gateway di un altro apparato", LINKS, b({ gateway: "192.168.60.10" }), ["gateway-b"]],
];
it.each(cases)("un errore solo: %s", (_name, links, config, expected) => expect(ids(data, links, config)).toEqual(expected));

it("DHCP: con quello acceso va, senza la strada fino al router la causa è il cavo", () => {
  const r = { "dhcp.lan1": "si" };
  expect(ids(data, LINKS, { r })).toEqual([]);
  expect(ids(data, swap(1), { r })).toEqual(["unplugged-r"]);
  // l'indirizzo preso dal DHCP conta come quello di tutti gli altri
  expect(ids(data, LINKS, { r, b: fixed("192.168.60.200", "192.168.60.1", "28") })).toEqual(["narrow-b"]);
});

it("due switch non uniti: il cavo che manca è uno solo", () => {
  const two = lanData("it", { ...parts(LAN1), z: ["switch", 7, "Switch di sopra"] }, [["a", "b"], ["b", "net"]]);
  expect(ids(two, swap(3, cat("b.lan", "z.1")), CONFIG)).toEqual(["gap-s-z"]);
});

it("senza router comanda chi va d'accordo con più vicini", () => {
  const three = lanData("it", { s: ["switch", 2], c: ["pc", 4], a: ["pc", 5], b: ["pc", 6] }, [["a", "b"], ["b", "c"], ["a", "c"]]);
  expect(ids(three, [cat("a.lan", "s.1"), cat("b.lan", "s.2"), cat("c.lan", "s.3")], { ...CONFIG, c: fixed("10.1.1.9") })).toEqual(["outside-c"]);
});

describe("due reti e richieste che non devono rispondere", () => {
  const twoLans = (router: Record<string, string>, ok: boolean): NetworkData => {
    const d = lanData("it", parts({ ...LAN1, ...LAN2, ...router }), [["a", "b"]]);
    return { ...d, tests: d.tests!.map((t) => ({ ...t, ok })) };
  };
  const links = [LINKS[0], cat("r.lan1", "a.lan"), cat("r.lan2", "b.lan")];
  const config = { a: CONFIG.a, b: fixed("192.168.61.11", "192.168.61.1") };
  /** Il router diventa un firewall che da LAN 1 a LAN 2 blocca */
  const firewall = (d: NetworkData): NetworkData => ({
    ...d, nodes: d.nodes.map((n): NetworkNode => (n.id !== "r" ? n : { ...n, type: "firewall", fields: [...n.fields!, { id: "rule.lan1.lan2", label: "Regola", kind: "choice", value: "blocca" }] })),
  });
  it("gateway anche sulla strada del ritorno", () => {
    expect(ids(twoLans({}, true), links, config)).toEqual([]);
    expect(ids(twoLans({}, true), links, { ...config, b: { ...config.b, gateway: "" } })).toEqual(["gateway-b"]);
  });
  it("regola del firewall", () => {
    expect(ids(firewall(twoLans({}, true)), links, config)).toEqual(["rule-r.lan1-r.lan2"]);
    expect(ids(firewall(twoLans({}, false)), links, config)).toEqual([]);
  });
  it("risponde e non dovrebbe", () => {
    expect(ids(twoLans({}, false), links, config)).toEqual(["open-a-b"]);
    const same = explainLan(twoLans({}, false), { links: LINKS, config: CONFIG }, "it");
    expect(same.map((p) => p.id)).toEqual(["open-a-b"]);
    expect(same[0].look).toContain("VLAN");
  });
});

it("prima i cavi, poi gli indirizzi; stessi problemi in inglese", () => {
  const links = swap(0), config = { a: fixed("192.168.60.10", ""), b: { ...CONFIG.b, ip: "192.168.66.11" } };
  expect(ids(data, links, config)).toEqual(["fibre", "outside-b", "gateway-a"]);
  const en = lanData("en", parts(LAN1), [["a", "b"], ["a", "net"], ["b", "net"]]);
  const problems = explainLan(en, { links, config }, "en");
  expect(problems.map((p) => p.id)).toEqual(["fibre", "outside-b", "gateway-a"]);
  expect(problems[1].why).toBe("Its address is 192.168.66.11 /24, but the network of “Router” runs from 192.168.60.1 to 192.168.60.254 (subnet).");
});

// ---------------------------------------------------------------- Copia degli apparati del server
interface ServerParts {
  networkNode: (system: "lan", id: string, type: string, cell: number) => NetworkNode;
  findMaterial: (system: "lan", id: string) => unknown;
}
it("apparati e cavi uguali a quelli del server", async () => {
  const url = new URL("../../../server/src/rooms/network/parts.ts", import.meta.url).href;
  const server = (await import(/* @vite-ignore */ url)) as ServerParts;
  const types = ["internet", "router", "switch", "pc", "stampante", "server"] as const;
  const mine = lanData("it", Object.fromEntries(types.map((type, cell) => [type, [type, cell] as LanSpec])), []);
  types.forEach((type, cell) => expect(mine.nodes[cell]).toEqual(server.networkNode("lan", type, type, cell)));
  for (const m of mine.materials) expect(m).toEqual(server.findMaterial("lan", m.id));
});
