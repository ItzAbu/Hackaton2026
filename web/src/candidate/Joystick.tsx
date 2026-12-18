import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { joystickVector } from "../game/engine/touchInput";
import { INK, PAPER } from "./pixelStyle";

/** Raggio della base del joystick (px): la levetta non esce da qui. */
export const JOY_BASE = 120;
const KNOB = 50;
const TRAVEL = (JOY_BASE - KNOB) / 2 + 6;

/**
 * Joystick a pixel: riporta (x, y) in -1..1 (y avanti) ad ogni movimento, (0, 0) al rilascio.
 * Cattura il puntatore da sé e ferma la propagazione, così chi lo contiene non lo vede.
 */
export function Joystick({
  onChange,
  style,
  label = "Joystick: cammina",
}: {
  onChange: (x: number, y: number) => void;
  style?: CSSProperties;
  label?: string;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [id, setId] = useState<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const v = joystickVector(dx, dy, TRAVEL);
    onChange(v.x, v.y);
    // la levetta visiva: stessa direzione, limitata al cerchio
    const len = Math.min(Math.hypot(dx, dy), TRAVEL);
    const ang = Math.atan2(dy, dx);
    setKnob({ x: Math.cos(ang) * len, y: Math.sin(ang) * len });
  }

  function down(e: ReactPointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    if (id !== null) return;
    setId(e.pointerId);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* senza cattura il joystick funziona lo stesso finché il dito resta nell'area */
    }
    move(e);
  }

  function up(e: ReactPointerEvent<HTMLDivElement>) {
    if (id !== e.pointerId) return;
    setId(null);
    onChange(0, 0);
    setKnob({ x: 0, y: 0 });
  }

  return (
    <div
      ref={baseRef}
      onPointerDown={down}
      onPointerMove={(e) => {
        e.stopPropagation();
        if (e.pointerId === id) move(e);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        up(e);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        up(e);
      }}
      style={{
        position: "absolute", width: JOY_BASE, height: JOY_BASE,
        background: INK, border: `3px solid ${PAPER}`, boxShadow: "4px 4px 0 #000", boxSizing: "border-box",
        touchAction: "none", ...style,
      }}
      aria-label={label}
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
  );
}
