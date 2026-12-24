import { expect, it } from "vitest";
import type { NetworkField, NetworkNode } from "../../../types/api";
import { addressLines, badNodes, fieldError, maskOf, networkAnswer, setField, shownFields } from "./config";
import { linkError } from "./links";

const f = (id: string, kind: NetworkField["kind"], value = ""): NetworkField => ({ id, label: id, kind, value });
const node = (id: string, type: string, ports: string[], fields: NetworkField[]): NetworkNode =>
  ({ id, type, label: id, x: 0, y: 0, w: 1, h: 1, terminals: ports.map((p) => ({ id: p, label: p.toUpperCase(), x: 0, y: 0 })), fields });
const pc = node("pc", "pc", ["lan"], [f("mode", "choice", "static"), f("ip", "ip"), f("prefix", "prefix", "24"), f("gateway", "ip")]);
const router = node("r", "router", ["lan1", "lan2"], [f("ip.lan1", "ip"), f("prefix.lan1", "prefix", "24"), f("ip.lan2", "ip"), f("prefix.lan2", "prefix", "24")]);
const data = { system: "lan" as const, nodes: [pc, router], materials: [] };
const [mode, ip] = pc.fields!;
const link = (from: string, to: string) => ({ from, to, material: "cat6" });
const links = [link("pc.lan", "r.lan1")];

it("in rete una porta tiene un cavo solo, a un morsetto se ne attaccano altri", () => {
  for (const other of [link("r.lan1", "s.1"), link("s.1", "pc.lan")]) {
    expect(linkError("lan", links, other)).toBe("Questa porta è già occupata.");
    expect(linkError("electric", links, other)).toBeNull();
  }
  expect(linkError("lan", links, link("r.lan2", "s.1"))).toBeNull();
});

it("un campo riportato al valore di partenza non parte con la risposta", () => {
  const one = setField({}, pc, ip, "10.0.0.2");
  expect(networkAnswer(data, links, one)).toEqual({ links, config: { pc: { ip: "10.0.0.2" } } });
  expect(setField(one, pc, ip, "")).toEqual({});
  expect(networkAnswer(data, links, {})).toEqual({ links });
  expect(networkAnswer(data, [], one)).toBeNull();
});

it("con il DHCP indirizzo, maschera e gateway spariscono dalla scheda e dalla risposta", () => {
  const wrong = setField({}, pc, ip, "10.0.0"), dhcp = setField(wrong, pc, mode, "dhcp");
  expect(badNodes(data, wrong)).toEqual([pc]);
  expect(networkAnswer(data, links, wrong)).toBeNull();
  expect(shownFields(pc, dhcp).map((x) => x.id)).toEqual(["mode"]);
  expect(networkAnswer(data, links, dhcp)).toEqual({ links, config: { pc: { mode: "dhcp" } } });
  expect(addressLines(pc, dhcp)).toEqual(["Da DHCP"]);
});

it("si controlla come è scritto un valore, non se è giusto", () => {
  for (const ok of ["", "192.168.1.10", "0.0.0.0", "255.255.255.255"]) expect(fieldError(ip, ok)).toBeNull();
  for (const no of ["192.168.1", "192.168.1.256", "192.168.01.1", "a.b.c.d"]) expect(fieldError(ip, no)).toMatch(/192\.168\.1\.10/);
  const vlan = f("vlan.1", "vlan", "1");
  for (const ok of ["1", "4094", "trunk"]) expect(fieldError(vlan, ok)).toBeNull();
  for (const no of ["0", "4095", "tronco"]) expect(fieldError(vlan, no)).toMatch(/4094/);
});

it("maschere e indirizzi si leggono come li scrive un tecnico", () => {
  expect([8, 24, 26, 30].map(maskOf)).toEqual(["255.0.0.0", "255.255.255.0", "255.255.255.192", "255.255.255.252"]);
  expect(addressLines(pc, {})).toEqual([]);
  expect(addressLines(router, setField({}, router, router.fields![2], "10.0.0.1"))).toEqual(["LAN2: 10.0.0.1/24"]);
});
