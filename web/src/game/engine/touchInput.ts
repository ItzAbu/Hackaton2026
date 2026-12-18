/**
 * Ingresso a tocco condiviso tra i controlli sullo schermo (candidate/TouchControls.tsx, scrivono)
 * e il motore (Player.tsx, legge in useFrame). Nessun React: un solo oggetto mutabile.
 */
export interface TouchInput {
  /** attivo quando i controlli touch sono montati: il Player lavora senza pointer lock */
  active: boolean;
  /** joystick: -1..1, x a destra, y in avanti (lunghezza <= 1) */
  moveX: number;
  moveY: number;
  /** trascinamento accumulato in pixel dall'ultimo frame; il Player lo consuma e lo azzera */
  lookDX: number;
  lookDY: number;
  /** tocco breve sulla scena, in pixel relativi alla finestra; il Player lo consuma e lo azzera */
  tap: { x: number; y: number } | null;
  /** bottone "Usa": interagisce con l'oggetto nel mirino; il Player lo consuma e lo azzera */
  use: boolean;
}

export const touchInput: TouchInput = { active: false, moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, tap: null, use: false };

export function resetTouchInput(): void {
  Object.assign(touchInput, { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, tap: null, use: false });
}

/** Vettore del joystick normalizzato: dentro il cerchio di raggio 1, con zona morta. */
export function joystickVector(dx: number, dy: number, radius: number, dead = 0.12): { x: number; y: number } {
  if (radius <= 0) return { x: 0, y: 0 };
  let x = dx / radius;
  let y = -dy / radius; // su schermo y cresce verso il basso, avanti = su
  const len = Math.hypot(x, y);
  if (len < dead) return { x: 0, y: 0 };
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}
