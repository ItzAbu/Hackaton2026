/**
 * Navigazione degli enigmi nel visore: pressioni (su, giù, sinistra, destra, Usa, Indietro) e puntatore.
 * Logica pura, senza React né three.js. La correttezza non si calcola qui: la decide solo il server.
 */
import type { Answer, NetworkConfig, NetworkLink, NetworkMounted, Puzzle } from "../../../types/api";
import type { PadPress } from "../../engine/vr/vrState";
import { decimalMark, parseNumber } from "../number";
import type { Draft } from "../types";
import { createLan, lanPress, lanView, resumeLan, type LanState } from "./vrLan";

export const NAV_PRESSES: readonly PadPress[] = ["up", "down", "left", "right", "use", "back"];

export type NavEffect = "close" | "submit" | "hint" | "flat" | "edit" | null;

/** Tastierino numerico: 4 colonne, l'ultima riga ha solo 3 tasti. */
export const KEYPAD = ["7", "8", "9", "del", "4", "5", "6", "neg", "1", "2", "3", "dot", "0", "submit", "hint"] as const;
export type KeypadKey = (typeof KEYPAD)[number];
export const KEYPAD_COLS = 4;
const MAX_DIGITS = 12;

export interface NavState {
  kind: "choice" | "sequence" | "numeric" | "match" | "codefix" | "network" | "flat";
  /** choice/sequence/match: riga (le ultime due sono Invia e Chiedi aiuto); numeric: indice nel tastierino */
  cursor: number;
  /** match: colonna (0 sinistra, 1 destra) */
  col: 0 | 1;
  /** id delle voci (choice: opzioni, sequence: voci, match: colonna sinistra) */
  ids: string[];
  /** match: id della colonna destra */
  rightIds: string[];
  selected: string | null;
  order: string[];
  grabbed: boolean;
  /** numeric: testo digitato (la virgola decimale resta ",") */
  text: string;
  /** match: sinistra -> destra */
  pairs: Record<string, string>;
  held: string | null;
  /** network: cavi o tubi posati, solo da leggere: si posano e si tolgono sulla parete */
  links: NetworkLink[];
  /** network: pezzi montati, solo da leggere come i cavi: nell'elenco vengono prima */
  mounted?: NetworkMounted;
  /** network: configurazione degli apparati e risposta già pronta, si preparano fuori da qui */
  config?: NetworkConfig;
  ready: Answer | null;
  /** network con apparati da configurare: elenco, schede e ping (vrLan.ts) */
  lan?: LanState;
  /** codefix: cosa chiede il server */
  expects: "line" | "line+text" | "code";
  /** codefix: righe di codice (copia, aggiornata dalle modifiche); cursore: righe, poi Invia e Chiedi aiuto */
  lines: string[];
  /** codefix: riga marcata (0-based), oppure null */
  marked: number | null;
  /** codefix: righe modificate (0-based) */
  edited: number[];
  /** testo dell'enigma lungo: in cima alla lista c'è la voce "Leggi tutto" (cursore -1) */
  hasMore: boolean;
  /** pagina intera con il testo completo (Usa o Indietro per tornare) */
  reading: boolean;
}

/** Righe di codice visibili accanto alle risposte: se sono di più si leggono tutte in "Leggi tutto". */
export const CODE_ROWS = { choice: 2, numeric: 4 };
export function codeOf(puzzle: Puzzle): string[] | undefined {
  return puzzle.type === "choice" || puzzle.type === "numeric" ? puzzle.data.code : undefined;
}

/** Oltre questa lunghezza il testo non sta in 3 righe del pannello. */
export const LONG_PROMPT = 90;

export interface NavResult {
  state: NavState;
  effect: NavEffect;
  /** la pressione ha cambiato la risposta (per il conteggio answer_change) */
  changed: boolean;
  /** effetto "edit": riga (1-based, come nel pannello 2D; per la rete la voce dell'elenco) e testo da modificare */
  edit?: { line: number; text: string; label?: string; inputMode?: "decimal" | "text" };
}

