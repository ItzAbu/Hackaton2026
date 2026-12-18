import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { joystickVector, resetTouchInput, touchInput } from "../game/engine/touchInput";
import { INK, PAPER, pxButton } from "./pixelStyle";

/** Raggio della base del joystick (px): la levetta non esce da qui. */
const BASE = 120;
const KNOB = 50;
const TRAVEL = (BASE - KNOB) / 2 + 6;
/** Tocco breve: meno di questi millisecondi e di questi pixel di spostamento. */
const TAP_MS = 250;
const TAP_PX = 10;

const safe = (side: "top" | "bottom" | "left" | "right", px: number) =>
  `calc(${px}px + env(safe-area-inset-${side}, 0px))`;

const pixelBtn: CSSProperties = {
  ...pxButton,
  borderRadius: 0,
  touchAction: "none",
  userSelect: "none",
  WebkitTouchCallout: "none",
};

/**
 * Controlli a tocco sopra la scena (telefono/tablet). Multitouch: un pointerId per il joystick,
 * uno per lo sguardo. Scrive in touchInput: il Player lo legge nel motore.
 */
export function TouchControls({ onPause }: { onPause: () => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const look = useRef({ lastX: 0, lastY: 0, startX: 0, startY: 0, startT: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  // il motore legge touchInput.active per lavorare senza pointer lock
  useEffect(() => {
    touchInput.active = true;
    return () => {
      touchInput.active = false;
      resetTouchInput();
    };
  }, []);

  // --- joystick ---
  function joyMove(e: ReactPointerEvent<HTMLDivElement>) {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const v = joystickVector(dx, dy, TRAVEL);
    touchInput.moveX = v.x;
    touchInput.moveY = v.y;
    // la levetta visiva: stessa direzione, limitata al cerchio
    const len = Math.min(Math.hypot(dx, dy), TRAVEL);
    const ang = Math.atan2(dy, dx);
    setKnob({ x: Math.cos(ang) * len, y: Math.sin(ang) * len });
  }

  function joyDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    if (joyId.current !== null) return;
    joyId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* il browser non supporta la cattura: il joystick funziona lo stesso nell'area */
    }
    joyMove(e);
  }

  function joyUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    setKnob({ x: 0, y: 0 });
  }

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
    if (e.pointerId === joyId.current) {
      joyMove(e);
      return;
    }
    if (e.pointerId !== lookId.current) return;
    const l = look.current;
    touchInput.lookDX += e.clientX - l.lastX;
    touchInput.lookDY += e.clientY - l.lastY;
    l.lastX = e.clientX;
    l.lastY = e.clientY;
  }

  function sceneUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerId === joyId.current) {
      joyUp(e);
      return;
    }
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
        if (e.pointerId === joyId.current) joyUp(e);
        if (e.pointerId === lookId.current) lookId.current = null;
      }}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed", inset: 0, zIndex: 5, touchAction: "none", userSelect: "none",
        WebkitTouchCallout: "none", pointerEvents: "auto",
      }}
    >
      {/* joystick in basso a sinistra */}
      <div
        ref={baseRef}
        onPointerDown={joyDown}
        onPointerMove={(e) => { e.stopPropagation(); sceneMove(e); }}
        onPointerUp={(e) => { e.stopPropagation(); joyUp(e); }}
        onPointerCancel={(e) => { e.stopPropagation(); joyUp(e); }}
        style={{
          position: "absolute", left: safe("left", 14), bottom: safe("bottom", 14), width: BASE, height: BASE,
          background: INK, border: `3px solid ${PAPER}`, boxShadow: "4px 4px 0 #000", boxSizing: "border-box",
          touchAction: "none",
        }}
        aria-label="Joystick: cammina"
        role="application"
      >
        <div
          style={{
            position: "absolute", left: "50%", top: "50%", width: KNOB, height: KNOB, boxSizing: "border-box",
            transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
            background: "#f29a4a", border: "3px solid #000", boxShadow: "3px 3px 0 #000", pointerEvents: "none",
          }}
        />
      </div>

      {/* pausa in alto a destra */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onPause}
        style={{ ...pixelBtn, position: "absolute", top: safe("top", 12), right: safe("right", 12), fontSize: 16, padding: "10px 14px" }}
      >
        ⏸ Pausa
      </button>

      {/* Usa a destra in basso */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          touchInput.use = true;
        }}
        aria-label="Usa"
        style={{
          ...pixelBtn, position: "absolute", right: safe("right", 18), bottom: safe("bottom", 18),
          width: 100, height: 100, fontSize: 24,
        }}
      >
        Usa
      </button>
    </div>
  );
}
