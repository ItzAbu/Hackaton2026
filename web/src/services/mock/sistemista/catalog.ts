// Gioco di PROVA del SISTEMISTA DI RETE (docs/proposte/rete-informatica.md): una stanza sola con una rete da costruire.
// Solo sviluppo, solo server finto: /play/demo-sistemista?mock. Contenuti e soluzioni definitivi stanno solo in server/.
import type { Answer, NetworkField, NetworkNode, NetworkTerminal } from "../../../types/api";
import { ping } from "../../../game/puzzles/network/lan";
import { door, slot } from "../elettricista/catalog";
import { mockSecrets, type CatalogPuzzle, type CatalogRoom } from "../mockCatalog";

// stesse porte e stessi campi di server/src/rooms/network/parts.ts
const t = (id: string, x: number, y: number, label = id): NetworkTerminal => ({ id, label, x, y });
const LANS = ["lan1", "lan2", "lan3"].map((id, i) => ({ id, label: `LAN ${i + 1}` }));
const yesNo = [{ id: "no", label: "Spento" }, { id: "si", label: "Attivo" }];

const router: NetworkNode = {
  id: "r", type: "router", label: "Router", x: -0.38, y: 1.75, w: 0.6, h: 0.4,
  terminals: [t("wan", -0.21, -0.06, "WAN"), ...LANS.map((l, i) => t(l.id, -0.07 + i * 0.14, -0.06, l.label))],
  fields: LANS.flatMap((l): NetworkField[] => [
    { id: `ip.${l.id}`, label: `${l.label}: indirizzo IP`, kind: "ip", value: "" },
    { id: `prefix.${l.id}`, label: `${l.label}: maschera`, kind: "prefix", value: "" },
    { id: `dhcp.${l.id}`, label: `${l.label}: server DHCP`, kind: "choice", options: yesNo, value: "no" },
    { id: `vlan.${l.id}`, label: `${l.label}: VLAN (vuoto = senza etichetta)`, kind: "vlan", value: "" },
  ]),
};
const PORTS = Array.from({ length: 8 }, (_, i) => String(i + 1));
const lanSwitch: NetworkNode = {
  id: "s", type: "switch", label: "Switch", x: 0.38, y: 1.75, w: 0.6, h: 0.4,
  terminals: PORTS.map((p, i) => t(p, (i % 4) * 0.14 - 0.21, i < 4 ? 0 : -0.15, `Porta ${p}`)),
  fields: PORTS.map((p) => ({ id: `vlan.${p}`, label: `Porta ${p}: VLAN`, kind: "vlan", value: "1" })),
};
const pc = (id: string, label: string, x: number, mode: string, address: [string, string, string], locked?: true): NetworkNode => ({
  id, type: "pc", label, x, y: 0.95, w: 0.4, h: 0.4, terminals: [t("lan", 0, -0.17, "Porta di rete")],
  fields: ([
    { id: "mode", label: "Indirizzo", kind: "choice", options: [{ id: "dhcp", label: "Automatico (DHCP)" }, { id: "static", label: "Fisso" }], value: mode },
    { id: "ip", label: "Indirizzo IP", kind: "ip", value: address[0] },
    { id: "prefix", label: "Maschera", kind: "prefix", value: address[1] },
    { id: "gateway", label: "Gateway", kind: "ip", value: address[2] },
  ] as NetworkField[]).map((f) => ({ ...f, ...(locked && { locked }) })),
});

const nodes: NetworkNode[] = [
  { id: "i", type: "internet", label: "Arrivo fibra", x: -1.15, y: 1.75, w: 0.3, h: 0.3, terminals: [t("out", 0, -0.08, "Uscita fibra")] },
  router, lanSwitch,
  pc("a", "PC amministrazione", -0.38, "static", ["192.168.1.10", "24", "192.168.1.1"], true),
  pc("b", "PC magazzino", 0.38, "dhcp", ["", "", ""]),
];
const tests = [
  { id: "t1", label: "I due computer si parlano", from: "a", to: "b", ok: true },
  { id: "t2", label: "Il PC amministrazione va su internet", from: "a", to: "i", ok: true },
  { id: "t3", label: "Il PC magazzino va su internet", from: "b", to: "i", ok: true },
];
const cable = (from: string, to: string, material = "cat6") => ({ from, to, material });
/** una rete giusta, per devSolve e per i test */
const solution: Answer = {
  links: [cable("i.out", "r.wan", "fibra"), cable("r.lan1", "s.1"), cable("s.2", "a.lan"), cable("s.3", "b.lan")],
  config: { r: { "ip.lan1": "192.168.1.1", "prefix.lan1": "24", "dhcp.lan1": "si" } },
};

const office: CatalogPuzzle = {
  id: "si-1-01", level: 1, skill: "reti", title: "La rete dell'ufficio",
  prompt: "L'ufficio ha due computer. Collega gli apparati e configurali: i computer devono parlarsi e andare su internet. Il PC amministrazione è già configurato con un indirizzo fisso, il PC magazzino prende l'indirizzo dal DHCP.",
  hintsAvailable: 2, hintsUsed: 0, solved: false, attempts: 0,
  type: "network",
  data: {
    system: "lan", nodes, tests,
    materials: [
      { id: "cat6", label: "Cavo di rete Cat 6", color: "#8d9297", size: 0.02 },
      { id: "fibra", label: "Cavo in fibra ottica", color: "#e6b81c", size: 0.012 },
      { id: "telefono", label: "Cavo telefonico", color: "#f2f2f2", size: 0.012 },
    ],
  },
};
mockSecrets[office.id] = {
  hints: ["Il gateway del PC amministrazione dice quale indirizzo si aspetta sul router.", "Il DHCP va attivato sulla porta LAN del router collegata allo switch."],
  solutionFor: () => solution,
  check: (a) => "links" in a && tests.every((x) => ping(nodes, a.links, a.config ?? {}, x.from, x.to).ok === x.ok),
};

export const sistemistaCatalog: CatalogRoom[] = [{
  id: "si-apprendista", level: 1, title: "Apprendista di rete", layout: "reception", role: "sistemista", timeLimitSec: 600, pick: 1,
  skills: ["reti"], pool: [office],
  props: [slot({ id: "armadio-rete", type: "install-wall", position: [2, 0, 3.83], rotationY: Math.PI, label: "Armadio di rete" }), door(8)],
}];
