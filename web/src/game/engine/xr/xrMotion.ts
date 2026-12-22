/** Movimento e collisioni del giocatore (logica pura), comuni a schermo e visore. */
import type { Box } from "../layouts";

export const RADIUS = 0.3;

export interface Area {
  width: number;
  depth: number;
  boxes: Box[];
}
/** Origine dello spazio fisico del visore nella stanza. */
export interface Rig {
  x: number;
  z: number;
  yaw: number;
}
export interface XrBody {
  rig: Rig;
  /** posizione della testa nella stanza: serve solo al gioco, non si invia mai */
  x: number;
  z: number;
  /** posizione per la telemetria: cambia solo con la levetta */
  tx: number;
  tz: number;
}

export function blocked(x: number, z: number, boxes: Box[]) {
  for (const b of boxes) {
    if (x > b.minX - RADIUS && x < b.maxX + RADIUS && z > b.minZ - RADIUS && z < b.maxZ + RADIUS) return true;
  }
  return false;
}

const clamp = (v: number, size: number) => {
  const l = size / 2 - RADIUS - 0.05;
  return Math.max(-l, Math.min(l, v));
};

/** Spostamento un asse alla volta: contro un ostacolo si scivola. */
export function slide(x: number, z: number, vx: number, vz: number, a: Area): { x: number; z: number } {
  const nx = clamp(x + vx, a.width);
  if (!blocked(nx, z, a.boxes)) x = nx;
  const nz = clamp(z + vz, a.depth);
  if (!blocked(x, nz, a.boxes)) z = nz;
  return { x, z };
}

export const yawOf = (dirX: number, dirZ: number) => Math.atan2(-dirX, -dirZ);

/** Avanti/destra rispetto allo sguardo; in diagonale non si va più veloci. */
export function gazeMove(yaw: number, f: number, r: number, dist: number): { vx: number; vz: number } {
  const k = dist / Math.max(1, Math.hypot(f, r));
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { vx: (-sin * f + cos * r) * k, vz: (-cos * f - sin * r) * k };
}

/** Punto (x, z) dello spazio fisico portato nella stanza. */
export function toRoom(rig: Rig, x: number, z: number): { x: number; z: number } {
  const c = Math.cos(rig.yaw);
  const s = Math.sin(rig.yaw);
  return { x: rig.x + x * c + z * s, z: rig.z - x * s + z * c };
}

/** Rig con cui la testa (hx, hz nello spazio fisico) sta in x, z. */
export function rigFor(yaw: number, hx: number, hz: number, x: number, z: number): Rig {
  const o = toRoom({ x: 0, z: 0, yaw }, hx, hz);
  return { x: x - o.x, z: z - o.z, yaw };
}

/** Giro a scatti attorno alla testa (x, z nella stanza), che resta dov'è. */
export function snapTurn(rig: Rig, x: number, z: number, angle: number): Rig {
  const p = toRoom({ x, z, yaw: angle }, rig.x - x, rig.z - z);
  return { x: p.x, z: p.z, yaw: rig.yaw + angle };
}

/** Passi fisici: se la testa finirebbe in un ostacolo si sposta il rig. La telemetria non cambia. */
export function followHead(b: XrBody, hx: number, hz: number, a: Area): void {
  const h = toRoom(b.rig, hx, hz);
  const p = slide(b.x, b.z, h.x - b.x, h.z - b.z, a);
  b.x = p.x;
  b.z = p.z;
  b.rig = rigFor(b.rig.yaw, hx, hz, p.x, p.z);
}

/** Passo con la levetta: unico spostamento che arriva alla telemetria. true se ci si è mossi. */
export function stickWalk(b: XrBody, vx: number, vz: number, a: Area): boolean {
  const p = slide(b.x, b.z, vx, vz, a);
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  b.x = p.x;
  b.z = p.z;
  b.rig = { ...b.rig, x: b.rig.x + dx, z: b.rig.z + dz };
  b.tx = clamp(b.tx + dx, a.width);
  b.tz = clamp(b.tz + dz, a.depth);
  return dx !== 0 || dz !== 0;
}