export function createNav(puzzle: Puzzle): NavState {
  const nav = createNavBase(puzzle);
  const rows = puzzle.type === "numeric" ? CODE_ROWS.numeric : CODE_ROWS.choice;
  const long = puzzle.prompt.length > LONG_PROMPT || puzzle.prompt.split("\n").length > 2 || (codeOf(puzzle)?.length ?? 0) > rows;
  return nav.kind === "flat" ? nav : { ...nav, hasMore: long };
}

/** Riparte dalla bozza lasciata qui o nel pannello 2D. */
export function resumeNav(nav: NavState, work: Draft | undefined): NavState {
  if (!work) return nav;
  return resumeLan({
    ...nav,
    ids: nav.kind === "sequence" && work.order ? work.order : nav.kind === "network" ? [...Object.keys(work.mounted ?? {}), ...(work.links ?? []).map((_, i) => String(i))] : nav.ids,
    mounted: work.mounted,
    links: work.links ?? nav.links,
    config: work.config,
    ready: work.answer,
    selected: work.selected ?? nav.selected,
    order: work.order ?? nav.order,
    // il testo di una riga da inserire (solo 2D) qui non ha un posto
    text: nav.kind === "numeric" ? work.text ?? "" : nav.text,
    pairs: work.pairs ?? nav.pairs,
    lines: work.lines ?? nav.lines,
    marked: work.marked ?? nav.marked,
    edited: work.edited ?? nav.edited,
  }, work.device);
}

function createNavBase(puzzle: Puzzle): NavState {
  const base: NavState = {
    kind: "flat", cursor: 0, col: 0, ids: [], rightIds: [], selected: null,
    order: [], grabbed: false, text: "", pairs: {}, held: null, links: [], ready: null,
    expects: "line", lines: [], marked: null, edited: [], hasMore: false, reading: false,
  };
  switch (puzzle.type) {
    case "choice": {
      const ids = (puzzle.data.options ?? []).map((o) => o.id);
      return { ...base, kind: "choice", ids };
    }
    case "sequence": {
      const ids = (puzzle.data.items ?? []).map((o) => o.id);
      return { ...base, kind: "sequence", ids, order: ids.slice() };
    }
    case "numeric":
      return { ...base, kind: "numeric" };
    case "match":
      return {
        ...base, kind: "match",
        ids: (puzzle.data.left ?? []).map((o) => o.id),
        rightIds: (puzzle.data.right ?? []).map((o) => o.id),
      };
    case "code-fix":
      return { ...base, kind: "codefix", expects: puzzle.data.expects, lines: puzzle.data.code.slice() };
    case "network":
      return { ...base, kind: "network", lan: createLan(puzzle.data) };
    default:
      return base;
  }
}

/** codefix: applica il testo scritto alla riga (1-based) e la segna come modificata. */
export function applyEdit(s: NavState, line: number, text: string): NavState {
  const i = line - 1;
  if (s.lan) return lanView(s).rows[i]?.write?.(s, text) ?? s;
  if (s.kind !== "codefix" || i < 0 || i >= s.lines.length) return s;
  const lines = s.lines.slice();
  lines[i] = text;
  const edited = s.edited.includes(i) ? s.edited : [...s.edited, i];
  return { ...s, lines, edited, marked: s.expects === "line+text" ? i : s.marked };
}

/** Righe di una lista (voci): per match è il massimo tra le due colonne. */
export function listRows(s: NavState): number {
  return s.kind === "match" ? Math.max(s.ids.length, s.rightIds.length) : s.ids.length;
}

