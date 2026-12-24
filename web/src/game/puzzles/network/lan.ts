// Rete informatica simulata (docs/proposte/rete-informatica.md): cavi, VLAN, indirizzi, instradamento, firewall, internet.
// Senza import e IDENTICO in server/src/rooms/network/ e web/src/game/puzzles/network/ (lo controlla lan.test.ts): si cambiano insieme.
// Qui non ci sono soluzioni: dice solo se un apparato risponde a un altro.

/** Che cosa vede chi fa il ping. cable: nessun cavo; port-down: il cavo c'è ma la porta non si accende. */
export type PingReason = "cable" | "port-down" | "no-address" | "duplicate" | "unreachable" | "timeout";
export type PingResult = { ok: true; reason: null } | { ok: false; reason: PingReason };

export interface LanNode { id: string; type: string; terminals: { id: string }[]; fields?: { id: string; value: string; locked?: true }[] }
export interface LanLink { from: string; to: string; material: string }
export type LanConfig = Record<string, Record<string, string>>;

/** Porta con un indirizzo: la scheda di un apparato o una LAN di router e firewall. */
interface Iface {
  node: LanNode; port: string;
  /** etichetta 802.1Q usata sul cavo: "" = nessuna, null = valore non valido */
  tag: string | null;
  up: boolean; ip: number | null; prefix: number; gateway: number | null;
  /** lo stesso indirizzo c'è anche su un'altra porta della stessa rete locale */
  clash: boolean;
}
interface Net {
  /** "<nodo>.<porta>" -> porta all'altro capo, solo per i cavi in servizio */
  peers: Map<string, string>;
  cabled: Set<string>;
  ends: Map<string, { node: LanNode; port: string }>;
  ifaces: Map<string, Iface>;
  value: (node: LanNode, field: string) => string;
}
/** nat: router che ha portato il pacchetto su internet */
type Arrival = { node: LanNode; nat?: LanNode };

const OK: PingResult = { ok: true, reason: null };
const fail = (reason: PingReason): PingResult => ({ ok: false, reason });
const isRouter = (n: LanNode) => n.type === "router" || n.type === "firewall";
const refOf = (f: Iface) => `${f.node.id}.${f.port}`;

// ---------------------------------------------------------------- Valori scritti nei campi
const OCTET = "(0|[1-9]\\d?|1\\d\\d|2[0-4]\\d|25[0-5])";
const IP = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);
const isPrefix = (s: string) => /^\d{1,2}$/.test(s) && Number(s) <= 32;
const isVlan = (s: string) => /^[1-9]\d{0,3}$/.test(s) && Number(s) <= 4094;

/** Valore scritto bene per il tipo di campo (vuoto = non configurato). Non dice se è quello giusto. */
export const isFieldValue = (kind: "ip" | "prefix" | "vlan", s: string): boolean =>
  s === "" || (kind === "ip" ? IP.test(s) : kind === "prefix" ? isPrefix(s) : s === "trunk" || isVlan(s));

/** Indirizzo che si può dare a un apparato: fuori 0.x, 127.x e da 224 in su. */
function parseIp(s: string): number | null {
  if (!IP.test(s)) return null;
  const n = s.split(".").map(Number);
  return n[0] === 0 || n[0] === 127 || n[0] > 223 ? null : n.reduce((total, x) => total * 256 + x, 0);
}
const sizeOf = (prefix: number) => 2 ** (32 - prefix);
const inSubnet = (f: Iface, ip: number) => f.ip !== null && Math.floor(ip / sizeOf(f.prefix)) === Math.floor(f.ip / sizeOf(f.prefix));

const overlap = (a: Iface, b: Iface) => (a.ip !== null && inSubnet(b, a.ip)) || (b.ip !== null && inSubnet(a, b.ip));

function setAddress(f: Iface, ip: number | null, prefix: string): void {
  if (ip === null || !isPrefix(prefix)) return;
  const size = sizeOf(Number(prefix));
  const position = ip % size; // 0 = indirizzo di rete, l'ultimo = broadcast
  if (position > 0 && position < size - 1) Object.assign(f, { ip, prefix: Number(prefix) });
}

// ---------------------------------------------------------------- Cavi e porte
const isFibre = (node: LanNode, port: string) => node.type === "internet" || port === "wan";
const cableFits = (material: string, fibre: boolean) => (fibre ? material === "fibra" : material.startsWith("cat6"));

function wire(net: Net, links: LanLink[]): void {
  for (const { from, to, material } of links) {
    const a = net.ends.get(from), b = net.ends.get(to);
    if (!a || !b || from === to || net.cabled.has(from) || net.cabled.has(to)) continue; // una porta, un cavo solo
    net.cabled.add(from).add(to);
    const fibre = isFibre(a.node, a.port);
    if (fibre !== isFibre(b.node, b.port) || !cableFits(material, fibre)) continue;
    net.peers.set(from, to).set(to, from);
  }
}

