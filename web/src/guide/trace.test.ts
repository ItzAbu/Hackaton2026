import { expect, test } from "vitest";
import { addEvent, describeEvent } from "./trace";

test("la traccia dice le chiavi di sly_data passate e il codice degli errori", () => {
  expect(describeEvent({ type: "sly_data", network: "sly_probe", origin: "http://x.test", keys: [] })).toContain("nessuno");
  expect(describeEvent({ type: "error", code: "COMPOSITION_CYCLE", message: "loop_a" })).toBe("Errore COMPOSITION_CYCLE: loop_a");
});

test("lo stesso errore non compare due volte", () => {
  const e = { type: "error", code: "ORIGIN_DENIED", message: "x" } as const;
  expect(addEvent([e], { ...e })).toHaveLength(1);
  expect(addEvent([e], { ...e, message: "y" })).toHaveLength(2);
});
