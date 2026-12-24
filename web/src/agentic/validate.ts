// Validazione delle reti pubblicate e degli argomenti degli strumenti. Sono dati di altri siti:
// tutto si controlla prima di chiamare il modello.
import { AgenticError, type JsonSchema } from "./types";

// "toolbox" non è codice: è il nome di uno strumento del loro sito (engine.ts)
const EXECUTABLE = ["class", "code", "module", "script"];
/** Azione di un sito nominata da un suo agente: questo prefisso più il nome */
export const WEBSITE = "website_";
/** Caratteri di una rete con i segnaposto sostituiti */
const MAX_EXPANDED = 1024 * 1024;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const isUrl = (ref: string) => {
  if (!/^(\/|https?:\/\/)./i.test(ref)) return false;
  try {
    new URL(ref, "http://base.invalid");
    return true;
  } catch {
    return false;
  }
};

/**
 * Sostituisce i segnaposto di `commondefs` con la regola del runtime ufficiale: un testo uguale a una chiave di
 * `replacement_values` diventa quel valore, "{nome}" diventa il testo di `replacement_strings`, un nome ignoto resta.
 * Un passaggio solo e un tetto: i segnaposto dentro i testi sostituiti non si espandono, la rete non può gonfiarsi.
 */
export function expandDefs(def: unknown): unknown {
  if (!isObject(def) || !isObject(def.commondefs)) return def;
  const { replacement_strings, replacement_values } = def.commondefs;
  const strings = isObject(replacement_strings) ? replacement_strings : {};
  const values = isObject(replacement_values) ? replacement_values : {};
  let left = MAX_EXPANDED;
  const spend = (text: string) => {
    left -= text.length;
    if (left < 0) throw new AgenticError("INVALID_NETWORK", "The network is too large once its placeholders are filled in");
    return text;
  };
  const expand = (text: string): unknown => {
    if (Object.hasOwn(values, text)) {
      spend(JSON.stringify(values[text]));
      return values[text];
    }
    return spend(text).replace(/\{([A-Za-z0-9_]+)\}/g, (token, key: string) => {
      const value = Object.hasOwn(strings, key) ? strings[key] : undefined;
      return typeof value === "string" ? spend(value) : token;
    });
  };
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return expand(value);
    if (Array.isArray(value)) return value.map(walk);
    // fromEntries: una chiave "__proto__" resta un campo come gli altri
    return isObject(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item)])) : value;
  };
  return walk({ ...def, commondefs: undefined });
}

/** Errori della rete; elenco vuoto = valida */
export function validateNetwork(def: unknown, frontMan: string): string[] {
  if (!isObject(def)) return ["network must be a JSON object"];
  const errors: string[] = [];
  const executable = (o: Record<string, unknown>, who: string) => {
    for (const key of EXECUTABLE) if (Object.hasOwn(o, key)) errors.push(`${who}: executable definitions ("${key}") are not allowed`);
  };
  executable(def, "network");
  const { tools, link_slots: slots = {} } = def;
  if (!Array.isArray(tools) || tools.length === 0) return [...errors, '"tools" must be a non-empty array'];
  if (!isObject(slots)) return [...errors, '"link_slots" must be an object'];

  const names = new Set<string>();
  for (const [i, agent] of tools.entries()) {
    if (!isObject(agent) || typeof agent.name !== "string" || !agent.name) errors.push(`tools[${i}]: agent needs a non-empty "name"`);
    else if (names.has(agent.name)) errors.push(`${agent.name}: duplicate agent name`);
    else names.add(agent.name);
  }

  for (const agent of tools) {
    if (!isObject(agent)) continue;
    const who = String(agent.name);
    executable(agent, who);
    if (agent.instructions !== undefined && typeof agent.instructions !== "string") errors.push(`${who}: "instructions" must be a string`);
    if (agent.function !== undefined) {
      const fn = agent.function;
      if (!isObject(fn)) errors.push(`${who}: "function" must be an object`);
      else if (fn.parameters !== undefined && (!isObject(fn.parameters) || fn.parameters.type !== "object"))
        errors.push(`${who}: "function.parameters" must be a schema of type "object"`);
    }
    if (agent.tools === undefined) continue;
    if (!Array.isArray(agent.tools)) {
      errors.push(`${who}: "tools" must be an array`);
      continue;
    }
    for (const ref of agent.tools as unknown[]) {
      if (typeof ref === "string") {
        if (ref === frontMan) errors.push(`${who}: cannot call the front man "${frontMan}"`);
        // Un'azione "website_..." non dichiarata non si offre (engine.ts): il resto della rete funziona
        else if (!names.has(ref) && !Object.hasOwn(slots, ref) && !isUrl(ref) && !ref.startsWith(WEBSITE)) errors.push(`${who}: unknown tool "${ref}"`);
      } else if (!isObject(ref) || typeof ref.url !== "string" || !isUrl(ref.url)) {
        errors.push(`${who}: tool reference needs an http(s) or "/" url`);
      } else if (ref.tools !== undefined && !(Array.isArray(ref.tools) && ref.tools.every((t) => typeof t === "string"))) {
        errors.push(`${who}: MCP "tools" must be an array of strings`);
      }
    }
  }

  if (!names.has(frontMan)) errors.push(`front man "${frontMan}" not found`);
  for (const [slot, value] of Object.entries(slots)) {
    // Slot scritto in un'altra forma: non si offre (engine.ts)
    if (isObject(value) && Array.isArray(value.callers)) for (const c of value.callers) if (!names.has(c as string)) errors.push(`link_slots.${slot}: unknown caller "${String(c)}"`);
  }
  return errors;
}

