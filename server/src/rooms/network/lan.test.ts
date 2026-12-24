// Simulatore della rete informatica: una prova per ogni regola di docs/proposte/rete-informatica.md.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isFieldValue, ping, type LanConfig, type LanLink, type LanNode } from "./lan.js";

const box = (id: string, type: string, ports: string[], values: Record<string, string> = {}): LanNode =>
  ({ id, type, terminals: ports.map((p) => ({ id: p })), fields: Object.entries(values).map(([k, value]) => ({ id: k, value })) });
const host = (id: string, ip = "", prefix = "24", gateway = "", type = "pc") => box(id, type, ["lan"], { mode: "static", ip, prefix, gateway });
const auto = (id: string) => box(id, "pc", ["lan"], { mode: "dhcp", ip: "", prefix: "", gateway: "" });
const PORTS = ["1", "2", "3", "4", "5", "6", "7", "8"];
const sw = (id: string, vlans: Record<string, string> = {}) =>
  box(id, "switch", PORTS, Object.fromEntries(PORTS.map((p) => [`vlan.${p}`, vlans[p] ?? "1"])));
const router = (id: string, values: Record<string, string>, type = "router") =>
  box(id, type, ["wan", "lan1", "lan2", "lan3"], {
    ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`ip.lan${n}`, ""], [`prefix.lan${n}`, "24"], [`dhcp.lan${n}`, "no"], [`vlan.lan${n}`, ""]])),
    ...(type === "firewall" ? { "rule.lan1.lan2": "blocca", "rule.lan2.lan1": "blocca" } : {}), ...values,
  });
const net = box("net", "internet", ["out"]);
/** "a.lan-s.1": Cat 6, salvo altro materiale dopo i due punti */
const L = (...cables: string[]): LanLink[] => cables.map((c) => {
  const [ends, material = "cat6"] = c.split(":");
  const [from, to] = ends.split("-");
  return { from, to, material };
});
const WAN = "net.out-r.wan:fibra";
const run = (nodes: LanNode[], links: LanLink[], from: string, to: string, config: LanConfig = {}) => {
  const { ok, reason } = ping(nodes, links, config, from, to);
  return ok ? "ok" : reason;
};

describe("cavi e porte", () => {
  const pair = [host("a", "10.0.0.1"), host("b", "10.0.0.2")];
  it("due computer collegati direttamente", () => {
    expect(run(pair, L("a.lan-b.lan"), "a", "b")).toBe("ok");
    expect(run(pair, L("b.lan-a.lan:cat6-blu"), "a", "b")).toBe("ok");
  });
  it("nessun cavo, cavo sbagliato, cavo solo dall'altra parte", () => {
    expect(run(pair, [], "a", "b")).toBe("cable");
    for (const m of ["telefono", "fibra", "spago"]) expect(run(pair, L(`a.lan-b.lan:${m}`), "a", "b"), m).toBe("port-down");
    const three = [...pair, host("c", "10.0.0.3"), sw("s")];
    expect(run(three, L("a.lan-s.1", "b.lan-s.2:telefono"), "a", "b")).toBe("unreachable");
    expect(run(three, L("a.lan-s.1"), "a", "b")).toBe("unreachable");
  });
  it("una porta tiene un cavo solo: il secondo non entra", () => {
    const nodes = [...pair, host("c", "10.0.0.3")];
    expect(run(nodes, L("a.lan-b.lan", "a.lan-c.lan"), "a", "c")).toBe("unreachable");
    expect(run(nodes, L("a.lan-b.lan", "a.lan-c.lan"), "c", "a")).toBe("cable");
  });
  it("collegamenti e nodi inesistenti non rompono nulla", () => {
    expect(run(pair, L("a.lan-a.lan", "a.lan-x.1", "a.lan-__proto__.lan"), "a", "b")).toBe("cable");
    expect(run(pair, [], "a", "__proto__")).toBe("unreachable");
    expect(run(pair, L("a.lan-b.lan"), "a", "b", JSON.parse('{"__proto__":{"ip":"1.1.1.1"},"a":{"__proto__":"x","zz":"1"}}'))).toBe("ok");
  });
});

