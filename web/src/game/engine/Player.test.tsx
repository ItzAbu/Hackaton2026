// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BoxGeometry, Group, Mesh, PerspectiveCamera } from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Player, type PlayerProps } from "./Player";
import { actionForCode, getBinds, resetBinds, setBind } from "./keybinds";

const fiber = vi.hoisted(() => ({ frame: (() => {}) as (state: unknown, dt: number) => void, state: {} as Record<string, unknown> }));
vi.mock("@react-three/fiber", () => ({
  useFrame: (f: typeof fiber.frame) => { fiber.frame = f; },
  useThree: (pick: (s: unknown) => unknown) => pick(fiber.state),
}));
vi.mock("./xr/XrBinder", () => ({ useXrPresenting: () => false }));
vi.mock("./xr/XrHands", () => ({ XrHands: () => null }));

let root: Root, box: HTMLElement, camera: PerspectiveCamera;
const used = vi.fn();
const key = (type: "keydown" | "keyup", code: string, target: EventTarget = document.body) => {
  const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  return e.defaultPrevented;
};
const frames = (n: number) => { for (let i = 0; i < n; i++) fiber.frame({}, 0.1); };
const hold = (code: string, n: number) => { key("keydown", code); frames(n); key("keyup", code); };

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  resetBinds();
  used.mockReset();
  camera = new PerspectiveCamera();
  const canvas = document.createElement("canvas");
  const state = { gl: { domElement: canvas, xr: { isPresenting: false } }, camera };
  fiber.state = { ...state, get: () => state };
  // un oggetto davanti al giocatore, che parte da z = 2,8 e guarda verso -z
  const prop = new Mesh(new BoxGeometry(1, 1, 1));
  prop.position.set(0, 1.6, 1);
  prop.userData.propId = "terminale";
  prop.updateMatrixWorld();
  const occluders = { current: new Group().add(prop) as Group };
  box = document.body.appendChild(document.createElement("div"));
  box.innerHTML = "<div></div><button>voce</button>";
  root = createRoot(box.firstElementChild!);
  const props: PlayerProps = {
    width: 8, depth: 8, boxes: [], paused: false, occluders, resetKey: "r", portal: null,
    onPropClick: used, onTarget: () => {}, onAim: () => {}, onPortal: () => {}, onHover: () => {}, onMoving: () => {},
  };
  const error = vi.spyOn(console, "error").mockImplementation(() => {}); // <group> non è un elemento HTML
  await act(async () => root.render(<Player {...props} />));
  error.mockRestore();
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); });

it("le frecce laterali girano la vista di 100 gradi al secondo, quelle verticali camminano, A e D spostano", () => {
  hold("ArrowLeft", 9);
  expect(camera.rotation.y).toBeCloseTo(Math.PI / 2);
  expect(camera.position.x).toBe(0);
  hold("ArrowRight", 9);
  expect(camera.rotation.y).toBeCloseTo(0);
  const z = camera.position.z;
  hold("ArrowUp", 1);
  expect(camera.position.z).toBeCloseTo(z - 0.3);
  hold("KeyD", 1);
  expect(camera.position.x).toBeCloseTo(0.3);
  expect(camera.rotation.y).toBeCloseTo(0);
});

it("E o Invio usa l'oggetto al centro senza mouse agganciato; su un pulsante Invio resta del pulsante", () => {
  frames(2);
  const button = box.querySelector("button")!;
  expect(key("keydown", "Enter", button)).toBe(false);
  expect(used).not.toHaveBeenCalled();
  expect(key("keydown", "Enter")).toBe(true);
  key("keydown", "KeyE", button);
  expect(used.mock.calls).toEqual([["terminale"], ["terminale"]]);
  // un tasto dato a un'altra azione fa solo quella
  setBind("pause", 1, "KeyE");
  key("keydown", "KeyE");
  expect(used).toHaveBeenCalledTimes(2);
});

it("tasti salvati prima: le frecce passano alla vista, quelle scelte per altro restano dove sono", async () => {
  localStorage.setItem("escape.binds", JSON.stringify({ forward: ["KeyW", "ArrowRight"], back: ["KeyS", "ArrowDown"], left: ["KeyQ", "ArrowLeft"], right: ["KeyD", ""], pause: ["Tab", "KeyP"] }));
  vi.resetModules();
  const fresh = await import("./keybinds");
  expect(fresh.getBinds()).toMatchObject({ forward: ["KeyW", "ArrowRight"], left: ["KeyQ", ""], turnLeft: ["ArrowLeft", ""], turnRight: ["", ""] });
  expect([actionForCode("ArrowRight"), getBinds().left]).toEqual(["turnRight", ["KeyA", ""]]);
});
