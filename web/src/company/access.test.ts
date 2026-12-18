import { describe, expect, it } from "vitest";
import { destination, safeNext } from "./access";

describe("destination", () => {
  it("segue la priorità admin, azienda, candidato", () => {
    expect(destination({ admin: "a", company: "c", candidate: "u" }, "company")).toBe("/admin");
    expect(destination({ company: "c", candidate: "u" }, null)).toBe("/company");
    expect(destination({ company: "c", candidate: "u" }, "company")).toBe("/company");
    expect(destination({ candidate: "u" }, null)).toBe("/candidate");
    expect(destination({ candidate: "u" }, "company")).toBe("/candidate/company");
    expect(destination({}, "company")).toBeNull();
  });
});

describe("safeNext", () => {
  it("accetta solo percorsi interni", () => {
    expect(safeNext("/company/candidates?x=1")).toBe("/company/candidates?x=1");
    for (const bad of [null, "", "company", "//evil.com", "/\\evil.com", "/\t/evil.com", "http://x.it", "javascript:alert(1)", "https://x.it/a", "/login", "/login?next=/admin"]) {
      expect(safeNext(bad)).toBeNull();
    }
  });
  it("destination rispetta next solo se il ruolo lo permette", () => {
    expect(destination({ candidate: "u" }, "/candidate/account")).toBe("/candidate/account");
    expect(destination({ candidate: "u" }, "/admin")).toBe("/candidate");
    expect(destination({ company: "c" }, "/company/games")).toBe("/company/games");
    expect(destination({ company: "c" }, "//evil.com")).toBe("/company");
    expect(destination({ admin: "a" }, "/help")).toBe("/help");
  });
});
