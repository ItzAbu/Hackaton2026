/** Canvas della scena attualmente montata (impostato dal Player). */
let activeCanvas: HTMLElement | null = null;

export function setActiveCanvas(el: HTMLElement | null): void {
  activeCanvas = el;
}

/** Cattura il mouse sul canvas della scena attiva. Da chiamare in modo sincrono da un gesto dell'utente (es. clic su "Chiudi"). */
export function lockPointer(): void {
  const el = activeCanvas;
  if (!el || !el.isConnected || document.pointerLockElement === el) return;
  try {
    void Promise.resolve(el.requestPointerLock()).catch(() => {});
  } catch {
    /* rifiutato dal browser: il giocatore potrà cliccare sulla scena */
  }
}
