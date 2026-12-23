// @vitest-environment jsdom
import { expect, it } from "vitest";
import { BYOK_ROUTERS, clearByok, loadByok, saveByok } from "./byok";

it("salva, rilegge e cancella", () => {
  expect(loadByok()).toBeNull();
  saveByok({ router: BYOK_ROUTERS[0]!.url, model: " m ", key: " k\n" });
  expect(loadByok()).toEqual({ router: "https://eu.api.otari.ai/api/v1", model: "m", key: "k" });
  clearByok();
  expect(localStorage.getItem("skillescape.byok")).toBeNull();
});

it("ignora dati rovinati", () => {
  for (const bad of ["{", "null", '{"router":"r","model":"m"}']) {
    localStorage.setItem("skillescape.byok", bad);
    expect(loadByok()).toBeNull();
  }
});
