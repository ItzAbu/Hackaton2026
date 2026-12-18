/**
 * Orientamento della testa dal giroscopio del telefono nel visore (stile Cardboard).
 * Stesso algoritmo del vecchio DeviceOrientationControls di three.js: euler YXZ(beta, alpha, -gamma),
 * poi -90 gradi su X (il telefono verticale davanti agli occhi guarda avanti), poi correzione dell'angolo dello schermo.
 */
import { Euler, Quaternion, Vector3 } from "three";

const DEG = Math.PI / 180;
const ZEE = new Vector3(0, 0, 1);
const Q_X_MINUS_90 = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const tmpQ = new Quaternion();
const tmpEuler = new Euler();

const finite = (v: number) => (Number.isFinite(v) ? v : 0);

/** Quaternione della testa da angoli del DeviceOrientationEvent (gradi) e angolo dello schermo (gradi). Scrive in `out`. */
export function quatFromOrientation(
  alpha: number,
  beta: number,
  gamma: number,
  screenAngleDeg: number,
  out: Quaternion = new Quaternion(),
): Quaternion {
  tmpEuler.set(finite(beta) * DEG, finite(alpha) * DEG, -finite(gamma) * DEG, "YXZ");
  out.setFromEuler(tmpEuler);
  out.multiply(Q_X_MINUS_90);
  out.multiply(tmpQ.setFromAxisAngle(ZEE, -finite(screenAngleDeg) * DEG));
  return out;
}

const cur = new Quaternion();
let hasValue = false;
let running = false;

function screenAngle(): number {
  const a = typeof screen !== "undefined" ? screen.orientation?.angle : undefined;
  if (typeof a === "number" && Number.isFinite(a)) return a;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === "number" ? legacy : 0;
}

function onOrientation(e: DeviceOrientationEvent): void {
  if (e.alpha == null && e.beta == null && e.gamma == null) {
    hasValue = false;
    return;
  }
  quatFromOrientation(e.alpha ?? 0, e.beta ?? 0, e.gamma ?? 0, screenAngle(), cur);
  hasValue = true;
}

/** Avvia l'ascolto del giroscopio (idempotente). */
export function startGyro(): void {
  if (running || typeof window === "undefined") return;
  running = true;
  window.addEventListener("deviceorientation", onOrientation);
}

/** Ferma l'ascolto e dimentica l'ultimo orientamento (idempotente). */
export function stopGyro(): void {
  if (!running) return;
  running = false;
  window.removeEventListener("deviceorientation", onOrientation);
  hasValue = false;
}

/** Ultimo orientamento della testa, o null se il giroscopio non ha ancora dato valori. Va solo letto (copiarlo prima di modificarlo). */
export function gyroQuat(): Quaternion | null {
  return hasValue ? cur : null;
}

/** Su iOS va chiesto con un clic (DeviceOrientationEvent.requestPermission); altrove il permesso non serve. */
export async function requestGyroPermission(): Promise<boolean> {
  const DOE = (typeof window !== "undefined" ? window.DeviceOrientationEvent : undefined) as
    | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
    | undefined;
  if (!DOE || typeof DOE.requestPermission !== "function") return true;
  try {
    return (await DOE.requestPermission()) === "granted";
  } catch {
    return false;
  }
}