/** Risposta completa nel formato del server, oppure null se non è ancora inviabile. */
export function getAnswer(s: NavState): Answer | null {
  switch (s.kind) {
    case "choice":
      return s.selected ? { optionId: s.selected } : null;
    case "sequence":
      return { order: s.order.slice() };
    case "numeric": {
      const n = parseNumber(s.text);
      return n === null ? null : { value: n };
    }
    case "match": {
      if (s.ids.length === 0 || !s.ids.every((id) => s.pairs[id])) return null;
      return { pairs: s.ids.map((id) => [id, s.pairs[id]] as [string, string]) };
    }
    case "codefix": {
      if (s.expects === "code") return { code: s.lines.slice() };
      if (s.marked === null) return null;
      if (s.expects === "line") return { line: s.marked + 1 };
      const text = s.lines[s.marked];
      return s.edited.includes(s.marked) && text.trim() !== "" ? { line: s.marked + 1, text } : null;
    }
    case "network":
      return s.ready;
    default:
      return null;
  }
}

const none = (state: NavState): NavResult => ({ state, effect: null, changed: false });

export function navPress(s: NavState, p: PadPress): NavResult {
  if (s.reading) return p === "use" || p === "back" ? { state: { ...s, reading: false }, effect: null, changed: false } : none(s);
  if (s.lan && s.lan.page.id !== "main") return lanPress(s, p);
  if (s.hasMore) {
    if (s.cursor === -1) {
      if (p === "use") return { state: { ...s, reading: true }, effect: null, changed: false };
      if (p === "down") return none({ ...s, cursor: 0 });
      if (p !== "back") return none(s);
    } else if (p === "up" && !s.grabbed && (s.kind === "numeric" ? s.cursor < KEYPAD_COLS : s.cursor === 0)) {
      return none({ ...s, cursor: -1 });
    }
  }
  if (p === "back") return { state: s, effect: "close", changed: false };
  switch (s.kind) {
    case "network":
      return s.lan ? lanPress(s, p) : pressList(s, p);
    case "choice":
    case "sequence":
      return pressList(s, p);
    case "numeric":
      return pressNumeric(s, p);
    case "match":
      return pressMatch(s, p);
    case "codefix":
      return pressCodeFix(s, p);
    default:
      return p === "use" ? { state: s, effect: "flat", changed: false } : none(s);
  }
}

/** Puntatore WebXR: porta il cursore sulla riga puntata; con una voce presa la trascina fin lì. */
export function pointTo(s: NavState, cursor: number, col: 0 | 1 = s.col): NavResult {
  if (s.reading) return none(s);
  if (!(s.kind === "sequence" && s.grabbed)) {
    return none(cursor === s.cursor && col === s.col ? s : { ...s, cursor, col });
  }
  if (cursor < 0 || cursor >= s.ids.length) return none(s);
  let r = none(s);
  while (r.state.cursor !== cursor) {
    const step = navPress(r.state, cursor < r.state.cursor ? "up" : "down");
    r = { ...step, changed: true };
  }
  return r;
}

function pressList(s: NavState, p: PadPress): NavResult {
  const n = s.ids.length;
  const total = n + 2;
  const onItem = s.cursor < n;
  if (p === "up" || p === "down") {
    const d = p === "up" ? -1 : 1;
    if (s.kind === "sequence" && s.grabbed && onItem) {
      const to = s.cursor + d;
      if (to < 0 || to >= n) return none(s);
      const order = s.order.slice();
      [order[s.cursor], order[to]] = [order[to], order[s.cursor]];
      return { state: { ...s, order, ids: order, cursor: to }, effect: null, changed: true };
    }
    const cursor = Math.max(0, Math.min(total - 1, s.cursor + d));
    return none(cursor === s.cursor ? s : { ...s, cursor });
  }
  if (p !== "use") return none(s);
  if (s.cursor === n) return { state: { ...s, grabbed: false }, effect: "submit", changed: false };
  if (s.cursor === n + 1) return { state: s, effect: "hint", changed: false };
  if (s.kind === "network") return none(s);
  if (s.kind === "choice") {
    const selected = s.ids[s.cursor];
    return { state: { ...s, selected }, effect: null, changed: selected !== s.selected };
  }
  return { state: { ...s, grabbed: !s.grabbed }, effect: null, changed: false };
}

