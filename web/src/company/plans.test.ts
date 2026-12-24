import { expect, it } from "vitest";
import { planWarning } from "./plans";
import type { PlanView } from "./types";

const plan = (used: number, max: number | null, planStatus: PlanView["planStatus"] = "active"): PlanView => ({
  plan: "starter", planStatus, planRenewsAt: null, planRequested: null, aiEnabled: false, aiRequested: false, resetsOn: "2027-01-01",
  usage: { invites: { used, max }, games: { used, max }, rooms: { used, max }, aiCreations: { used, max } },
});

it("avviso dall'80%, al limite e da sospesa; senza limite nessun avviso", () => {
  expect(planWarning(plan(39, 50), "invites")).toBeNull();
  expect(planWarning(plan(40, 50), "invites")).toBe("Inviti di questo mese: 40 su 50.");
  expect(planWarning(plan(50, 50), "invites")).toContain("il conto riparte il 1 gennaio 2027");
  expect(planWarning(plan(8, 3), "games")).toContain("8 su 3");
  expect(planWarning(plan(8, 3), "games")).toContain("altri archiviane uno");
  expect(planWarning(plan(5, 5), "rooms")).toContain("altre archiviane una");
  expect(planWarning(plan(9000, null), "invites")).toBeNull();
  expect(planWarning(plan(0, null, "suspended"), "rooms")).toContain("sospeso");
});
