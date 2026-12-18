import { useEffect, useState } from "react";
import { touchInput } from "../game/engine/touchInput";
import { padStick, vrState } from "../game/engine/vr/vrState";

/** Solo sviluppo, con `?mock&debug` nell'indirizzo: mostra lo stato dei comandi a tocco per capire i problemi sul telefono vero. */
export function TouchDebug() {
  const [, tick] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 150) {
        last = t;
        tick((n) => n + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const f = (n: number) => n.toFixed(2);
  const lock = document.pointerLockElement ? document.pointerLockElement.tagName : "no";
  return (
    <div
      aria-hidden
      style={{
        position: "fixed", left: "50%", top: 44, transform: "translateX(-50%)", zIndex: 2000, pointerEvents: "none",
        background: "rgba(0,0,0,0.75)", color: "#7CFC8A", font: "12px ui-monospace, Consolas, monospace", padding: "4px 8px",
        whiteSpace: "pre",
      }}
    >
      {`touch ${touchInput.active ? "SI" : "no"}  move ${f(touchInput.moveX)},${f(touchInput.moveY)}  look ${f(touchInput.lookDX)},${f(touchInput.lookDY)}\n`}
      {`pointerLock ${lock}  vr ${vrState.active ? "SI" : "no"}  pad ${f(padStick.mx)},${f(padStick.my)}  fs ${document.fullscreenElement ? "SI" : "no"}`}
    </div>
  );
}

/** true solo in sviluppo con `debug` nei parametri dell'indirizzo. */
export const touchDebugOn = import.meta.env.DEV && typeof location !== "undefined" && new URLSearchParams(location.search).has("debug");
