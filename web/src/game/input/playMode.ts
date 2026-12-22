import { xrState } from "../engine/xr/xrState";
import { isTouch } from "./device";

export type PlayMode = "desktop" | "mobile" | "vr";

/** Come si sta giocando adesso: "vr" solo a sessione XR aperta. Non si invia ancora: aspetta il contratto. */
export function playMode(): PlayMode {
  if (xrState.active) return "vr";
  return isTouch() ? "mobile" : "desktop";
}
