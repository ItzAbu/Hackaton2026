// Stato condiviso delle animazioni di interazione (fuori da React: si legge dentro useFrame).

const CLOSE_S = 0.35;

interface AnimState {
  start: number;
  dur: number;
  end: number;
}

/** Valori letti dalle prop ad ogni frame. */
export interface AnimVal {
  /** 0..1 con easing: aperto/attivo (tiene finché non si rilascia) */
  open: number;
  /** 0..1 lineare durante la fase di ingresso */
  p: number;
  /** secondi dall'inizio */
  t: number;
  /** 1 finché l'animazione è viva, scende a 0 nella chiusura */
  live: number;
}

export const newAnimVal = (): AnimVal => ({ open: 0, p: 0, t: 0, live: 0 });

const states = new Map<string, AnimState>();
const nowS = () => performance.now() / 1000;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function reducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Avvia l'animazione di una prop: entra in durMs, resta attiva holdMs (o finché non si rilascia), poi si richiude. */
export function startAnim(id: string, durMs: number, holdMs: number) {
  const s = nowS();
  states.set(id, { start: s, dur: durMs / 1000, end: s + (durMs + holdMs) / 1000 });
}

/** Richiude tutte le animazioni attive (il pannello è stato chiuso). */
export function releaseAnims() {
  const n = nowS();
  for (const s of states.values()) if (s.end > n) s.end = n;
}

export function clearAnims() {
  states.clear();
}

export function readAnim(id: string, out: AnimVal) {
  const s = states.get(id);
  if (!s) {
    out.open = 0;
    out.p = 0;
    out.t = 0;
    out.live = 0;
    return;
  }
  const n = nowS();
  const p = clamp01((n - s.start) / s.dur);
  let open = p * p * (3 - 2 * p);
  let live = 1;
  if (n > s.end) {
    const o = clamp01((n - s.end) / CLOSE_S);
    if (o >= 1) {
      states.delete(id);
      out.open = 0;
      out.p = 0;
      out.t = 0;
      out.live = 0;
      return;
    }
    open *= 1 - o;
    live = 1 - o;
  }
  out.open = open;
  out.p = p;
  out.t = Math.max(0, n - s.start);
  out.live = live;
}

/** Fogli in arrivo sul clipboard: il volo parte a `start` (secondi). */
export interface SheetJob {
  start: number;
  title: string;
}
export const sheetQueue: SheetJob[] = [];

export function queueSheet(title: string, delayS: number) {
  sheetQueue.push({ start: nowS() + delayS, title });
}

export function nowSeconds() {
  return nowS();
}

const GENERIC_TITLES = ["Promemoria", "Verbale", "Fattura"];
export function genericSheetTitle() {
  return GENERIC_TITLES[Math.floor(Math.random() * GENERIC_TITLES.length)];
}