describe("rete locale e VLAN", () => {
  const pcs = [host("a", "10.0.0.1"), host("b", "10.0.0.2")];
  const cables = L("a.lan-s.1", "b.lan-s.2");
  it("VLAN uguale sì, VLAN diversa no", () => {
    expect(run([...pcs, sw("s")], cables, "a", "b")).toBe("ok");
    expect(run([...pcs, sw("s", { 1: "10", 2: "10" })], cables, "a", "b")).toBe("ok");
    expect(run([...pcs, sw("s", { 1: "10", 2: "20" })], cables, "a", "b")).toBe("unreachable");
    expect(run([...pcs, sw("s")], cables, "a", "b", { s: { "vlan.2": "20" } })).toBe("unreachable");
  });
  const two = L("a.lan-s.1", "b.lan-t.1", "s.8-t.8");
  const plant = (s: Record<string, string>, t: Record<string, string>) => [...pcs, sw("s", s), sw("t", t)];
  it("il trunk porta tutte le VLAN e le tiene separate", () => {
    expect(run(plant({ 1: "10", 8: "trunk" }, { 1: "10", 8: "trunk" }), two, "a", "b")).toBe("ok");
    expect(run(plant({ 1: "10", 8: "trunk" }, { 1: "20", 8: "trunk" }), two, "a", "b")).toBe("unreachable");
    expect(run(plant({ 8: "trunk" }, { 8: "trunk" }), two, "a", "b")).toBe("ok");
  });
  it("senza trunk passa solo la VLAN della porta; con il trunk da una parte sola la 10 si ferma", () => {
    expect(run(plant({ 1: "10" }, { 1: "10" }), two, "a", "b")).toBe("unreachable");
    expect(run(plant({ 1: "10", 8: "10" }, { 1: "10", 8: "10" }), two, "a", "b")).toBe("ok");
    expect(run(plant({ 1: "10", 8: "trunk" }, { 1: "10", 8: "10" }), two, "a", "b")).toBe("unreachable");
  });
  it("un computer su una porta trunk vede solo il traffico senza etichetta (VLAN 1)", () => {
    expect(run([...pcs, sw("s", { 1: "trunk", 2: "10" })], cables, "a", "b")).toBe("unreachable");
    expect(run([...pcs, sw("s", { 1: "trunk", 2: "1" })], cables, "a", "b")).toBe("ok");
  });
  it("LAN del router con etichetta: serve una porta trunk", () => {
    const r = router("r", { "ip.lan1": "10.0.0.254", "vlan.lan1": "10" });
    const wires = L("a.lan-s.1", "r.lan1-s.2");
    expect(run([pcs[0], r, sw("s", { 1: "10", 2: "trunk" })], wires, "a", "r")).toBe("ok");
    expect(run([pcs[0], r, sw("s", { 1: "10", 2: "10" })], wires, "a", "r")).toBe("unreachable");
    expect(run([pcs[0], r, sw("s", { 1: "20", 2: "trunk" })], wires, "a", "r")).toBe("unreachable");
  });
  it("un anello tra switch non blocca", () => {
    const loop = [...pcs, sw("s", { 1: "10", 6: "trunk", 7: "trunk" }), sw("t", { 1: "10", 6: "trunk", 7: "trunk" }), sw("u", { 6: "trunk", 7: "trunk" })];
    const ring = L("a.lan-s.1", "b.lan-t.1", "s.6-t.7", "t.6-u.7", "u.6-s.7", "s.2-s.3", "u.1-u.2");
    expect(run(loop, ring, "a", "b")).toBe("ok");
    expect(run(loop, ring.filter((l) => l.from !== "s.6"), "a", "b")).toBe("ok"); // resta il giro lungo
  });
});

