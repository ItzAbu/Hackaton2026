// Impostazioni del giocatore, solo nel browser (localStorage "escape.settings"). Non vanno mai al server.

const KEY = "escape.settings";
export const SENSITIVITY_MIN = 0.2;
export const SENSITIVITY_MAX = 3;

export interface Settings {
  sensitivity: number;
}

const clampSens = (v: number) => (Number.isFinite(v) ? Math.min(SENSITIVITY_MAX, Math.max(SENSITIVITY_MIN, v)) : 1);

function readStore(): Record<string, unknown> {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    const o: unknown = raw ? JSON.parse(raw) : null;
    return o && typeof o === "object" ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

let current: Settings = { sensitivity: clampSens(Number(readStore().sensitivity ?? 1)) };
const subs = new Set<() => void>();

export function getSettings(): Settings {
  return { ...current };
}

export function setSensitivity(v: number) {
  const s = clampSens(v);
  if (s === current.sensitivity) return;
  current = { ...current, sensitivity: s };
  try {
    // si fonde con quanto già salvato: altre impostazioni (es. volume) non vanno perse
    localStorage.setItem(KEY, JSON.stringify({ ...readStore(), sensitivity: s }));
  } catch {
    /* archivio pieno o bloccato: l'impostazione vale solo per questa sessione */
  }
  subs.forEach((cb) => cb());
}

export function onSettingsChange(cb: () => void): () => void {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}