function pressNumeric(s: NavState, p: PadPress): NavResult {
  const c = s.cursor;
  const last = KEYPAD.length - 1;
  switch (p) {
    case "left": return none(c % KEYPAD_COLS > 0 ? { ...s, cursor: c - 1 } : s);
    case "right": return none(c % KEYPAD_COLS < KEYPAD_COLS - 1 && c < last ? { ...s, cursor: c + 1 } : s);
    case "up": return none(c >= KEYPAD_COLS ? { ...s, cursor: c - KEYPAD_COLS } : s);
    case "down": return none(c + KEYPAD_COLS <= last ? { ...s, cursor: c + KEYPAD_COLS }
      : c < last - ((last) % KEYPAD_COLS) ? { ...s, cursor: last } : s);
    case "use": break;
    default: return none(s);
  }
  const key = KEYPAD[c];
  if (key === "submit") return { state: s, effect: "submit", changed: false };
  if (key === "hint") return { state: s, effect: "hint", changed: false };
  let text = s.text;
  if (key === "del") text = text.slice(0, -1);
  else if (key === "neg") text = text.startsWith("-") ? text.slice(1) : "-" + text;
  else if (key === "dot") {
    if (/[.,]/.test(text)) return none(s);
    text = (text === "" || text === "-" ? text + "0" : text) + decimalMark();
  } else {
    if (text.replace("-", "").length >= MAX_DIGITS) return none(s);
    if (text === "0") text = key;
    else if (text === "-0") text = "-" + key;
    else text += key;
  }
  return { state: { ...s, text }, effect: null, changed: text !== s.text };
}

function pressMatch(s: NavState, p: PadPress): NavResult {
  const rows = listRows(s);
  const onList = s.cursor < rows;
  if (p === "up" || p === "down") {
    const cursor = Math.max(0, Math.min(rows + 1, s.cursor + (p === "up" ? -1 : 1)));
    return none(cursor === s.cursor ? s : { ...s, cursor });
  }
  if (p === "left" || p === "right") {
    const col = p === "left" ? 0 : 1;
    return none(onList && col !== s.col ? { ...s, col } : s);
  }
  if (p !== "use") return none(s);
  if (s.cursor === rows) return { state: s, effect: "submit", changed: false };
  if (s.cursor === rows + 1) return { state: s, effect: "hint", changed: false };
  if (s.col === 0) {
    const id = s.ids[s.cursor];
    if (!id) return none(s);
    if (s.held === id) return none({ ...s, held: null });
    const pairs = { ...s.pairs };
    const had = id in pairs;
    delete pairs[id];
    return { state: { ...s, pairs, held: id }, effect: null, changed: had };
  }
  const right = s.rightIds[s.cursor];
  if (!right || !s.held) return none(s);
  const pairs: Record<string, string> = {};
  for (const [l, r] of Object.entries(s.pairs)) if (r !== right) pairs[l] = r;
  pairs[s.held] = right;
  return { state: { ...s, pairs, held: null }, effect: null, changed: true };
}

function pressCodeFix(s: NavState, p: PadPress): NavResult {
  const n = s.lines.length;
  if (p === "up" || p === "down") {
    const cursor = Math.max(0, Math.min(n + 1, s.cursor + (p === "up" ? -1 : 1)));
    return none(cursor === s.cursor ? s : { ...s, cursor });
  }
  if (p !== "use") return none(s);
  if (s.cursor === n) return { state: s, effect: "submit", changed: false };
  if (s.cursor === n + 1) return { state: s, effect: "hint", changed: false };
  if (s.cursor >= n) return none(s);
  if (s.expects === "line") {
    return { state: { ...s, marked: s.cursor }, effect: null, changed: s.marked !== s.cursor };
  }
  const marked = s.expects === "line+text" ? s.cursor : s.marked;
  return {
    state: { ...s, marked }, effect: "edit", changed: false,
    edit: { line: s.cursor + 1, text: s.lines[s.cursor] },
  };
}
