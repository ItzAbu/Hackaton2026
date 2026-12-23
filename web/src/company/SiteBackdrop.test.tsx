// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { doorAt, SiteBackdrop } from "./SiteBackdrop";

const gpu = vi.hoisted(() => ({ on: false }));
vi.mock("../candidate/webgl", () => ({ hasWebGL: () => gpu.on }));
vi.mock("../game/engine/OfficeCorridorBackdrop", () => ({ OfficeCorridorBackdrop: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

async function show(path: string) {
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => root.render(<SiteBackdrop path={path} />));
  await act(() => new Promise((r) => setTimeout(r, 20))); // parte dopo il caricamento della pagina
  await act(async () => {}); // e il corridoio arriva come pezzo a parte
  const parts = { photo: !!box.querySelector(".sb img"), corridor: !!box.querySelector(".sb-3d") };
  await act(async () => root.unmount());
  return parts;
}

it("senza WebGL resta la foto", async () => {
  gpu.on = false;
  expect(await show("/")).toEqual({ photo: true, corridor: false });
});

it("il corridoio è anche nelle aree con accesso, ma non accanto all'anteprima 3D dell'editor", async () => {
  gpu.on = true;
  await import("../game/engine/OfficeCorridorBackdrop"); // già caricato: il pezzo a parte arriva subito
  for (const p of ["/", "/company", "/company/rooms", "/candidate", "/admin"]) expect((await show(p)).corridor, p).toBe(true);
  for (const p of ["/company/rooms/new", "/company/rooms/abc/edit"]) expect(await show(p), p).toEqual({ photo: true, corridor: false });
});
