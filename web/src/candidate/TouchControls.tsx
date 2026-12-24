import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { resetTouchInput, touchInput } from "../game/engine/touchInput";
import { Joystick } from "./Joystick";
import { tr } from "../game/text";

/** Tocco breve: meno di questi millisecondi e di questi pixel di spostamento. */
const TAP_MS = 250;
const TAP_PX = 10;

/**
 * Controlli a tocco sopra la scena (telefono/tablet). Multitouch: il joystick ha il suo puntatore,
 * un altro per lo sguardo. Scrive in touchInput: il Player lo legge nel motore.
 */
export function TouchControls({ onPause }: { onPause: () => void }) {
  const lookId = useRef<number | null>(null);
  const look = useRef({ lastX: 0, lastY: 0, startX: 0, startY: 0, startT: 0 });

  // il motore legge touchInput.active per lavorare senza pointer lock
  useEffect(() => {
    // se il browser aveva comunque catturato il puntatore, lo si rilascia: i tocchi devono arrivare a questi comandi
    if (document.pointerLockElement) document.exitPointerLock();
    touchInput.active = true;
    return () => {
      touchInput.active = false;
      resetTouchInput();
    };
  }, []);

  // --- sguardo e tap sulla scena (area che copre tutto lo schermo) ---
  function sceneDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (lookId.current !== null) return; // già un dito che guarda: gli altri tocchi non contano
    lookId.current = e.pointerId;
    look.current = { lastX: e.clientX, lastY: e.clientY, startX: e.clientX, startY: e.clientY, startT: performance.now() };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* nessuna cattura: lo sguardo si ferma se il dito esce dall'area */
    }
  }

  function sceneMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerId !== lookId.current) return;
    const l = look.current;
    touchInput.lookDX += e.clientX - l.lastX;
    touchInput.lookDY += e.clientY - l.lastY;
    l.lastX = e.clientX;
    l.lastY = e.clientY;
  }

  function sceneUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerId !== lookId.current) return;
    lookId.current = null;
    const l = look.current;
    const quick = performance.now() - l.startT < TAP_MS;
    const still = Math.hypot(e.clientX - l.startX, e.clientY - l.startY) < TAP_PX;
    if (e.type === "pointerup" && quick && still) touchInput.tap = { x: e.clientX, y: e.clientY };
  }

  return (
    <div
      onPointerDown={sceneDown}
      onPointerMove={sceneMove}
      onPointerUp={sceneUp}
      onPointerCancel={(e) => {
        if (e.pointerId === lookId.current) lookId.current = null;
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="gm-touch"
    >
      {/* joystick in basso a sinistra */}
      <Joystick
        onChange={(x, y) => {
          touchInput.moveX = x;
          touchInput.moveY = y;
        }}
      />

      {/* pausa in alto a destra */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onPause}
        className="gm-btn gm-pause"
      >
        {tr("Pausa")}
      </button>

      {/* Usa a destra in basso */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          touchInput.use = true;
        }}
        aria-label={tr("Usa")}
        className="gm-btn gm-primary gm-use"
      >
        {tr("Usa")}
      </button>
    </div>
  );
}
