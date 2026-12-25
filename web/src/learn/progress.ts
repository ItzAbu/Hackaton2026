// Avanzamento delle lezioni (docs/impara.md): solo in questo browser, mai inviato.

import type { NetworkData } from "../types/api";
import { findTerminal } from "../game/puzzles/network/links";
import { builtData } from "../game/puzzles/network/mounts";
import type { Build } from "./types";

const KEY = "skillescape.learn";
/** Esercizio aperto, uno solo: in sessionStorage, per riprenderlo dopo una ricarica. Sparisce chiudendo la scheda. */
const WORK = "skillescape.learn.work";
const VERSION = 1;

export const STEPS = ["entry", "example", "half", "full", "variant", "recap"] as const;
export type Step = (typeof STEPS)[number];
export const LAST = STEPS.length - 1;

/** step: passo più avanti raggiunto (indice in STEPS); next: giorno del prossimo ripasso, null = nessuno in programma */
export interface LessonProgress { step: number; reviews: number; next: string | null }
export type Progress = Record<string, LessonProgress>;

export const NOT_STARTED: LessonProgress = { step: 0, reviews: 0, next: null };
/** giorni tra la fine della lezione e il primo ripasso, poi tra il primo e il secondo: 2 e 7 dalla fine */
const GAPS = [2, 5];
export const REVIEWS = GAPS.length;

const two = (n: number) => String(n).padStart(2, "0");
/** Giorno di chi legge, non UTC: "2026-12-26" */
function dayOf(now: Date, plus = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export const isDue = (p: LessonProgress, now: Date): boolean => p.next !== null && dayOf(now) >= p.next;

/** Passo raggiunto: non si torna mai indietro. */
export const reach = (p: LessonProgress, step: number): LessonProgress => (step > p.step ? { ...p, step } : p);

/** Variante finale riuscita: lezione chiusa e primo ripasso in programma. Rifarla non sposta le date. */
export const finish = (p: LessonProgress, now: Date): LessonProgress =>
  p.step === LAST ? p : { step: LAST, reviews: 0, next: dayOf(now, GAPS[0]) };

/** Ripasso riuscito. In ritardo si sposta anche quello dopo, così restano distanti. */
export function review(p: LessonProgress, now: Date): LessonProgress {
  const reviews = p.reviews + 1;
  return { ...p, reviews, next: reviews < REVIEWS ? dayOf(now, GAPS[reviews]) : null };
}

const isCount = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;

/** null = dato rovinato: quella lezione riparte da capo */
function clean(v: unknown): LessonProgress | null {
  if (typeof v !== "object" || v === null) return null;
  const { step, reviews, next } = v as Record<string, unknown>;
  if (!isCount(step, LAST) || !isCount(reviews, REVIEWS)) return null;
  if (step < LAST) return { step, reviews: 0, next: null };
  if (reviews === REVIEWS) return { step, reviews, next: null };
  return typeof next === "string" && /^\d{4}-\d\d-\d\d$/.test(next) && !Number.isNaN(Date.parse(next)) ? { step, reviews, next } : null;
}

/** Solo per i browser che non permettono di salvare: vale finché la pagina resta aperta */
let unsaved: Progress | null = null;
export const isSaved = (): boolean => unsaved === null;

export function readProgress(): Progress {
  if (unsaved) return unsaved;
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null") as { v?: unknown; lessons?: unknown } | null;
    if (data?.v !== VERSION || typeof data.lessons !== "object" || !data.lessons) return {};
    return Object.fromEntries(Object.entries(data.lessons).flatMap(([id, v]) => { const p = clean(v); return p ? [[id, p]] : []; }));
  } catch {
    return {};
  }
}

export function saveLesson(id: string, p: LessonProgress): void {
  // si rilegge: un'altra scheda può aver salvato un'altra lezione
  const lessons = { ...readProgress(), [id]: p };
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, lessons }));
    unsaved = null;
  } catch {
    unsaved = lessons;
  }
}

/** null = niente da riprendere: altro esercizio, dato rovinato, o schema cambiato con un aggiornamento del sito */
export function readWork(id: string, data: NetworkData): Build | null {
  try {
    const { id: saved, links, mounted, config } = JSON.parse(sessionStorage.getItem(WORK) ?? "null") as Build & { id: string };
    if (saved !== id || !mounted || !config) return null;
    const built = builtData(data, mounted);
    const fits = links.every((l) => findTerminal(built, l.from) && findTerminal(built, l.to) && data.materials.some((m) => m.id === l.material));
    return fits ? { links, mounted, config } : null;
  } catch {
    return null;
  }
}

/** build null = esercizio finito, non c'è più niente da riprendere */
export function saveWork(id: string, build: Build | null): void {
  try {
    if (build) sessionStorage.setItem(WORK, JSON.stringify({ id, ...build }));
    else sessionStorage.removeItem(WORK);
  } catch {
    // il browser non salva: ricaricando si riparte da capo
  }
}

export function clearProgress(): void {
  unsaved = null;
  saveWork("", null);
  try {
    localStorage.removeItem(KEY);
  } catch {
    // non c'era nulla di salvato
  }
}
