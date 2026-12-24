import type { Lang } from "../lang";
import { LESSONS } from "./lessons";
import type { Lesson } from "./types";

/** undefined = lezione che non esiste; null = c'è ma non si carica */
export function loadLesson(id: string, lang: Lang): Lesson | null | undefined {
  if (!Object.hasOwn(LESSONS, id)) return undefined;
  try {
    return LESSONS[id](lang);
  } catch (e) {
    if (import.meta.env.DEV) console.error(`[lezione ${id}]`, e);
    return null;
  }
}
