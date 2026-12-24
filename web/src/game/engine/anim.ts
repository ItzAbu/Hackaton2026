import { tr, trKey } from "../text";
// Stato condiviso delle animazioni di interazione (fuori da React: si legge dentro useFrame).

const CLOSE_S = 0.25;
/** le linee temporali dei gesti sono scritte in "secondi di animazione": scorrono al doppio della velocità reale */
const TIME_SCALE = 2;
/** solo prove in sviluppo: rallenta le linee temporali dei gesti (1 = normale) */
export const devTime = { slow: 1 };
const easeOutCubic = (x: number) => 1 - (1 - x) * (1 - x) * (1 - x);

/** Pennarello in mano alla destra: id della lavagna a cui è stato preso (scritto dalle mani, letto dalla lavagna). */
export const markerHeld: { id: string | null } = { id: null };

interface AnimState {
  start: number;
  dur: number;
  end: number;
  /** tipo di prop: le mani lo usano per scegliere il gesto */
  kind?: string;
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
export function startAnim(id: string, durMs: number, holdMs: number, kind?: string) {
  const s = nowS();
  states.set(id, { start: s, dur: durMs / 1000, end: s + (durMs + holdMs) / 1000, kind });
}

/** Richiude tutte le animazioni attive (il pannello è stato chiuso). */
export function releaseAnims() {
  const n = nowS();
  for (const s of states.values()) if (s.end > n) s.end = n;
}

const breakerId = (puzzleId: string) => `breaker:${puzzleId}`;

/** Leva del quadro: sale al clic e resta su in attesa dell'esito. false se è già su: un clic, una prova. */
export function raiseBreaker(puzzleId: string): boolean {
  const s = states.get(breakerId(puzzleId));
  if (s && nowS() < s.end) return false;
  startAnim(breakerId(puzzleId), reducedMotion() ? 1 : 140, 4000);
  return true;
}

/** Prova sbagliata: la leva scatta giù. Senza questa chiamata scende da sola dopo 4 s, se l'impianto non è risolto. */
export function tripBreaker(puzzleId: string) {
  const s = states.get(breakerId(puzzleId));
  if (s) s.end = Math.min(s.end, nowS());
}

export const readBreaker = (puzzleId: string, out: AnimVal) => readAnim(breakerId(puzzleId), out);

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
  let open = easeOutCubic(p);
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
  out.t = (Math.max(0, n - s.start) * TIME_SCALE) / devTime.slow;
  out.live = live;
}

/** Fase 0..1 con easing tra t0 e t1 secondi dall'inizio; scende a 0 nella chiusura. */
export function phase(a: AnimVal, t0: number, t1: number) {
  const x = clamp01((a.t - t0) / (t1 - t0));
  return x * x * (3 - 2 * x) * a.live;
}

/** Gesto in corso per le mani: tipo di prop, secondi dall'inizio, 1 finché vivo e poi 0 nella chiusura. */
export interface CueVal {
  kind: string | null;
  t: number;
  live: number;
}
export const newCueVal = (): CueVal => ({ kind: null, t: 0, live: 0 });

export function readCue(out: CueVal) {
  const n = nowS();
  let best: AnimState | null = null;
  for (const s of states.values()) {
    if (!s.kind || n > s.end + CLOSE_S) continue;
    if (!best || s.start > best.start) best = s;
  }
  if (!best) {
    out.kind = null;
    out.t = 0;
    out.live = 0;
    return;
  }
  out.kind = best.kind ?? null;
  out.t = (Math.max(0, n - best.start) * TIME_SCALE) / devTime.slow;
  out.live = n > best.end ? 1 - clamp01((n - best.end) / CLOSE_S) : 1;
}

/** Fogli in arrivo sul clipboard: il volo parte a `start` (secondi). */
export interface SheetJob {
  start: number;
  title: string;
}
export const sheetQueue: SheetJob[] = [];

export function queueSheet(title: string, delayS: number) {
  sheetQueue.length = 0; // un solo foglio alla volta: quelli non consumati si scartano
  sheetQueue.push({ start: nowS() + delayS, title });
}

export function nowSeconds() {
  return nowS();
}

const GENERIC_TITLES = [trKey("Promemoria"), trKey("Verbale"), trKey("Fattura")];
export function genericSheetTitle() {
  return tr(GENERIC_TITLES[Math.floor(Math.random() * GENERIC_TITLES.length)]);
}

/** Dove sta la matassa in mano, nella camera delle mani: la scrive Hands, la legge il cavo della parete. */
export const heldSpot = { x: -0.2, y: -0.09, z: -0.5 };
