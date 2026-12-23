// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { doorAt, SiteBackdrop } from "./SiteBackdrop";
import { isSite } from "./routes";

vi.mock("../candidate/webgl", () => ({ hasWebGL: () => false }));

// Schermo alto 1000, tre sezioni a 0, 1000 e 3000, pagina che scorre fino a 2800
const at = (y: number, tops = [0, 1000, 3000]) => doorAt(tops, y, 1000, 2800);

it("ogni sezione che arriva in vista porta alla sua porta, a metà strada si è a metà", () => {
  expect(at(0)).toBe(0);
  expect(at(300)).toBeCloseTo(0.5);
  expect(at(600)).toBe(1);
  expect(at(1600)).toBeCloseTo(1.5);
  expect(at(2600)).toBe(2);
  expect(at(2800)).toBe(2);
});

it("in fondo alla pagina si è all'ultima porta anche se le ultime sezioni sono corte", () => {
  expect(at(2800, [0, 1000, 3300, 3600])).toBe(3);
  expect(at(2799, [0, 1000, 3300, 3600])).toBeLessThan(2);
});

it("senza sezioni si avanza di una porta per schermo", () => {
  expect(at(0, [])).toBe(0);
  expect(at(2500, [])).toBe(2.5);
});

it("il corridoio è solo delle pagine senza accesso", () => {
  for (const p of ["/", "/help", "/login", "/reset", "/guida", "/candidate/register", "/candidate/verify", "/candidate/x", "/non-esiste"]) expect(isSite(p, false), p).toBe(true);
  for (const p of ["/company", "/company/rooms/new", "/candidate", "/candidate/account", "/admin", "/admin/x"]) expect(isSite(p, false), p).toBe(false);
  expect(isSite("/company/help", false)).toBe(true);
  expect(isSite("/company/help", true)).toBe(false);
});

it("senza WebGL resta la foto", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => {
    root.render(<SiteBackdrop path="/" />);
    await new Promise((r) => setTimeout(r, 20));
  });
  expect(box.querySelector(".sb img")).not.toBeNull();
  expect(box.querySelector(".sb-3d")).toBeNull();
  await act(async () => root.unmount());
});