describe("indirizzi", () => {
  const cable = L("a.lan-b.lan");
  it.each([["", "24"], ["10.0.0.5", ""], ["10.0.0.0", "24"], ["10.0.0.255", "24"], ["10.0.0.256", "24"], ["10.0.0", "24"], ["010.0.0.1", "24"],
    ["127.0.0.1", "24"], ["224.0.0.5", "24"], ["0.0.0.5", "24"], ["10.0.0.5", "31"], ["10.0.0.5", "32"], ["10.0.0.5", "99"], ["10.0.0.5", "-1"], ["10.0.0.128", "25"], ["10.0.0.127", "25"]],
  )("non assegnabile: %s/%s", (ip, prefix) => {
    expect(run([host("a", ip, prefix), host("b", "10.0.0.2")], cable, "a", "b")).toBe("no-address");
    expect(run([host("a", ip, prefix), host("b", "10.0.0.2")], cable, "b", "a")).toBe("unreachable");
  });
  it("limiti giusti delle sottoreti", () => {
    expect(run([host("a", "10.0.0.126", "25"), host("b", "10.0.0.1", "25")], cable, "a", "b")).toBe("ok");
    expect(run([host("a", "10.0.0.5", "30"), host("b", "10.0.0.6", "30")], cable, "a", "b")).toBe("ok");
    expect(run([host("a", "10.0.0.255", "23"), host("b", "10.0.1.0", "23")], cable, "a", "b")).toBe("ok");
    expect(run([host("a", "223.255.255.1", "8"), host("b", "223.0.0.1", "8")], cable, "a", "b")).toBe("ok");
  });
  it("sottoreti diverse sullo stesso switch non si vedono", () => {
    expect(run([host("a", "10.0.0.1"), host("b", "10.0.1.1")], cable, "a", "b")).toBe("unreachable");
  });
  it("indirizzo doppio, solo se nella stessa rete locale", () => {
    const nodes = (v: string) => [host("a", "10.0.0.1"), host("b", "10.0.0.1"), host("c", "10.0.0.3"), sw("s", { 2: v })];
    const wires = L("a.lan-s.1", "b.lan-s.2", "c.lan-s.3");
    expect(run(nodes("1"), wires, "a", "c")).toBe("duplicate");
    expect(run(nodes("1"), wires, "c", "b")).toBe("duplicate");
    expect(run(nodes("20"), wires, "a", "c")).toBe("ok");
    expect(run(nodes("20"), wires, "c", "b")).toBe("unreachable"); // risponde a, non b
  });
  it("maschera sbagliata: dal lato largo la richiesta arriva ma la risposta non torna, da quello stretto non parte", () => {
    const nodes = [host("a", "10.0.0.10", "24"), host("b", "10.0.0.200", "25")];
    expect(run(nodes, cable, "a", "b")).toBe("timeout");
    expect(run(nodes, cable, "b", "a")).toBe("unreachable");
  });
  it("maschera stretta ma gateway raggiungibile: il router rimanda indietro sulla stessa porta", () => {
    const nodes = [host("a", "10.0.0.10", "24"), host("b", "10.0.0.200", "25", "10.0.0.254"), router("r", { "ip.lan1": "10.0.0.254" }), sw("s")];
    const wires = L("a.lan-s.1", "b.lan-s.2", "r.lan1-s.3");
    expect([run(nodes, wires, "a", "b"), run(nodes, wires, "b", "a")]).toEqual(["ok", "ok"]);
  });
  it("DHCP: assente, spento, attivo, e mai un indirizzo già usato", () => {
    const wires = L("a.lan-s.1", "b.lan-s.2", "r.lan1-s.3", "c.lan-s.4", WAN);
    const plant = (dhcp: string, ip = "10.0.0.1", prefix = "24") =>
      [auto("a"), auto("b"), host("c", "10.0.0.2", prefix), sw("s"), net, router("r", { "ip.lan1": ip, "prefix.lan1": prefix, "dhcp.lan1": dhcp })];
    expect(run([auto("a"), auto("b"), sw("s")], wires, "a", "b")).toBe("no-address");
    expect(run(plant("no"), wires, "a", "b")).toBe("no-address");
    expect(run(plant("si", ""), wires, "a", "b")).toBe("no-address");
    for (const to of ["b", "c", "r", "net"]) expect(run(plant("si"), wires, "a", to), to).toBe("ok");
    expect(run(plant("si", "10.0.0.1", "29"), wires, "c", "a")).toBe("ok");
    expect(run(plant("si", "10.0.0.1", "30"), wires, "a", "r")).toBe("no-address"); // i due indirizzi sono già presi
    expect(run(plant("si"), wires, "a", "b", { s: { "vlan.1": "10" } })).toBe("no-address"); // un'altra VLAN
  });
});

