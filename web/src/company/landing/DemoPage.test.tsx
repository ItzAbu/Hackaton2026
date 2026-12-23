// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { DemoPage } from "./DemoPage";

it("l'errore compare nella scheda del gioco scelto, sotto il suo pulsante", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => root.render(<DemoPage />));
  await act(async () => box.querySelectorAll("button")[1].click());
  const [first, second] = box.querySelectorAll("section");
  expect(first.querySelector("[role=alert]")).toBeNull();
  expect(second.querySelector("button + [role=alert]")).not.toBeNull();
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});
