// Configurazione degli apparati di rete: valori, formato e risposta. Se un valore è quello giusto lo sa solo il server.
import type { Answer, NetworkConfig, NetworkData, NetworkField, NetworkLink, NetworkMounted, NetworkNode } from "../../../types/api";
import { isFieldValue } from "./lan";
import { tr } from "../../text";

export const valueOf = (config: NetworkConfig, node: NetworkNode, field: NetworkField): string => config[node.id]?.[field.id] ?? field.value;

/** Scrive un campo. Il valore di partenza non si tiene: nella risposta vanno solo i campi cambiati. */
export function setField(config: NetworkConfig, node: NetworkNode, field: NetworkField, value: string): NetworkConfig {
  const mine = { ...config[node.id], [field.id]: value };
  if (value === field.value) delete mine[field.id];
  const next = { ...config, [node.id]: mine };
  if (Object.keys(mine).length === 0) delete next[node.id];
  return next;
}

const isDhcp = (node: NetworkNode, config: NetworkConfig) => !!node.fields?.some((f) => f.id === "mode" && valueOf(config, node, f) === "dhcp");

/** Campi da mostrare: con il DHCP indirizzo, maschera e gateway arrivano dalla rete. */
export function shownFields(node: NetworkNode, config: NetworkConfig): NetworkField[] {
  const fields = node.fields ?? [];
  return isDhcp(node, config) ? fields.filter((f) => !["ip", "prefix", "gateway"].includes(f.id)) : fields;
}

/** Che cosa non va nel modo di scrivere il valore; null = scritto bene, oppure vuoto. */
export function fieldError({ kind }: NetworkField, value: string): string | null {
  if (kind === "choice" || isFieldValue(kind, value)) return null;
  return kind === "vlan" ? tr("Un numero da 1 a 4094, o trunk") : tr("Scrivi un indirizzo come 192.168.1.10");
}

/** "255.255.255.0" per 24 */
export const maskOf = (prefix: number): string =>
  [0, 8, 16, 24].map((from) => 256 - 2 ** (8 - Math.max(0, Math.min(8, prefix - from)))).join(".");

/** Apparati con un campo scritto male. */
export const badNodes = (data: NetworkData, config: NetworkConfig): NetworkNode[] =>
  data.nodes.filter((n) => shownFields(n, config).some((f) => fieldError(f, valueOf(config, n, f))));

/** Indirizzi da leggere sullo schema, uno per interfaccia: solo quelli configurati. */
export function addressLines(node: NetworkNode, config: NetworkConfig): string[] {
  if (isDhcp(node, config)) return [tr("Da DHCP")];
  const ips = addressFields(node);
  return ips.flatMap((f) => {
    const ip = valueOf(config, node, f), port = f.id.slice(3); // "ip" oppure "ip.lan1"
    if (!ip || !isFieldValue("ip", ip)) return [];
    const mask = node.fields?.find((x) => x.id === (port ? `prefix.${port}` : "prefix")), prefix = mask && valueOf(config, node, mask);
    const name = ips.length > 1 ? `${node.terminals.find((t) => t.id === port)?.label ?? port}: ` : "";
    return [`${name}${ip}${prefix ? `/${prefix}` : ""}`];
  });
}
/** Campi con l'indirizzo dell'apparato, uno per interfaccia. Il gateway è l'indirizzo di un altro. */
export const addressFields = (node: NetworkNode): NetworkField[] => node.fields?.filter((f) => f.kind === "ip" && f.id !== "gateway") ?? [];

/** Risposta pronta per il server; null se non c'è ancora nulla da consegnare o un campo è scritto male. */
export function networkAnswer(data: NetworkData, links: NetworkLink[], config: NetworkConfig = {}, mounted: NetworkMounted = {}): Answer | null {
  if (!links.length || badNodes(data, config).length) return null;
  const changed = data.nodes.flatMap((n) => {
    const mine = shownFields(n, config).flatMap((f) => (config[n.id]?.[f.id] === undefined ? [] : [[f.id, config[n.id][f.id]]]));
    return mine.length ? [[n.id, Object.fromEntries(mine)]] : [];
  });
  return { links, ...(changed.length && { config: Object.fromEntries(changed) as NetworkConfig }), ...(data.mounts && { mounted }) };
}
