// Configurazione degli apparati di rete: valori, formato e risposta. Se un valore è quello giusto lo sa solo il server.
import type { Answer, NetworkConfig, NetworkData, NetworkField, NetworkLink, NetworkMounted, NetworkNode } from "../../../types/api";
import { isFieldValue, type PingReason, type PingResult } from "./lan";
import { tr, trKey } from "../../text";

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

const PREFIXES = Array.from({ length: 23 }, (_, i) => String(i + 8));

/** Scelte di un campo a elenco; undefined = si scrive. */
export function choices({ kind, options, value }: NetworkField): { id: string; label: string }[] | undefined {
  if (kind === "choice") return options ?? [];
  if (kind !== "prefix") return undefined;
  const all = value && !PREFIXES.includes(value) ? [value, ...PREFIXES] : PREFIXES;
  return [...(value ? [] : [{ id: "", label: tr("- scegli -") }]), ...all.map((id) => ({ id, label: `/${id} ${maskOf(+id)}` }))];
}

/** Testo scritto in un campo: le tastiere numeriche italiane del telefono hanno la virgola al posto del punto. */
export const cleanValue = (text: string): string => text.replace(/\s/g, "").replace(/,/g, ".").toLowerCase();

/** Il sintomo come lo vede un tecnico, mai che cosa correggere. sent: i pacchetti sono partiti. */
const SYMPTOM: Record<PingReason, { text: string; sent?: true }> = {
  cable: { text: trKey("cavo di rete scollegato") },
  "port-down": { text: trKey("la porta è spenta, nessun segnale sul cavo") },
  "no-address": { text: trKey("nessun indirizzo IP") },
  duplicate: { text: trKey("conflitto di indirizzi IP nella rete") },
  unreachable: { text: trKey("host di destinazione non raggiungibile"), sent: true },
  timeout: { text: trKey("richiesta scaduta"), sent: true },
};

export const outcome = ({ reason }: PingResult): string => (reason ? tr("non risponde, {0}", tr(SYMPTOM[reason].text)) : tr("risponde"));

/** Le righe del terminale dopo il comando ping verso `to` (nome dell'apparato). */
export function pingLines(to: string, { reason }: PingResult): string[] {
  if (!reason) return [tr("Risposta da {0}", to), tr("Pacchetti: 4 inviati, {0} ricevuti", 4)];
  const { sent } = SYMPTOM[reason], text = tr(SYMPTOM[reason].text);
  return sent ? [`${text[0].toUpperCase()}${text.slice(1)}`, tr("Pacchetti: 4 inviati, {0} ricevuti", 0)] : [tr("Ping non partito: {0}", text)];
}

/** Da dove si può fare un ping e verso dove. */
export function pingEnds(data: NetworkData): { hosts: NetworkNode[]; targets: NetworkNode[] } {
  const hosts = data.nodes.filter((n) => addressFields(n).length);
  return { hosts, targets: [...hosts, ...data.nodes.filter((n) => n.type === "internet")] };
}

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