describe("instradamento", () => {
  const r = (values = {}) => router("r", { "ip.lan1": "10.0.1.1", "ip.lan2": "10.0.2.1", ...values });
  const a = host("a", "10.0.1.10", "24", "10.0.1.1"), b = host("b", "10.0.2.10", "24", "10.0.2.1");
  const wires = L("a.lan-r.lan1", "b.lan-r.lan2", WAN);
  it("due sottoreti con il router, e internet", () => {
    for (const [from, to] of [["a", "b"], ["b", "a"], ["a", "net"], ["a", "r"], ["r", "a"], ["r", "b"], ["r", "net"]]) expect(run([a, b, r(), net], wires, from, to), `${from}-${to}`).toBe("ok");
  });
  it.each([["assente", ""], ["fuori dalla sottorete", "10.0.2.1"], ["indirizzo che non ha nessuno", "10.0.1.99"]])("gateway %s", (_n, gateway) => {
    const lost = host("a", "10.0.1.10", "24", gateway);
    expect(run([lost, b, r(), net], wires, "a", "b")).toBe("unreachable");
    expect(run([lost, b, r(), net], wires, "a", "net")).toBe("unreachable");
    expect(run([lost, b, r(), net], wires, "b", "a")).toBe("timeout"); // arriva, ma la risposta non sa tornare
    expect(run([lost, b, r(), net], wires, "a", "r")).toBe("ok"); // il router sta nella sua sottorete
  });
  it("gateway che è un computer: non inoltra", () => {
    const nodes = [host("a", "10.0.1.10", "24", "10.0.1.20"), host("c", "10.0.1.20"), b, r(), sw("s")];
    expect(run(nodes, L("a.lan-s.1", "c.lan-s.2", "r.lan1-s.3", "b.lan-r.lan2"), "a", "b")).toBe("timeout");
  });
  it("destinazione spenta o LAN del router senza cavo", () => {
    expect(run([a, b, r()], L("a.lan-r.lan1"), "a", "b")).toBe("unreachable");
    expect(run([a, b, r(), net], L("a.lan-r.lan1", WAN), "a", "b")).toBe("timeout"); // senza quella rete va su internet e si perde
    expect(run([a, b, sw("s"), r()], L("a.lan-r.lan1", "s.1-r.lan2"), "a", "b")).toBe("unreachable");
  });
  it("due router: senza una rotta tra loro le reti dietro non si vedono", () => {
    const q = router("q", { "ip.lan1": "10.0.1.2", "ip.lan2": "10.0.3.1" });
    const nodes = [a, host("c", "10.0.3.10", "24", "10.0.3.1"), r(), q, sw("s"), net];
    const cables = L("a.lan-s.1", "r.lan1-s.2", "q.lan1-s.3", "c.lan-q.lan2", WAN);
    expect(run(nodes, cables, "a", "c")).toBe("timeout");
    expect(run(nodes, cables, "c", "a")).toBe("timeout"); // la richiesta arriva, la risposta passa dal gateway sbagliato
    expect(run(nodes, cables, "a", "q")).toBe("ok");
  });
  it("reti sovrapposte sullo stesso router: la seconda LAN non prende l'indirizzo", () => {
    for (const [ip, prefix] of [["10.0.1.129", "25"], ["10.0.0.1", "16"], ["10.0.1.2", "24"]]) {
      const nodes = [a, auto("b"), r({ "ip.lan2": ip, "prefix.lan2": prefix, "dhcp.lan2": "si" }), net];
      expect(run(nodes, wires, "b", "net"), ip).toBe("no-address");
      expect(run(nodes, wires, "a", "net"), ip).toBe("ok");
    }
  });
  it("internet: linea scollegata, cavo di rame, e da fuori non si entra", () => {
    expect(run([a, r(), net], L("a.lan-r.lan1"), "a", "net")).toBe("unreachable");
    expect(run([a, r(), net], L("a.lan-r.lan1", "net.out-r.wan:cat6"), "a", "net")).toBe("unreachable");
    expect(run([a, r(), net], L("a.lan-r.lan1", WAN), "net", "a")).toBe("timeout");
    expect(run([a, net], L("net.out-a.lan:fibra"), "a", "net")).toBe("port-down");
  });
  it("gli switch non hanno indirizzo", () => {
    expect(run([a, sw("s")], L("a.lan-s.1"), "a", "s")).toBe("unreachable");
    expect(run([a, sw("s")], L("a.lan-s.1"), "s", "a")).toBe("no-address");
  });
});

