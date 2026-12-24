// Controllo della risposta di una rete informatica: prima il formato, poi la simulazione di richieste e regole.
import type { LanSolution, NetworkConfig, NetworkData, NetworkField, NetworkLink, NetworkNode, NetworkRule } from "../types.js";
import { isFieldValue, ping } from "./lan.js";

const MAX_VALUE = 20;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isValue = (f: NetworkField, v: string) => (f.kind === "choice" ? !!f.options?.some((o) => o.id === v) : isFieldValue(f.kind, v));

/** Solo nodi, campi e valori che esistono. Scorre le chiavi proprie: anche "__proto__" conta come un nome sconosciuto. */
export function isLanConfig(nodes: NetworkNode[], config: unknown): config is NetworkConfig {
  if (!isRecord(config) || Object.keys(config).length > nodes.length) return false;
  return Object.entries(config).every(([id, values]) => {
    const fields = nodes.find((n) => n.id === id)?.fields;
    if (!fields || !isRecord(values) || Object.keys(values).length > fields.length) return false;
    return Object.entries(values).every(([key, v]) => {
      const f = fields.find((x) => x.id === key);
      return !!f && typeof v === "string" && v.length <= MAX_VALUE && isValue(f, v) && (!f.locked || v === f.value);
    });
  });
}

/** Una porta tiene un cavo solo. */
export const onePlugEach = (links: NetworkLink[]): boolean => new Set(links.flatMap((l) => [l.from, l.to])).size === links.length * 2;

function followsRule(rule: NetworkRule, nodes: NetworkNode[], links: NetworkLink[], config: NetworkConfig): boolean {
  if (rule.kind === "links") return links.length <= rule.max;
  if (rule.kind === "static") return (config[rule.node]?.mode ?? nodes.find((n) => n.id === rule.node)?.fields?.find((f) => f.id === "mode")?.value) === "static";
  const typeOf = (ref: string) => nodes.find((n) => n.id === ref.split(".")[0])?.type;
  const joins = (l: NetworkLink, a: string, b: string) => typeOf(l.from) === a && typeOf(l.to) === b;
  return links.every((l) => l.material === rule.material || !(joins(l, rule.from, rule.to) || joins(l, rule.to, rule.from)));
}

/** true se la rete fa tutto quello che il testo chiede (formato già controllato). */
export const checkLan = ({ nodes, tests = [] }: NetworkData, { rules }: Pick<LanSolution, "rules">, links: NetworkLink[], config: NetworkConfig): boolean =>
  rules.every((r) => followsRule(r, nodes, links, config)) && tests.every((t) => ping(nodes, links, config, t.from, t.to).ok === t.ok);
