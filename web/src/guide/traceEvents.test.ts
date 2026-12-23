import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { AskDialog } from "./Dialogs";
import { addEvent, describeEvent } from "./traceEvents";

test("la traccia dice le chiavi di sly_data passate e il codice degli errori", () => {
  expect(describeEvent({ type: "sly_data", network: "sly_probe", origin: "http://x.test", keys: [] })).toContain("nessuno");
  expect(describeEvent({ type: "error", code: "COMPOSITION_CYCLE", message: "loop_a" })).toBe("Errore COMPOSITION_CYCLE: loop_a");
});

test("lo stesso errore non compare due volte", () => {
  const e = { type: "error", code: "ORIGIN_DENIED", message: "x" } as const;
  expect(addEvent([e], { ...e })).toHaveLength(1);
  expect(addEvent([e], { ...e, message: "y" })).toHaveLength(2);
});

test("conferma e ricevuta mostrano indirizzo e identificativo", () => {
  const req = { action: "create_game", method: "POST", url: "https://noi.example/api/x", args: {}, requestId: "req-1" };
  const html = renderToStaticMarkup(createElement(AskDialog, { ask: { id: 1, kind: "confirm", req, answer: () => {} } }));
  expect(html).toContain("POST https://noi.example/api/x");
  expect(html).toContain("req-1");
  expect(describeEvent({ type: "receipt", action: "create_game", requestId: "req-1", receipt: null })).toContain("req-1");
});
