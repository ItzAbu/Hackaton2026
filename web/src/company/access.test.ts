import { describe, expect, it } from "vitest";
import { destination } from "./access";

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
