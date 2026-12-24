// Apparati e cavi delle lezioni di rete: copia essenziale di server/src/rooms/network/parts.ts (lan-explain.test.ts li confronta), con l'inglese.
import type { Lang } from "../lang";
import type { NetworkData, NetworkField, NetworkMaterial, NetworkNode, NetworkTerminal } from "../types/api";

type Say = (it: string, en: string) => string;
export const sayIn = (lang: Lang): Say => (it, en) => (lang === "it" ? it : en);

const LANS = [1, 2, 3];
const CELLS = [1.75, 0.95].flatMap((y) => [-1.15, -0.38, 0.38, 1.15].map((x) => ({ x, y })));
const t = (id: string, x: number, y: number, label: string): NetworkTerminal => ({ id, label, x, y });
const pick = (id: string, label: string, value: string, options: [string, string][]): NetworkField =>
  ({ id, label, kind: "choice", options: options.map(([o, text]) => ({ id: o, label: text })), value });

type Part = Pick<NetworkNode, "w" | "h" | "terminals" | "fields"> & { label: string };
const host = (say: Say, label: string, mode: "dhcp" | "static"): Part => ({
  label, w: 0.44, h: 0.5, terminals: [t("lan", 0, -0.17, say("Porta di rete", "Network port"))],
  fields: [
    pick("mode", say("Indirizzo", "Address mode"), mode, [["dhcp", say("Automatico (DHCP)", "Automatic (DHCP)")], ["static", say("Fisso", "Static")]]),
    { id: "ip", label: say("Indirizzo IP", "IP address"), kind: "ip", value: "" },
    { id: "prefix", label: say("Maschera", "Subnet mask"), kind: "prefix", value: "" },
    { id: "gateway", label: "Gateway", kind: "ip", value: "" },
  ],
});
const PARTS: Record<"internet" | "router" | "switch" | "pc" | "stampante" | "server", (say: Say) => Part> = {
  internet: (say) => ({ label: say("Arrivo fibra", "Fibre inlet"), w: 0.34, h: 0.34, terminals: [t("out", 0, -0.08, say("Uscita fibra", "Fibre output"))] }),
  router: (say) => ({
    label: "Router", w: 0.58, h: 0.36, terminals: [t("wan", -0.21, -0.06, "WAN"), ...LANS.map((n) => t(`lan${n}`, -0.21 + n * 0.14, -0.06, `LAN ${n}`))],
    fields: LANS.flatMap((n): NetworkField[] => [
      { id: `ip.lan${n}`, label: `LAN ${n}: ${say("indirizzo IP", "IP address")}`, kind: "ip", value: "" },
      { id: `prefix.lan${n}`, label: `LAN ${n}: ${say("maschera", "subnet mask")}`, kind: "prefix", value: "" },
      pick(`dhcp.lan${n}`, `LAN ${n}: ${say("server DHCP", "DHCP server")}`, "no", [["si", say("Attivo", "On")], ["no", say("Spento", "Off")]]),
      { id: `vlan.lan${n}`, label: `LAN ${n}: ${say("VLAN (vuoto = senza etichetta)", "VLAN (blank = untagged)")}`, kind: "vlan", value: "" },
    ]),
  }),
  switch: (say) => {
    const ports = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => t(String(n), -0.21 + ((n - 1) % 4) * 0.14, n < 5 ? 0 : -0.15, say(`Porta ${n}`, `Port ${n}`)));
    return { label: "Switch", w: 0.58, h: 0.44, terminals: ports, fields: ports.map(({ id, label }) => ({ id: `vlan.${id}`, label: `${label}: VLAN`, kind: "vlan", value: "1" })) };
  },
  pc: (say) => host(say, "Computer", "dhcp"),
  stampante: (say) => host(say, say("Stampante", "Printer"), "dhcp"),
  server: (say) => host(say, "Server", "static"),
};

/** Tipo, posto sulla parete (0-3 in alto, 4-7 in basso), nome, valori di partenza, valori già a posto che non si cambiano. */
export type LanSpec = [type: keyof typeof PARTS, cell: number, label?: string, start?: Record<string, string>, locked?: Record<string, string> | "all"];

function lanNode(say: Say, id: string, [type, cell, label, start = {}, locked = {}]: LanSpec): NetworkNode {
  const { fields, ...part } = PARTS[type](say);
  const fix = (f: NetworkField): NetworkField => {
    const value = (locked !== "all" && locked[f.id]) || start[f.id] || f.value;
    return { ...f, value, ...((locked === "all" || f.id in locked) && { locked: true as const }) };
  };
  return { id, type, ...part, label: label ?? part.label, ...CELLS[cell], ...(fields && { fields: fields.map(fix) }) };
}

const material = (id: string, label: string, color: string, size: number): NetworkMaterial => ({ id, label, color, size });
const cables = (say: Say): NetworkMaterial[] => [
  material("cat6", say("Cavo di rete Cat 6", "Cat 6 network cable"), "#9aa3ab", 0.018),
  material("fibra", say("Cavo in fibra ottica", "Fibre optic cable"), "#e07b28", 0.012),
  material("telefono", say("Cavo telefonico", "Telephone cable"), "#ece7d8", 0.014),
];

/** Rete di un esercizio. asks: chi deve raggiungere chi. */
export function lanData(lang: Lang, parts: Record<string, LanSpec>, asks: [from: string, to: string][]): NetworkData {
  const say = sayIn(lang), nodes = Object.entries(parts).map(([id, spec]) => lanNode(say, id, spec));
  const node = (id: string) => nodes.find((n) => n.id === id)!;
  const tests = asks.map(([from, to], i) => ({
    id: `t${i + 1}`, from, to, ok: true,
    label: node(to).type === "internet"
      ? say(`${node(from).label} va su internet`, `${node(from).label} reaches the internet`)
      : say(`${node(from).label} e ${node(to).label} si parlano`, `${node(from).label} and ${node(to).label} talk to each other`),
  }));
  return { system: "lan", nodes, materials: cables(say), tests };
}