// ---------------------------------------------------------------- Rete locale: switch e VLAN
/** Etichette con cui una porta di switch manda sul cavo una VLAN. Nel trunk la VLAN 1 viaggia anche senza etichetta. */
const tagsOut = (setting: string, vlan: string): string[] =>
  setting === "trunk" ? (vlan === "1" ? ["", "1"] : [vlan]) : setting === vlan ? [""] : [];
/** VLAN in cui una porta di switch mette quello che riceve; undefined = lo scarta. */
const vlanIn = (setting: string, tags: string[]): string | undefined =>
  setting === "trunk" ? tags[0] || "1" : isVlan(setting) && tags.includes("") ? setting : undefined;

/** Porte con indirizzo nella stessa rete locale, senza quella di partenza. */
function neighbours(net: Net, start: Iface): Iface[] {
  const found = new Set<Iface>(), seen = new Set<string>();
  const queue = start.tag === null ? [] : [{ ref: refOf(start), tags: [start.tag] }];
  for (const { ref, tags } of queue) { // la coda si allunga mentre la si scorre
    const end = net.ends.get(net.peers.get(ref) ?? "");
    if (!end) continue;
    const { node, port } = end;
    const f = net.ifaces.get(`${node.id}.${port}`);
    if (f && f !== start && f.tag !== null && tags.includes(f.tag)) found.add(f);
    if (node.type !== "switch") continue;
    const setting = (p: string) => net.value(node, `vlan.${p}`) || "1";
    const vlan = vlanIn(setting(port), tags);
    if (vlan === undefined || seen.has(`${node.id} ${vlan}`)) continue; // già visto: un anello non crea problemi (STP)
    seen.add(`${node.id} ${vlan}`);
    for (const t of node.terminals) queue.push({ ref: `${node.id}.${t.id}`, tags: tagsOut(setting(t.id), vlan) });
  }
  return [...found];
}

// ---------------------------------------------------------------- Indirizzi
function addIfaces(net: Net, node: LanNode): void {
  if (node.type === "switch" || node.type === "internet") return;
  for (const { id: port } of node.terminals.filter((t) => t.id !== "wan")) {
    const router = isRouter(node);
    const own = (name: string) => net.value(node, router ? `${name}.${port}` : name);
    const tag = router ? own("vlan") : "";
    const f: Iface = {
      node, port, tag: tag === "" || isVlan(tag) ? tag : null, up: net.peers.has(`${node.id}.${port}`),
      ip: null, prefix: 0, gateway: router ? null : parseIp(own("gateway")), clash: false,
    };
    if (router || own("mode") === "static") setAddress(f, parseIp(own("ip")), own("prefix"));
    // come sui router veri: due LAN dello stesso router non possono avere reti sovrapposte, vale la prima
    if (router && ifacesOf(net, node).some((x) => overlap(x, f))) f.ip = null;
    net.ifaces.set(refOf(f), f);
  }
}

/** Chi è in automatico prende dal primo DHCP della sua rete locale un indirizzo che lì nessuno usa. */
function lease(net: Net, f: Iface): void {
  const near = neighbours(net, f);
  const server = near.find((x) => isRouter(x.node) && x.ip !== null && net.value(x.node, `dhcp.${x.port}`) === "si");
  if (!server) return;
  const size = sizeOf(server.prefix), first = server.ip! - (server.ip! % size) + 1;
  const used = new Set(near.map((x) => x.ip));
  let ip = first;
  while (used.has(ip)) ip++;
  if (ip < first + size - 2) Object.assign(f, { ip, prefix: server.prefix, gateway: server.ip });
}

function buildNet(nodes: LanNode[], links: LanLink[], config: LanConfig): Net {
  const value = (node: LanNode, id: string) => {
    const field = node.fields?.find((x) => x.id === id);
    const changed = Object.hasOwn(config, node.id) ? config[node.id] : undefined;
    return field && !field.locked && changed && Object.hasOwn(changed, id) ? String(changed[id]) : field?.value ?? "";
  };
  const ends: Net["ends"] = new Map(nodes.flatMap((node) => node.terminals.map((t) => [`${node.id}.${t.id}`, { node, port: t.id }] as const)));
  const net: Net = { peers: new Map(), cabled: new Set(), ends, ifaces: new Map(), value };
  wire(net, links);
  nodes.forEach((n) => addIfaces(net, n));
  const all = [...net.ifaces.values()];
  all.filter((f) => !isRouter(f.node) && value(f.node, "mode") === "dhcp").forEach((f) => lease(net, f));
  for (const f of all) f.clash = f.ip !== null && neighbours(net, f).some((x) => x.ip === f.ip);
  return net;
}

