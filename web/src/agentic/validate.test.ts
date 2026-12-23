import { describe, expect, it } from "vitest";
import { validateArgs, validateNetwork } from "./validate";

const good = () => ({
  tools: [
    { name: "guide", instructions: "x", tools: ["helper", "advisor", "/other", "https://a.example/net", { url: "/mcp", tools: ["t"] }] },
    { name: "helper", function: { parameters: { type: "object" } } },
  ],
  link_slots: { advisor: { callers: ["guide"] } },
});

describe("validateNetwork", () => {
  it("accetta una rete valida", () => expect(validateNetwork(good(), "guide")).toEqual([]));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- la rete di prova si rompe in modi che i tipi vietano
  it.each<[string, (d: any) => unknown, RegExp]>([
    ["non oggetto", () => [], /JSON object/],
    ["tools mancante", () => ({}), /non-empty array/],
    ["tools vuoto", () => ({ tools: [] }), /non-empty array/],
    ["nome vuoto", (d) => (d.tools.push({ name: "" }), d), /non-empty "name"/],
    ["nome doppio", (d) => (d.tools.push({ name: "helper" }), d), /duplicate/],
    ["agente null", (d) => (d.tools.push(null), d), /non-empty "name"/],
    ["instructions", (d) => ((d.tools[0].instructions = 1), d), /instructions/],
    ["schema non oggetto", (d) => ((d.tools[1].function.parameters = { type: "string" }), d), /parameters/],
    ["riferimento mancante", (d) => (d.tools[0].tools.push("ghost"), d), /unknown tool "ghost"/],
    ["MCP senza url", (d) => (d.tools[0].tools.push({}), d), /url/],
    ["MCP url non web", (d) => (d.tools[0].tools.push({ url: "javascript:1" }), d), /url/],
    ["MCP tools", (d) => (d.tools[0].tools.push({ url: "/m", tools: [1] }), d), /array of strings/],
    ["front man chiamato", (d) => ((d.tools[1].tools = ["guide"]), d), /front man/],
    ["caller ignoto", (d) => ((d.link_slots.advisor.callers = ["ghost"]), d), /unknown caller/],
    ["class", (d) => ((d.tools[1].class = "x.Y"), d), /helper: executable/],
    ["toolbox", (d) => ((d.tools[1].toolbox = "t"), d), /executable/],
    ["codice nella rete", (d) => ((d.code = "1"), d), /network: executable/],
  ])("rifiuta: %s", (_, change, message) => {
    expect(validateNetwork(change(good()), "guide").join("\n")).toMatch(message);
  });

  it("front man assente", () => expect(validateNetwork(good(), "nobody").join()).toMatch(/not found/));
});

describe("validateArgs", () => {
  const schema = {
    type: "object" as const,
    required: ["role", "roomIds"],
    additionalProperties: false,
    properties: {
      role: { type: "string" as const, enum: ["a", "b"] },
      roomIds: { type: "array" as const, minItems: 1, maxItems: 2, items: { type: "string" as const, minLength: 2, maxLength: 3 } },
      level: { type: "integer" as const, minimum: 1, maximum: 5 },
      n: { type: "number" as const },
      flag: { type: "boolean" as const },
      none: { type: "null" as const },
    },
  };

  it("accetta argomenti validi", () => {
    expect(validateArgs(schema, { role: "a", roomIds: ["r1"], level: 2, n: 1.5, flag: false, none: null })).toEqual([]);
  });

  it("indica il percorso di ogni errore", () => {
    expect(validateArgs(schema, { role: "c", roomIds: [1, "x", "long"], level: 1.5, n: "1", flag: 0, none: 0, extra: 1 })).toEqual([
      'role: must be one of ["a","b"]',
      "roomIds: more than 2 items",
      "roomIds[0]: expected string",
      "roomIds[1]: shorter than 2",
      "roomIds[2]: longer than 3",
      "level: expected integer",
      "n: expected number",
      "flag: expected boolean",
      "none: expected null",
      "extra: not allowed",
    ]);
    expect(validateArgs(schema, { level: 9 })).toEqual(["role: required", "roomIds: required", "level: must be <= 5"]);
    expect(validateArgs(schema, [])).toEqual(["arguments: expected object"]);
  });

  it("non si fida delle chiavi ereditate", () => {
    expect(validateArgs(schema, JSON.parse('{"role":"a","roomIds":["r1"],"constructor":1}'))).toEqual(["constructor: not allowed"]);
    expect(validateArgs({ type: "object", required: ["toString"] }, {})).toEqual(["toString: required"]);
  });
});
