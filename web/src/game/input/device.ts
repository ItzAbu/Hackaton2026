import { useEffect, useState } from "react";

/** Dispositivo a tocco (telefono o tablet): stesso criterio della telemetria (pointer: coarse). */
export function isTouch(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

/** iPhone/iPad (anche iPad che si presenta come Mac con il tocco). */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** true sui dispositivi a tocco; si aggiorna se cambia il puntatore principale (es. tablet con tastiera). */
export function useTouchMode(): boolean {
  const [touch, setTouch] = useState(isTouch);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(pointer: coarse)");
    const on = () => setTouch(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return touch;
}
