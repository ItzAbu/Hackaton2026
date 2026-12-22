/** Lettura dei controller XR (logica pura): da pulsanti e levette a pressioni, una volta per spinta. */
import type { PadPress } from "../vr/vrState";

const DEAD = 0.15;
const SNAP_ON = 0.7;
const SNAP_OFF = 0.3;

export type XrHand = "left" | "right";
export interface XrSource {
  handedness: string;
  gamepad?: { buttons: readonly { pressed: boolean }[]; axes: readonly number[] } | null;
}

interface Held {
  use: boolean;
  back: boolean;
}
export interface XrInputState {
  /** mano che ha premuto il grilletto per ultima */
  hand: XrHand;
  /** tasti del campione precedente; null = mano non vista, quindi il prossimo campione non genera pressioni */
  left: Held | null;
  right: Held | null;
  /** la levetta destra è tornata al centro: può fare un altro scatto */
  armed: boolean;
}
export const XR_INPUT_START: XrInputState = { hand: "right", left: null, right: null, armed: false };

export interface XrInputResult {
  state: XrInputState;
  /** movimento della levetta sinistra: x a destra, y avanti */
  mx: number;
  my: number;
  presses: PadPress[];
  /** mano del raggio */
  hand: XrHand;
}

export function readXrInput(sources: Iterable<XrSource>, prev: XrInputState): XrInputResult {
  const src: Partial<Record<XrHand, XrSource>> = {};
  for (const s of sources) if (s.handedness === "left" || s.handedness === "right") src[s.handedness] ??= s;

  const state: XrInputState = { ...prev, left: null, right: null };
  const presses: PadPress[] = [];
  let use = false;
  let back = false;
  for (const h of ["left", "right"] as const) {
    const pad = src[h]?.gamepad;
    if (!pad) continue;
    const now: Held = { use: !!pad.buttons[0]?.pressed, back: !!pad.buttons[5]?.pressed };
    const old = prev[h];
    state[h] = now;
    if (old && now.use && !old.use) {
      use = true;
      state.hand = h;
    }
    if (old && now.back && !old.back) back = true;
  }

  const r = src.right?.gamepad;
  const rx = r?.axes[2] ?? 0;
  const ry = r?.axes[3] ?? 0;
  const top = Math.max(Math.abs(rx), Math.abs(ry));
  if (!r) state.armed = false;
  else if (top < SNAP_OFF) state.armed = true;
  else if (top > SNAP_ON && state.armed) {
    // in diagonale vince l'asse più spinto: mai giro e scorrimento insieme
    state.armed = false;
    if (Math.abs(rx) >= Math.abs(ry)) presses.push(rx < 0 ? "turnLeft" : "turnRight");
    else presses.push(ry < 0 ? "up" : "down");
  }
  if (use) presses.push("use");
  if (back) presses.push("back");

  const l = src.left?.gamepad;
  const lx = l?.axes[2] ?? 0;
  const ly = l?.axes[3] ?? 0;
  const still = Math.hypot(lx, ly) < DEAD;
  const other: XrHand = state.hand === "right" ? "left" : "right";
  return {
    state,
    mx: still ? 0 : lx,
    my: still ? 0 : 0 - ly,
    presses,
    hand: !src[state.hand] && src[other] ? other : state.hand,
  };
}
