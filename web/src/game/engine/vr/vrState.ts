/** Pressioni dei controller del visore in attesa: le consuma chi è attivo, il pannello 3D aperto oppure il Player. */
export type PadPress = "use" | "back" | "turnLeft" | "turnRight" | "up" | "down" | "left" | "right";

let presses: PadPress[] = [];

/** Al massimo 16 in coda: le più vecchie si scartano. */
export function pushPress(p: PadPress): void {
  presses = [...presses, p].slice(-16);
}

/** Toglie e restituisce le pressioni accettate da `accept`; le altre restano in coda. */
export function takePresses(accept: (p: PadPress) => boolean): PadPress[] {
  const out = presses.filter(accept);
  presses = presses.filter((p) => !out.includes(p));
  return out;
}

export function clearPresses(): void {
  presses = [];
}