describe("firewall", () => {
  const f = (values = {}) => router("r", { "ip.lan1": "10.0.1.1", "ip.lan2": "10.0.2.1", ...values }, "firewall");
  const a = host("a", "10.0.1.10", "24", "10.0.1.1"), b = host("b", "10.0.2.10", "24", "10.0.2.1", "server");
  const wires = L("a.lan-r.lan1", "b.lan-r.lan2", WAN);
  it("regola per verso: chi può iniziare riceve la risposta, l'altro no", () => {
    const open = f({ "rule.lan1.lan2": "consenti" });
    expect(run([a, b, open, net], wires, "a", "b")).toBe("ok");
    expect(run([a, b, open, net], wires, "b", "a")).toBe("timeout");
    expect(run([a, b, f(), net], wires, "a", "b")).toBe("timeout");
    expect(run([a, b, f(), net], wires, "b", "a", { r: { "rule.lan2.lan1": "consenti" } })).toBe("ok");
  });
  it("internet e il firewall stesso non dipendono dalle regole tra LAN", () => {
    for (const to of ["net", "r"]) expect(run([a, b, f(), net], wires, "a", to), to).toBe("ok");
  });
  it("una risposta che passa da un firewall che non ha visto la richiesta si perde", () => {
    // a chiede a b passando dal router q; b risponde passando dal firewall
    const q = router("q", { "ip.lan1": "10.0.1.2", "ip.lan2": "10.0.2.2" });
    const nodes = [host("a", "10.0.1.10", "24", "10.0.1.2"), b, f({ "rule.lan2.lan1": "consenti" }), q, sw("s"), sw("t")];
    const cables = L("a.lan-s.1", "r.lan1-s.2", "q.lan1-s.3", "b.lan-t.1", "r.lan2-t.2", "q.lan2-t.3");
    expect(run(nodes, cables, "a", "b")).toBe("timeout");
  });
});

it("campi bloccati: la configurazione non li cambia", () => {
  const nodes = [host("a", "10.0.0.1"), host("b", "10.0.0.2")];
  nodes[0].fields!.find((x) => x.id === "ip")!.locked = true;
  expect(run(nodes, L("a.lan-b.lan"), "a", "b", { a: { ip: "" } })).toBe("ok");
});

it("formato dei campi", () => {
  const good = { ip: ["", "0.0.0.0", "255.255.255.0", "192.168.1.10"], prefix: ["", "0", "24", "32"], vlan: ["", "1", "4094", "trunk"] };
  const bad = { ip: ["1.2.3", "1.2.3.256", "01.2.3.4", " 1.2.3.4", "1.2.3.4\n"], prefix: ["33", "/24", "2.4"], vlan: ["0", "4095", "010", "Trunk"] };
  for (const kind of ["ip", "prefix", "vlan"] as const) {
    for (const v of good[kind]) expect(isFieldValue(kind, v), `${kind} ${v}`).toBe(true);
    for (const v of bad[kind]) expect(isFieldValue(kind, v), `${kind} ${v}`).toBe(false);
  }
});

const webCopy = new URL("../../../../web/src/game/puzzles/network/lan.ts", import.meta.url);
it.skipIf(!existsSync(webCopy))("il file del web è identico", () => {
  const read = (url: URL) => readFileSync(url, "utf8").replace(/\r\n/g, "\n");
  expect(read(webCopy)).toBe(read(new URL("./lan.ts", import.meta.url)));
});
