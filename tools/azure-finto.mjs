// Regole di Azure OpenAI per i modelli che ragionano e per lo schema strict (docs/proposte/ia-stanze.md). Solo per test e prove, nessuna chiamata vera.
const FORBIDDEN = ["minLength", "maxLength", "pattern", "format", "minimum", "maximum", "multipleOf", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "patternProperties", "allOf", "oneOf", "not", "if", "then", "else"];
/** Rifiutati dai modelli che ragionano */
const NOT_ALLOWED = ["max_tokens", "temperature", "top_p", "presence_penalty", "frequency_penalty", "logprobs", "logit_bias"];

/** Perché Azure rifiuterebbe questo schema. Elenchi e oggetti contano entrambi come livelli: è la lettura più severa. */
export function strictProblems(root) {
  const problems = [];
  let properties = 0, enums = 0;
  const visit = (node, level, path) => {
    for (const word of FORBIDDEN) if (word in node) problems.push(`${path}: ${word} non ammesso`);
    if (level > 5) problems.push(`${path}: oltre 5 livelli`);
    enums += node.enum?.length ?? 0;
    node.anyOf?.forEach((n, i) => visit(n, level, `${path}|${i}`));
    if (node.items) visit(node.items, level + (node.items.type === "object" || node.items.type === "array" || node.items.anyOf ? 1 : 0), `${path}[]`);
    if (node.type !== "object") return;
    const names = Object.keys(node.properties ?? {});
    properties += names.length;
    if (node.additionalProperties !== false) problems.push(`${path}: serve additionalProperties false`);
    if (names.join() !== (node.required ?? []).join()) problems.push(`${path}: tutti i campi vanno in required`);
    for (const name of names) {
      const child = node.properties[name];
      visit(child, level + (child.type === "object" || child.type === "array" ? 1 : 0), `${path}.${name}`);
    }
  };
  if (root.type !== "object" || root.anyOf) problems.push("la radice deve essere un oggetto, non anyOf");
  visit(root, 1, "$");
  if (properties > 100) problems.push(`${properties} proprietà, al massimo 100`);
  if (enums > 500) problems.push(`${enums} valori enum, al massimo 500`);
  return problems;
}

/** Stato e motivo con cui Azure rifiuterebbe la richiesta; undefined se la accetta. */
export function azureRefusal(headers, body) {
  if (!headers["api-key"]) return { status: 401, reason: "manca api-key" };
  const bad = NOT_ALLOWED.find((name) => name in body);
  if (bad) return { status: 400, reason: `${bad} non ammesso` };
  const format = body.response_format;
  if (!format) return undefined;
  if (body.tools?.length && body.parallel_tool_calls !== false) return { status: 400, reason: "serve parallel_tool_calls false" };
  const problems = format.json_schema?.strict ? strictProblems(format.json_schema.schema) : ["manca strict"];
  return problems.length ? { status: 400, reason: problems.join("; ") } : undefined;
}
