// Annulla e ripeti dell'editor, senza server: le versioni della bozza vivono solo nella pagina.
import { useState } from "react";
import { placeOf } from "./draft";
import type { RoomDraft } from "./types";

const MAX_STEPS = 100;
/** Campi in cui si scrive: le battute di fila nello stesso campo sono un passo solo. */
const TYPED = /(^|\.)(title|prompt|left|right|value|tolerance|unit|label)$|\.(options|steps|hints)\.\d+$/;

/** field: campo in cui si stava scrivendo, vuoto se l'ultima modifica era di un altro tipo. */
export interface History { past: RoomDraft[]; draft: RoomDraft; future: RoomDraft[]; field: string }

export const startHistory = (draft: RoomDraft): History => ({ past: [], draft, future: [], field: "" });

/** Percorsi dei valori diversi. Un elenco con un numero diverso di voci conta intero. */
function changes(a: unknown, b: unknown, path = ""): string[] {
  if (a === b) return [];
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || (Array.isArray(a) && a.length !== (b as unknown[]).length)) return [path];
  const [x, y] = [a, b] as Record<string, unknown>[];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => changes(x[k], y[k], path ? `${path}.${k}` : k));
}

export function record(h: History, draft: RoomDraft): History {
  const paths = changes(h.draft, draft);
  const field = paths.length === 1 && TYPED.test(paths[0]) ? paths[0] : "";
  if (field && field === h.field) return { ...h, draft, future: [] };
  return { past: [...h.past, h.draft].slice(-MAX_STEPS), draft, future: [], field };
}

export function undo(h: History): History {
  const draft = h.past.at(-1);
  return draft ? { past: h.past.slice(0, -1), draft, future: [h.draft, ...h.future], field: "" } : h;
}

export function redo(h: History): History {
  const [draft, ...future] = h.future;
  return draft ? { past: [...h.past, h.draft], draft, future, field: "" } : h;
}

/** Dove si vede la differenza tra due bozze: campo, passo e punto della pianta. */
export function placeOfChange(from: RoomDraft, to: RoomDraft): { path: string; step: number; point?: string } {
  const path = changes(from, to)[0] ?? "";
  if (path !== "items") return { path, ...placeOf(path, to) };
  // un arredo in più o in meno: è quello che manca nell'elenco più corto
  const [long, short] = from.items.length > to.items.length ? [from, to] : [to, from];
  return { path, step: 1, point: long.items.find((i) => !short.items.some((x) => x.point === i.point))?.point };
}

export function useHistory(initial: RoomDraft) {
  const [h, setH] = useState(() => startHistory(initial));
  return {
    draft: h.draft,
    /** bozze a cui portano Annulla e Ripeti */
    previous: h.past.at(-1),
    next: h.future[0] as RoomDraft | undefined,
    change: (d: RoomDraft) => setH((old) => record(old, d)),
    /** si riparte da questa bozza, senza passi da annullare */
    reset: (d: RoomDraft) => setH(startHistory(d)),
    undo: () => setH(undo),
    redo: () => setH(redo),
  };
}
