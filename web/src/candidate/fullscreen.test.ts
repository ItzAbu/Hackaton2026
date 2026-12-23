// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { isOutside, useFullscreenGuard } from "./fullscreen";

const off = { active: false, hold: false };
const page = (supported: boolean, fullscreen: boolean, hidden: boolean) => ({ supported, fullscreen, hidden });

describe("isOutside", () => {
  it("con la sessione XR attiva non si è mai fuori", () => {
    expect(isOutside({ active: true, hold: false }, page(true, false, true))).toBe(false);
  });
  it("con hold conta solo la pagina nascosta", () => {
    const hold = { active: false, hold: true };
    expect(isOutside(hold, page(true, false, false))).toBe(false);
    expect(isOutside(hold, page(true, false, true))).toBe(true);
  });
  it("senza XR vale lo schermo intero, o la visibilità dove non c'è", () => {
    expect(isOutside(off, page(true, false, false))).toBe(true);
    expect(isOutside(off, page(true, true, true))).toBe(false);
    expect(isOutside(off, page(false, false, false))).toBe(false);
    expect(isOutside(off, page(false, false, true))).toBe(true);
  });
});

it("rientrando dopo la scadenza, a timer sospeso, la prova termina lo stesso", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const onExpire = vi.fn();
  const Probe = () => (useFullscreenGuard(true, onExpire), null);
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  vi.setSystemTime(Date.now() + 60_000); // l'orologio va avanti, gli intervalli no
  visibility.mockReturnValue("visible");
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(onExpire).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
});
