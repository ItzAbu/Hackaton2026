/**
 * Stato della modalità VR (telefono nel visore + secondo telefono come joystick), condiviso senza React
 * come touchInput.ts. Il movimento del joystick remoto finisce in touchInput.moveX/moveY; i tasti
 * arrivano qui come coda di pressioni, consumata da chi è attivo: il pannello 3D degli enigmi se è
 * aperto, altrimenti il Player.
 */
export type PadPress = "use" | "back" | "turnLeft" | "turnRight" | "up" | "down" | "left" | "right";

export interface VrState {
  /** vista stereo + giroscopio attivi */
  active: boolean;
  /** il secondo telefono è collegato */
  padConnected: boolean;
  /** il pannello 3D di un enigma è aperto: il motore disegna a risoluzione più alta per rendere leggibile il testo */
  panelOpen: boolean;
  /** pressioni in attesa (al massimo 16, le più vecchie si scartano) */
  presses: PadPress[];
}

/** Levetta del telefono-joystick (-1..1, y avanti): separata da touchInput, così non si mescola col joystick a schermo. Solo in VR. */
export const padStick = { mx: 0, my: 0 };

export const vrState: VrState = { active: false, padConnected: false, panelOpen: false, presses: [] };

export function pushPress(p: PadPress): void {
  vrState.presses.push(p);
  if (vrState.presses.length > 16) vrState.presses.shift();
}

/** Toglie e restituisce le pressioni accettate da `accept`; le altre restano in coda. */
export function takePresses(accept: (p: PadPress) => boolean): PadPress[] {
  const out: PadPress[] = [];
  vrState.presses = vrState.presses.filter((p) => {
    if (accept(p)) {
      out.push(p);
      return false;
    }
    return true;
  });
  return out;
}

const listeners = new Set<() => void>();
/** Per le schermate React: avvisa quando cambiano active o padConnected. */
export function onVrChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function setVr(patch: Partial<Pick<VrState, "active" | "padConnected" | "panelOpen">>): void {
  Object.assign(vrState, patch);
  if (patch.active === false) vrState.presses = [];
  listeners.forEach((f) => f());
}
