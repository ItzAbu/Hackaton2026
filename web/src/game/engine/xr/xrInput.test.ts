import { describe, expect, it } from "vitest";
import { readXrInput, XR_INPUT_START, type XrInputState, type XrSource } from "./xrInput";

const src = (handedness: string, on: number[] = [], axes = [0, 0, 0, 0]): XrSource => ({
  handedness,
  gamepad: { buttons: [0, 1, 2, 3, 4, 5].map((i) => ({ pressed: on.includes(i) })), axes },
});
/** Passa i campioni in fila e restituisce le pressioni di ognuno. */
function run(...samples: XrSource[][]) {
  let state: XrInputState = XR_INPUT_START;
  return samples.map((s) => {
    const r = readXrInput(s, state);
    state = r.state;
    return r;
  });
}
const presses = (...samples: XrSource[][]) => run(...samples).map((r) => r.presses);

describe("readXrInput", () => {
  it("levetta sinistra: zona morta e avanti positivo", () => {
    const [a, b] = run([src("left", [], [0, 0, 0.1, -0.1])], [src("left", [], [0, 0, 0.5, -1])]);
    expect([a.mx, a.my]).toEqual([0, 0]);
    expect([b.mx, b.my]).toEqual([0.5, 1]);
  });

  it("levetta destra: uno scatto per spinta, si riarma sotto 0.3", () => {
    const x = (v: number) => [src("right", [], [0, 0, v, 0])];
    expect(presses(x(0), x(0.6), x(0.8), x(1), x(0.5), x(0.9), x(0.2), x(-0.8))).toEqual(
      [[], [], ["turnRight"], [], [], [], [], ["turnLeft"]],
    );
    const y = (v: number) => [src("right", [], [0, 0, 0.1, v])];
    expect(presses(y(0), y(-1), y(0), y(1))).toEqual([[], ["up"], [], ["down"]]);
    expect(presses([src("right")], [src("right", [], [0, 0, 0.8, -0.9])])).toEqual([[], ["up"]]);
  });

  it("grilletto e B/Y solo sul fronte di salita; la mano che preme prende il raggio", () => {
    const r = run([src("left"), src("right")], [src("left", [0]), src("right")], [src("left", [0]), src("right", [5])], [src("left"), src("right", [0])]);
    expect(r.map((q) => q.presses)).toEqual([[], ["use"], ["back"], ["use"]]);
    expect(r.map((q) => q.hand)).toEqual(["right", "left", "left", "right"]);
  });

  it("tasti già premuti all'ingresso, o quando un controller compare, non contano", () => {
    const held = src("right", [0, 5], [0, 0, 1, 0]);
    expect(presses([held], [held], [src("right")], [held])).toEqual([[], [], [], ["turnRight", "use", "back"]]);
    expect(presses([], [held], [held])).toEqual([[], [], []]);
  });

  it("manca la mano attiva: raggio all'altra, poi torna; gamepad assente o corto non rompe", () => {
    expect(run([src("left")], [src("left"), src("right")], []).map((q) => q.hand)).toEqual(["left", "right", "right"]);
    const short: XrSource[] = [{ handedness: "right", gamepad: { buttons: [], axes: [] } }, { handedness: "left", gamepad: null }, { handedness: "none" }];
    expect(run(short, short)[1]).toMatchObject({ mx: 0, my: 0, presses: [], hand: "right" });
  });
});
