/** Qualità automatica sui PC lenti: solo la risoluzione interna, così la stanza e ciò che si trova non cambiano. */
export const SCALES = [1, 0.75, 0.5];
export const WINDOW_S = 2;
const LOW_FPS = 20;
const LOW_WINDOWS = 2;

export interface Quality {
  /** gradino in SCALES */
  level: number;
  /** finestre lente di fila; -1 = la prossima non conta (avvio o cambio di misura) */
  low: number;
}

/** Un gradino in meno dopo LOW_WINDOWS finestre lente di fila. Scende e basta: così non oscilla mai.
 *  shortcut: un rallentamento passeggero resta fino al ricaricamento della pagina; se dà fastidio, prevedere una sola risalita. */
export function nextQuality({ level, low }: Quality, fps: number): Quality {
  if (low < 0 || fps >= LOW_FPS) return { level, low: 0 };
  if (level === SCALES.length - 1 || low + 1 < LOW_WINDOWS) return { level, low: low + 1 };
  return { level: level + 1, low: -1 };
}