// ---------------------------------------------------------------- Instradamento
const ifacesOf = (net: Net, node: LanNode) => [...net.ifaces.values()].filter((f) => f.node === node);
const usable = (f: Iface) => f.up && f.ip !== null && !f.clash;
/** Chi risponde a un indirizzo nella rete locale di questa porta. */
const resolve = (net: Net, f: Iface, ip: number) => neighbours(net, f).find((x) => usable(x) && x.ip === ip);
/** Porta del router verso un indirizzo: vince la sottorete più piccola. */
const routeOf = (net: Net, router: LanNode, ip: number): Iface | undefined =>
  ifacesOf(net, router).filter((f) => usable(f) && inSubnet(f, ip)).sort((a, b) => b.prefix - a.prefix)[0];

/** Un pacchetto nel router. input null = lo manda il router stesso; flows = firewall che hanno visto passare la richiesta. */
function forward(net: Net, router: LanNode, input: Iface | null, dst: number | "internet", flows: Set<LanNode>, reply: boolean): Arrival | PingReason {
  const line = net.ends.get(net.peers.get(`${router.id}.wan`) ?? "")?.node;
  if (dst === "internet") return line?.type === "internet" ? { node: line, nat: router } : "unreachable";
  if (ifacesOf(net, router).some((f) => usable(f) && f.ip === dst)) return { node: router };
  const output = routeOf(net, router, dst);
  if (!output) return line ? "timeout" : "unreachable"; // fuori dalle sue reti va su internet, e lì si perde
  if (router.type === "firewall" && input && input !== output) {
    if (reply ? !flows.has(router) : net.value(router, `rule.${input.port}.${output.port}`) !== "consenti") return "timeout";
    flows.add(router);
  }
  const target = resolve(net, output, dst);
  return target ? { node: target.node } : "unreachable";
}

/** Un pacchetto, solo andata, da un apparato a un indirizzo. */
function send(net: Net, origin: LanNode, dst: number | "internet", flows: Set<LanNode>, reply: boolean): Arrival | PingReason {
  if (isRouter(origin)) return forward(net, origin, null, dst, flows, reply);
  const f = ifacesOf(net, origin).find(usable);
  if (!f) return "unreachable";
  if (dst !== "internet" && inSubnet(f, dst)) {
    const target = resolve(net, f, dst);
    return target ? { node: target.node } : "unreachable";
  }
  const gateway = f.gateway !== null && inSubnet(f, f.gateway) ? resolve(net, f, f.gateway) : undefined;
  if (!gateway) return "unreachable";
  return isRouter(gateway.node) ? forward(net, gateway.node, gateway, dst, flows, reply) : "timeout"; // un computer non inoltra
}

/** Andata e ritorno: se la risposta si perde chi fa il ping vede solo il tempo scaduto. */
function roundTrip(net: Net, src: LanNode, dst: LanNode, address: number | "internet"): PingResult {
  const flows = new Set<LanNode>();
  const there = send(net, src, address, flows, false);
  if (typeof there === "string") return fail(there);
  if (there.node !== dst) return fail("unreachable"); // lo stesso indirizzo, ma in un'altra rete locale
  if (there.nat === src) return OK;
  const source = isRouter(src) ? routeOf(net, src, address as number)?.ip : ifacesOf(net, src).find(usable)?.ip;
  if (source == null) return fail("timeout");
  const back = there.nat ? forward(net, there.nat, null, source, flows, true) : send(net, dst, source, flows, true);
  return typeof back !== "string" && back.node === src ? OK : fail("timeout");
}

/** Perché un apparato non può nemmeno partire: cavo, porta, indirizzo. */
function sourceProblem(net: Net, src: LanNode): PingReason | null {
  const ports = src.terminals.map((t) => `${src.id}.${t.id}`);
  if (!ports.some((p) => net.cabled.has(p))) return "cable";
  if (!ports.some((p) => net.peers.has(p))) return "port-down";
  if (src.type === "internet") return "timeout"; // da fuori non si entra: il router non apre porte
  const ifaces = ifacesOf(net, src);
  if (ifaces.some(usable)) return null;
  return ifaces.some((f) => f.clash) ? "duplicate" : "no-address";
}

/** from, to: id di due nodi. Vale andata e ritorno. */
export function ping(nodes: LanNode[], links: LanLink[], config: LanConfig, from: string, to: string): PingResult {
  const src = nodes.find((n) => n.id === from), dst = nodes.find((n) => n.id === to);
  if (!src || !dst) return fail("unreachable");
  const net = buildNet(nodes, links, config);
  const toInternet = dst.type === "internet";
  const problem = sourceProblem(net, src);
  // un router senza LAN ha comunque l'indirizzo della linea
  if (problem && !(toInternet && isRouter(src) && net.peers.has(`${src.id}.wan`))) return fail(problem);
  if (src === dst) return OK;
  if (toInternet) return roundTrip(net, src, dst, "internet");
  const targets = ifacesOf(net, dst).filter((f) => f.ip !== null);
  if (targets.length === 0) return fail("unreachable");
  if (targets.every((f) => f.clash)) return fail("duplicate");
  const results = targets.map((f) => roundTrip(net, src, dst, f.ip!));
  return results.find((r) => r.ok) ?? results[0];
}
