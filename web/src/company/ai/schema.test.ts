import { expect, it } from "vitest";
// @ts-expect-error strumento senza tipi: regole di Azure, usate anche dai test del server
import { strictProblems } from "../../../../tools/azure-finto.mjs";
import { KINDS, toKind } from "../room-editor/draft";
import { ENVIRONMENTS } from "../room-editor/example";
import type { ActivityKind } from "../room-editor/types";
import { HINTS_FORMAT, activityFormat, envKinds, roomFormat } from "./schema";

const kinds = (Object.keys(KINDS) as ActivityKind[]).filter((k) => k !== "network");

it("gli schemi restano nei limiti di Azure e nel tetto del nostro server", () => {
  const formats = [roomFormat(ENVIRONMENTS), HINTS_FORMAT, ...kinds.map((k) => activityFormat(toKind(k)))];
  for (const { json_schema } of formats) {
    expect(strictProblems(json_schema.schema)).toEqual([]);
    expect(JSON.stringify(json_schema.schema).length).toBeLessThan(8 * 1024); // il server ne accetta 16
  }
});

it("lo schema offre tutti i tipi e gli ambienti del catalogo, mai gli impianti", () => {
  const { environment, activities } = roomFormat(ENVIRONMENTS).json_schema.schema.properties as never as { environment: { enum: string[] }; activities: { items: { anyOf: { properties: { kind: { enum: string[] } } }[] } } };
  expect(environment.enum).toEqual(ENVIRONMENTS.map((e) => e.id));
  expect(activities.items.anyOf.flatMap((a) => a.properties.kind.enum).sort()).toEqual([...kinds].sort());
  const office = ENVIRONMENTS.filter((e) => e.id === "ufficio");
  expect(JSON.stringify(roomFormat(office))).not.toContain("multimeter");
  expect(envKinds(office[0])).not.toContain("network");
});

it("la spiegazione viene scritta prima della risposta giusta", () => {
  for (const kind of kinds) {
    const names = Object.keys(activityFormat(toKind(kind)).json_schema.schema.properties);
    expect(names.indexOf("check")).toBeLessThan(names.findIndex((n) => ["pairs", "correct", "value", "steps"].includes(n)));
  }
});
