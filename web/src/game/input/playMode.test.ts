import { afterEach, expect, it, vi } from "vitest";
import { xrState } from "../engine/xr/xrState";
import { playMode } from "./playMode";

afterEach(() => {
  xrState.active = false;
  vi.unstubAllGlobals();
});

it("dice desktop, mobile o vr", () => {
  const pointer = (coarse: boolean) => vi.stubGlobal("window", { matchMedia: () => ({ matches: coarse }) });
  pointer(false);
  expect(playMode()).toBe("desktop");
  pointer(true);
  expect(playMode()).toBe("mobile");
  xrState.active = true;
  expect(playMode()).toBe("vr");
});