const TYPES: Record<string, (v: unknown) => boolean> = {
  object: isObject,
  string: (v) => typeof v === "string",
  integer: (v) => Number.isInteger(v),
  number: (v) => Number.isFinite(v),
  boolean: (v) => typeof v === "boolean",
  array: Array.isArray,
  null: (v) => v === null,
};

/** Errori tipici dei modelli piccoli: "30" dove serve un numero, null in un campo facoltativo */
export function coerceArgs(schema: JsonSchema, value: unknown): unknown {
  if (!isObject(schema as unknown)) return value;
  if ((schema.type === "number" || schema.type === "integer") && typeof value === "string")
    return /^\s*-?\d+(\.\d+)?\s*$/.test(value) ? Number(value) : value;
  if (Array.isArray(value)) return value.map((item) => coerceArgs(schema.items ?? {}, item));
  if (!isObject(value)) return value;
  const props = isObject(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required : [];
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, item]) => {
      if (!Object.hasOwn(props, key)) return [[key, item]];
      if (item === null && !required.includes(key) && props[key]?.type !== "null") return [];
      return [[key, coerceArgs(props[key], item)]];
    }),
  );
}

/** Errori degli argomenti rispetto allo schema; elenco vuoto = validi */
export function validateArgs(schema: JsonSchema, value: unknown): string[] {
  const errors: string[] = [];
  check(schema, value, "", errors);
  return errors;
}

// Lo schema può venire da un altro sito: ogni parola chiave si usa solo se ha la forma giusta
function check(s: JsonSchema, v: unknown, path: string, errors: string[]): void {
  if (!isObject(s as unknown)) return;
  const fail = (message: string) => errors.push(`${path || "arguments"}: ${message}`);
  if (typeof s.type === "string" && Object.hasOwn(TYPES, s.type) && !TYPES[s.type](v)) return void fail(`expected ${s.type}`);
  if (Array.isArray(s.enum) && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(v)))
    fail(`must be one of ${JSON.stringify(s.enum)}`);
  if (typeof v === "number") {
    if (v < (s.minimum ?? -Infinity)) fail(`must be >= ${s.minimum}`);
    if (v > (s.maximum ?? Infinity)) fail(`must be <= ${s.maximum}`);
  } else if (typeof v === "string") {
    if (v.length < (s.minLength ?? 0)) fail(`shorter than ${s.minLength}`);
    if (v.length > (s.maxLength ?? Infinity)) fail(`longer than ${s.maxLength}`);
  } else if (Array.isArray(v)) {
    if (v.length < (s.minItems ?? 0)) fail(`fewer than ${s.minItems} items`);
    if (v.length > (s.maxItems ?? Infinity)) fail(`more than ${s.maxItems} items`);
    if (s.items) v.forEach((item, i) => check(s.items!, item, `${path}[${i}]`, errors));
  } else if (isObject(v)) {
    const props = isObject(s.properties) ? s.properties : {};
    const at = (key: string) => (path ? `${path}.${key}` : key);
    for (const key of Array.isArray(s.required) ? s.required : [])
      if (!Object.hasOwn(v, key)) errors.push(`${at(key)}: required`);
    for (const [key, item] of Object.entries(v)) {
      if (Object.hasOwn(props, key)) check(props[key], item, at(key), errors);
      else if (s.additionalProperties === false) errors.push(`${at(key)}: not allowed`);
    }
  }
}
