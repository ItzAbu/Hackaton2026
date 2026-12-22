import { describe, expect, it } from "vitest";
import { isOutside } from "./fullscreen";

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
