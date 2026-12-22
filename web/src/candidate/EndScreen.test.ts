import { expect, it } from "vitest";
import { isDemo } from "./EndScreen";

it("riconosce la demo pubblica solo con entrambi i nomi del server", () => {
  expect(isDemo({ companyName: "SkillEscape", candidateName: "Candidato demo" })).toBe(true);
  expect(isDemo({ companyName: "SkillEscape", candidateName: "Giulia Rossi" })).toBe(false);
  expect(isDemo({ companyName: "Acme Srl", candidateName: "Candidato demo" })).toBe(false);
});
