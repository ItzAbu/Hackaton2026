import { LANGUAGES } from "./role-dev/code.js";
import type { LanguageId } from "./types.js";

export { LANGUAGES };

/** true se `x` è l'id di uno dei 15 linguaggi supportati */
export function isLanguage(x: unknown): x is LanguageId {
  return typeof x === "string" && LANGUAGES.some((l) => l.id === x);
}
