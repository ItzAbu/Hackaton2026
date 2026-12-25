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

it("il link di un annuncio mette il suo gioco per primo, con l'unico pulsante pieno; un gioco sconosciuto non cambia nulla", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const open = async (search: string) => {
    history.replaceState(null, "", `/demo?lang=it${search}`);
    const box = document.createElement("div");
    const root = createRoot(box);
    await act(async () => root.render(<DemoPage />));
    const seen = {
      titles: [...box.querySelectorAll("section h2")].map((h) => h.textContent),
      safe: box.querySelector("section")!.textContent!.includes("nessuno ti valuta"),
      full: box.querySelectorAll(".co-btn-primary").length,
    };
    await act(async () => root.unmount());
    return seen;
  };
  expect(await open("&gioco=elettricista")).toEqual({ titles: ["Elettricista", "Sviluppatore"], safe: true, full: 1 });
  expect(await open("&gioco=sistemista")).toEqual({ titles: ["Sistemista di rete", "Sviluppatore", "Elettricista"], safe: true, full: 1 });
  expect(await open("&gioco=altro")).toEqual({ titles: ["Sviluppatore", "Elettricista"], safe: false, full: 2 });
});
