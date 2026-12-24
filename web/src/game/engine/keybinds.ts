import { tr, trKey } from "../text";
// Tasti personalizzabili. Restano solo nel browser (localStorage): non vengono mai inviati né registrati.

export type Action = "forward" | "back" | "left" | "right" | "turnLeft" | "turnRight" | "pause";

export const ACTIONS: Action[] = ["forward", "back", "left", "right", "turnLeft", "turnRight", "pause"];

export const DEFAULT_BINDS: Record<Action, string[]> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", ""],
  right: ["KeyD", ""],
  turnLeft: ["ArrowLeft", ""],
  turnRight: ["ArrowRight", ""],
  pause: ["Tab", "KeyP"],
};

const KEY = "escape.binds";
const listeners = new Set<() => void>();
let cache: Record<Action, string[]> | null = null;

function clone(b: Record<Action, string[]>): Record<Action, string[]> {
  return Object.fromEntries(ACTIONS.map((a) => [a, [...b[a]]])) as Record<Action, string[]>;
}

function load(): Record<Action, string[]> {
  const out = clone(DEFAULT_BINDS);
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    if (!raw) return out;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return out;
    for (const a of ACTIONS) {
      const v = (data as Record<string, unknown>)[a];
      if (!Array.isArray(v) || v.length !== 2) continue;
      if (v.every((c) => typeof c === "string" && c.length <= 32)) out[a] = [v[0] as string, v[1] as string];
    }
    if (!("turnLeft" in data)) {
      // tasti salvati quando le frecce spostavano di lato: ora girano la vista, se non servono già ad altro
      out.left = out.left.map((c) => (c === "ArrowLeft" ? "" : c));
      out.right = out.right.map((c) => (c === "ArrowRight" ? "" : c));
      for (const a of ["turnLeft", "turnRight"] as const) if (ACTIONS.some((b) => b !== a && out[b].includes(out[a][0]))) out[a][0] = "";
    }
  } catch {
    /* dati non validi: restano i default */
  }
  return out;
}

function save(b: Record<Action, string[]>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    /* archiviazione non disponibile: il cambio vale solo per questa sessione */
  }
}

function emit() {
  listeners.forEach((cb) => cb());
}

export function getBinds(): Record<Action, string[]> {
  cache ??= load();
  return clone(cache);
}

/** Assegna `code` allo slot `index` (0 o 1) dell'azione. Se il tasto era già usato altrove, quell'altro slot viene svuotato (stringa vuota). */
export function setBind(action: Action, index: number, code: string) {
  if (!ACTIONS.includes(action) || (index !== 0 && index !== 1) || !code) return;
  const b = getBinds();
  for (const a of ACTIONS) b[a] = b[a].map((c) => (c === code ? "" : c));
  b[action][index] = code;
  cache = b;
  save(b);
  emit();
}

export function resetBinds() {
  cache = clone(DEFAULT_BINDS);
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* niente da fare */
  }
  emit();
}

export function onBindsChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function actionForCode(code: string): Action | null {
  if (!code) return null;
  const b = getBinds();
  for (const a of ACTIONS) if (b[a].includes(code)) return a;
  return null;
}

const NAMES: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Space: trKey("Spazio"),
  Tab: "Tab",
  Enter: trKey("Invio"),
  Escape: "Esc",
  Backspace: "Backspace",
  ShiftLeft: trKey("Maiusc sx"),
  ShiftRight: trKey("Maiusc dx"),
  ControlLeft: trKey("Ctrl sx"),
  ControlRight: trKey("Ctrl dx"),
  AltLeft: trKey("Alt sx"),
  AltRight: trKey("Alt dx"),
  Minus: "-",
  Equal: "=",
  Comma: ",",
  Period: ".",
  Slash: "/",
};

export function keyLabel(code: string): string {
  if (!code) return "-";
  if (NAMES[code]) return tr(NAMES[code]);
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return "Num " + code.slice(6);
  return code;
}
