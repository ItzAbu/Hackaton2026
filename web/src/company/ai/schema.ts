// Structured Outputs (docs/proposte/ia-stanze.md): il fornitore garantisce campi, tipi e valori ammessi. Lunghezze e senso li controlla parse.ts.
// In strict tutti i campi sono obbligatori e il modello li scrive in quest'ordine: "check" viene prima della risposta giusta.
import { SKILL_LABEL } from "../format";
import { KINDS, METER_UNITS, toKind } from "../room-editor/draft";
import type { Activity, ActivityKind, RoomEnvironment } from "../room-editor/types";

const text = { type: "string" };
const texts = { type: "array", items: text };
const oneOf = (values: string[]) => ({ type: "string", enum: values });
const object = (properties: Record<string, object>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });

export const envKinds = (e: RoomEnvironment): ActivityKind[] =>
  (Object.keys(KINDS) as ActivityKind[]).filter((k) => k !== "network" && e.points.some((p) => p.props.some((x) => x.kinds.includes(k))));

function answer(kind: ActivityKind): Record<string, object> {
  const empty = toKind(kind);
  if ("pairs" in empty) return { check: text, pairs: { type: "array", items: object({ left: text, right: text }) } };
  if ("options" in empty) return { options: texts, check: text, correct: text };
  if ("steps" in empty) return { check: text, steps: texts };
  return { check: text, value: { type: "number" }, tolerance: { type: "number" }, unit: kind === "multimeter" ? oneOf(METER_UNITS) : text };
}

const activity = (kinds: ActivityKind[]) => object({
  kind: oneOf(kinds), title: text, prompt: text, skill: oneOf(Object.keys(SKILL_LABEL)), level: { type: "integer", enum: [1, 2, 3, 4, 5] },
  ...answer(kinds[0]), hints: texts,
});

const format = <T extends object>(name: string, schema: T) => ({ type: "json_schema", json_schema: { name, strict: true, schema } });

export function roomFormat(environments: RoomEnvironment[]) {
  // Tipi con la stessa risposta insieme: meno alternative, schema più corto
  const forms = new Map<string, ActivityKind[]>();
  for (const kind of new Set(environments.flatMap(envKinds))) {
    const form = JSON.stringify(answer(kind));
    forms.set(form, [...(forms.get(form) ?? []), kind]);
  }
  return format("room", object({
    title: text, environment: oneOf(environments.map((e) => e.id)),
    activities: { type: "array", items: { anyOf: [...forms.values()].map(activity) } },
  }));
}
export const activityFormat = (a: Activity) => format("activity", activity([a.kind]));
export const HINTS_FORMAT = format("hints", object({ hints: texts }));
