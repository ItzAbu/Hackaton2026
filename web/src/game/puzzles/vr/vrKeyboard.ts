import { trKey } from "../../text";
/** Tastiera 3D minima per scrivere codice nel visore. Logica pura, senza DOM né three.js. */

export interface KbState { text: string; caret: number; shift: boolean }

/** Righe di tasti carattere: [senza Maiusc, con Maiusc]. Insieme allo spazio coprono l'ASCII 32-126. */
export const KB_CHARS: readonly (readonly [string, string])[] = [
  ["`1234567890-=", "~!@#$%^&*()_+"],
  ["qwertyuiop[]\\", "QWERTYUIOP{}|"],
  ["asdfghjkl;'", 'ASDFGHJKL:"'],
  ["zxcvbnm,./", "ZXCVBNM<>?"],
];

/** Tasti speciali (ultima riga): nome e scritta. */
export const KB_SPECIAL = [
  ["shift", trKey("Maiusc")], ["space", trKey("Spazio")], ["left", "←"], ["right", "→"],
  ["del", trKey("Canc")], ["done", trKey("Fine")], ["cancel", trKey("Annulla")],
] as const;

export const createKb = (text: string): KbState => ({ text, caret: text.length, shift: false });

/** `key` è un carattere (un solo simbolo) o il nome di un tasto speciale; "done"/"cancel" li gestisce il chiamante. */
export function kbPress(s: KbState, key: string): KbState {
  const { text, caret } = s;
  const insert = (c: string): KbState => ({ ...s, text: text.slice(0, caret) + c + text.slice(caret), caret: caret + 1 });
  if (key.length === 1) return insert(key);
  switch (key) {
    case "space": return insert(" ");
    case "del": return caret > 0 ? { ...s, text: text.slice(0, caret - 1) + text.slice(caret), caret: caret - 1 } : s;
    case "left": return { ...s, caret: Math.max(0, caret - 1) };
    case "right": return { ...s, caret: Math.min(text.length, caret + 1) };
    case "shift": return { ...s, shift: !s.shift };
    default: return s;
  }
}
