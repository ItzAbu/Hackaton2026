/**
 * Disegno del pannello enigma su canvas 2D (funzione pura: riceve ctx e stato).
 * Si lavora in coordinate 1024x683; il canvas è grande il doppio (SCALE) per la nitidezza nel visore.
 * Stile leggibile: fondo chiaro opaco, testo scuro; le righe lunghe si rimpiccioliscono fino a 26 px prima dei puntini.
 */
import type { Puzzle } from "../../../types/api";
import { KB_CHARS, KB_SPECIAL, type KbState } from "./vrKeyboard";
import { CODE_ROWS, codeOf, KEYPAD, KEYPAD_COLS, listRows, type NavState } from "./vrNav";
import { linkName, nodeName, pieceOf } from "../network/links";
import { builtData } from "../network/mounts";
import { decimalMark, parseNumber } from "../number";
import { lanView, type LanRow, type LanView } from "./vrLan";
import { tr, trKey } from "../../text";

export const SCALE = 2;
export const W = 1024;
export const H = 683;
export const PANEL_W = W * SCALE;
export const PANEL_H = H * SCALE;

export interface PanelStatus { kind: "ok" | "err" | "info"; text: string }

export interface PanelModel {
  puzzle: Puzzle;
  nav: NavState;
  status: PanelStatus | null;
  hint: string | null;
  solved: boolean;
  /** tempo rimasto nella stanza, in alto a destra */
  clock?: string;
  /** prima riga visibile: non dipende dal cursore, altrimenti la lista scapperebbe sotto il raggio */
  scroll?: number;
  /** scrittura di una riga in corso; system: c'è la tastiera del visore, niente tasti disegnati */
  keyboard?: KbState & { hover: string | null; system: boolean; label?: string };
}

/** Zona cliccabile in coordinate logiche (W x H). */
export interface Zone { x: number; y: number; w: number; h: number; cursor: number; col?: 0 | 1; key?: string }
export interface PanelLayout { zones: Zone[]; maxScroll: number }

// raccolta durante il disegno, azzerata a ogni drawPanel
let layout: PanelLayout = { zones: [], maxScroll: 0 };

function zone(x: number, y: number, w: number, h: number, cursor: number, col?: 0 | 1, key?: string): void {
  layout.zones.push({ x, y, w, h, cursor, col, key });
}

function firstRow(m: PanelModel, total: number, visible: number): number {
  layout.maxScroll = Math.max(0, total - visible);
  return Math.max(0, Math.min(m.scroll ?? 0, layout.maxScroll));
}

// colori di styles/design-tokens.css (il canvas non legge le variabili CSS); giallo solo per la voce puntata adesso
export const C = {
  bg: "#ffffff", ink: "#0b1f4d", border: "#0b1f4d", accent: "#0d4a94", cursor: "#f5c400",
  selected: "#1565c0", grabbed: "#0d4a94", ok: "#1c6841", err: "#a3261b", dim: "#3c4860", btn: "#f3f5f3",
  bar: "#0b1f4d", edge: "#6d7671",
};
export const SANS = "Barlow, Arial, Helvetica, sans-serif";
const MONO = "Consolas, 'Courier New', monospace";
const PAD = 32;
const ROW_H = 60;
const ROW_STEP = ROW_H + 4;
const LIST_BOTTOM = 560;
const BAR_Y = 643;
const MAX_PROMPT_LINES = 3;
const READ_ROWS = 10;

function font(ctx: CanvasRenderingContext2D, px: number, weight: "normal" | "600" | "bold" = "normal", mono = false): void {
  ctx.font = `${weight === "normal" ? "" : weight + " "}${px}px ${mono ? MONO : SANS}`;
}

/** Taglia con i puntini finché sta in maxW. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

const MIN_PX = 26;
/** Imposta il carattere più grande (fino a px) con cui il testo sta in maxW, poi taglia con i puntini. */
function shrink(ctx: CanvasRenderingContext2D, text: string, maxW: number, px: number, weight: "normal" | "600" | "bold", mono = false): string {
  font(ctx, px, weight, mono);
  const w = ctx.measureText(text).width;
  if (w > maxW) font(ctx, Math.max(MIN_PX, Math.floor((px * maxW) / w)), weight, mono);
  return fit(ctx, text, maxW);
}

/** A capo automatico, al massimo maxLines righe (l'ultima con i puntini se serve). */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? cur + " " + word : word;
      if (cur && ctx.measureText(next).width > maxW) { lines.push(cur); cur = word; } else cur = next;
    }
    lines.push(cur);
  }
  if (lines.length <= maxLines) return lines;
  const out = lines.slice(0, maxLines);
  out[maxLines - 1] = fit(ctx, out[maxLines - 1] + " …", maxW);
  return out;
}

function optionText(puzzle: Puzzle, side: "main" | "right", id: string): string {
  const list = puzzle.type === "choice" ? puzzle.data.options
    : puzzle.type === "sequence" ? puzzle.data.items
    : puzzle.type === "match" ? (side === "right" ? puzzle.data.right : puzzle.data.left)
    : [];
  return (list ?? []).find((o) => o.id === id)?.text ?? id;
}

interface RowStyle { fill?: string; bold?: boolean; center?: boolean; color?: string }

function row(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, atCursor: boolean, st: RowStyle = {}): void {
  ctx.fillStyle = st.fill ?? C.btn;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.edge;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (atCursor) {
    ctx.fillStyle = st.fill === C.grabbed ? C.grabbed : C.cursor; // la voce presa si deve distinguere
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.border;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  }
  const pad = st.center ? 6 : 14;
  const weight = st.bold ?? atCursor ? "bold" : "600";
  const label = shrink(ctx, text, w - pad * 2, 44, weight);
  // testo bianco sui fondi blu; la voce puntata è gialla, tranne quella presa
  const onBlue = st.fill === C.grabbed || (st.fill === C.selected && !atCursor);
  ctx.fillStyle = onBlue ? "#ffffff" : st.color ?? C.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = st.center ? "center" : "left";
  const tx = st.center ? x + w / 2 : x + pad;
  if (label !== text) {
    // non ci sta nemmeno al minimo: due righe, altrimenti si perde la fine della risposta
    wrap(ctx, text, w - pad * 2, 2).forEach((l, i) => ctx.fillText(l, tx, y + h / 2 - 13 + i * 27));
  } else ctx.fillText(label, tx, y + h / 2 + 1);
  ctx.textAlign = "left";
}

const MORE = trKey("Leggi tutto");
/** Righe visibili: "Leggi tutto" (se c'è) conta come riga 0 e ha cursore -1. */
function offset(nav: NavState): number { return nav.hasMore ? 1 : 0; }

function visibleRows(top: number, rowH = ROW_H): number {
  return Math.max(2, Math.floor((LIST_BOTTOM - top) / (rowH + 4)));
}

export function drawPanel(ctx: CanvasRenderingContext2D, m: PanelModel): PanelLayout {
  const { puzzle, nav } = m;
  layout = { zones: [], maxScroll: 0 };
  const innerW = W - PAD * 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, PANEL_W, PANEL_H);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.edge;
  ctx.strokeRect(2, 2, W - 4, H - 4);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // titolo
  font(ctx, 56);
  ctx.fillStyle = C.ink;
  const clockW = m.clock ? ctx.measureText(m.clock).width + 24 : 0;
  ctx.fillText(shrink(ctx, m.keyboard?.label ?? puzzle.title, innerW - clockW, 56, "normal"), PAD, 50);
  if (m.clock) {
    ctx.textAlign = "right";
    ctx.fillText(m.clock, W - PAD, 50);
    ctx.textAlign = "left";
  }

  if (m.keyboard) {
    drawKeyboard(ctx, m.keyboard);
    return layout;
  }

  if (nav.reading) {
    font(ctx, 44, "600");
    const text = wrap(ctx, puzzle.prompt, innerW, Infinity);
    const all = [...text, ...(codeOf(puzzle) ?? [])];
    const start = firstRow(m, all.length, READ_ROWS);
    ctx.fillStyle = C.ink;
    all.slice(start, start + READ_ROWS).forEach((l, i) => {
      const mono = start + i >= text.length;
      ctx.fillText(shrink(ctx, l, innerW, mono ? 40 : 44, mono ? "normal" : "600", mono), PAD, 118 + i * 52);
    });
    scrollMarks(ctx, start, all.length, READ_ROWS, 92);
    drawBar(ctx, tr("Grilletto o B/Y: torna all'enigma. Levetta destra scorri"), 32);
    return layout;
  }

  // testo dell'enigma; nelle pagine della rete c'è il titolo della pagina
  const lan = nav.lan ? lanView(nav) : null;
  if (lan?.title) {
    drawLanPage(ctx, m, lan);
    return layout;
  }
  font(ctx, 44, "600");
  ctx.fillStyle = C.ink;
  const prompt = wrap(ctx, puzzle.prompt, innerW, lan ? 2 : MAX_PROMPT_LINES);
  prompt.forEach((l, i) => ctx.fillText(l, PAD, 112 + i * 52));
  const y = 112 + (prompt.length - 1) * 52 + 38;

  if (nav.kind === "flat") {
    font(ctx, 44, "bold");
    ctx.fillStyle = C.err;
    wrap(ctx, tr("Questo enigma non si risolve nel visore: esci dalla VR per rispondere"), innerW, 4).forEach((l, i) => ctx.fillText(l, PAD, y + 30 + i * 52));
    drawBottom(ctx, m);
    return layout;
  }

  const code = codeOf(puzzle);

  if (nav.kind === "numeric") {
    drawNumeric(ctx, m, y, code);
  } else {
    let top = y;
    if (code && code.length > 0) {
      font(ctx, 40, "normal", true);
      ctx.fillStyle = C.ink;
      const lines = code.slice(0, CODE_ROWS.choice);
      lines.forEach((l, i) => ctx.fillText(shrink(ctx, l, innerW, 40, "normal", true), PAD, top + 20 + i * 46));
      top += lines.length * 46 + 6;
    }
    if (nav.kind === "codefix") drawCodeFix(ctx, m, top);
    else if (nav.kind === "match") drawMatch(ctx, m, top);
    else if (lan) drawLan(ctx, m, lan, top);
    else drawList(ctx, m, top);
  }
  drawBottom(ctx, m, lan?.note);
  return layout;
}

/** Riga "Leggi tutto" in cima alla lista (cursore -1). */
function moreRow(ctx: CanvasRenderingContext2D, nav: NavState, yy: number): void {
  zone(PAD, yy, W - PAD * 2, ROW_H, -1);
  row(ctx, PAD, yy, W - PAD * 2, ROW_H, tr(MORE), nav.cursor === -1, { center: true, bold: true });
}

function drawList(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav, puzzle } = m;
  const n = nav.ids.length;
  const net = puzzle.type === "network" ? builtData(puzzle.data, nav.mounted) : null, pieces = Object.keys(nav.mounted ?? {});
  if (net && nav.links.length === 0) {
    const { one } = pieceOf(net.system);
    ctx.fillStyle = C.ink;
    ctx.fillText(shrink(ctx, net.mounts && n === 0 ? tr("Nessun pezzo montato. Chiudi e prendi i pezzi dal banco.") : tr("Nessun {0} posato. Chiudi e posa i {1} sulla parete.", one, pieceOf(net.system).many), W - PAD * 2, 44, "normal"), PAD, top + ROW_H / 2);
    top += ROW_STEP;
  }
  const off = offset(nav);
  const total = n + 2 + off;
  const visible = visibleRows(top);
  const start = firstRow(m, total, visible);
  const x = PAD, w = W - PAD * 2;
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    zone(x, yy, w, ROW_H, i);
    if (i === n) {
      row(ctx, x, yy, w, ROW_H, m.solved ? tr("Fatto") : net ? pieceOf(net.system).send : tr("Invia"), at, { center: true, bold: true, color: m.solved ? C.dim : C.ink });
    } else if (i === n + 1) {
      row(ctx, x, yy, w, ROW_H, tr("Chiedi aiuto"), at, { center: true });
    } else {
      if (net) {
        const node = net.nodes.find((x) => x.id === pieces[i]), k = i - pieces.length;
        row(ctx, x, yy, w, ROW_H, node ? `${nodeName(net, node)}: ${net.mounts?.find((x) => x.id === node.id)?.label}` : `${k + 1}. ${linkName(net, nav.links[k])}`, at);
        continue;
      }
      const id = nav.ids[i];
      const text = optionText(puzzle, "main", id);
      if (nav.kind === "choice") {
        const sel = nav.selected === id;
        row(ctx, x, yy, w, ROW_H, `${sel ? "(•)" : "( )"} ${text}`, at, { fill: sel ? C.selected : undefined });
      } else {
        const grabbed = nav.grabbed && at;
        row(ctx, x, yy, w, ROW_H, `${i + 1}. ${text}`, at, { fill: grabbed ? C.grabbed : undefined, bold: grabbed || at });
      }
    }
  }
  scrollMarks(ctx, start, total, visible, top);
}

function drawLanPage(ctx: CanvasRenderingContext2D, m: PanelModel, lan: LanView): void {
  font(ctx, 36, "600");
  ctx.fillStyle = C.ink;
  const title = wrap(ctx, lan.title!, W - PAD * 2, 2);
  title.forEach((l, i) => ctx.fillText(l, PAD, 108 + i * 42));
  drawLan(ctx, m, lan, 108 + title.length * 42);
  drawBottom(ctx, m, lan.note, tr("Grilletto: scegli. B o Y: torna indietro. Levetta destra: scorri"));
}

/** Voci della rete, su una o due colonne; in cima alla prima pagina c'è "Leggi tutto". */
function drawLan(ctx: CanvasRenderingContext2D, m: PanelModel, { rows, cols, title }: LanView, top: number): void {
  const { nav } = m;
  const off = title ? 0 : offset(nav);
  const total = Math.ceil(rows.length / cols) + off;
  const visible = visibleRows(top);
  const start = firstRow(m, total, visible);
  const w = (W - PAD * 2 - (cols - 1) * 12) / cols;
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    for (let c = 0; c < cols; c++) {
      const i = (j - off) * cols + c;
      if (rows[i]) lanRow(ctx, PAD + c * (w + 12), yy, w, rows[i], i, i === nav.cursor, m.solved);
    }
  }
  scrollMarks(ctx, start, total, visible, top);
}

function lanRow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, r: LanRow, i: number, at: boolean, solved: boolean): void {
  const color = r.tone === "err" ? C.err : r.tone === "ok" ? C.ok : r.dim || (r.send && solved) ? C.dim : C.ink;
  const text = r.send && solved ? tr("Fatto") : r.on === undefined ? r.text : `${r.on ? "(•)" : "( )"} ${r.text}`;
  if (!r.info) zone(x, y, w, ROW_H, i);
  if (!r.info && !r.sub) return row(ctx, x, y, w, ROW_H, text, at, { color, center: r.center, fill: r.on ? C.selected : undefined });
  if (!r.info) row(ctx, x, y, w, ROW_H, "", at);
  ctx.textBaseline = "middle";
  // le righe solo da leggere non hanno riquadro: se non stanno su una riga vanno a capo
  font(ctx, 30, "bold");
  const lines = r.sub ? [shrink(ctx, text, w - 28, 30, "bold"), shrink(ctx, r.sub, w - 28, 28, "600")] : wrap(ctx, text, w - 28, 2);
  lines.forEach((l, k) => {
    font(ctx, k && r.sub ? 26 : 30, k && r.sub ? "600" : "bold");
    if (r.sub) shrink(ctx, l, w - 28, k ? 26 : 30, k ? "600" : "bold");
    ctx.fillStyle = color;
    ctx.fillText(l, x + 14, lines.length === 1 ? y + ROW_H / 2 : y + 17 + k * 29);
  });
}

function drawCodeFix(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav } = m;
  const n = nav.lines.length;
  const off = offset(nav);
  const total = n + 2 + off;
  const visible = Math.min(5, visibleRows(top));
  const start = firstRow(m, total, visible);
  const x = PAD, w = W - PAD * 2;
  const numW = String(n).length;
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    zone(x, yy, w, ROW_H, i);
    if (i === n) { row(ctx, x, yy, w, ROW_H, m.solved ? tr("Fatto") : tr("Invia"), at, { center: true, bold: true, color: m.solved ? C.dim : C.ink }); continue; }
    if (i === n + 1) { row(ctx, x, yy, w, ROW_H, tr("Chiedi aiuto"), at, { center: true }); continue; }
    const marked = nav.marked === i;
    ctx.fillStyle = at ? C.cursor : marked ? C.selected : C.btn;
    ctx.fillRect(x, yy, w, ROW_H);
    if (marked || at) {
      const lw = 4;
      ctx.lineWidth = lw;
      ctx.strokeStyle = C.border;
      ctx.strokeRect(x + lw / 2, yy + lw / 2, w - lw, ROW_H - lw);
    }
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (nav.edited.includes(i)) { font(ctx, 40, "bold"); ctx.fillStyle = marked && !at ? "#ffffff" : C.accent; ctx.fillText("✎", x + 8, yy + ROW_H / 2 + 1); }
    ctx.fillStyle = marked && !at ? "#ffffff" : C.ink;
    const label = `${String(i + 1).padStart(numW, " ")} ${nav.lines[i]}`;
    ctx.fillText(shrink(ctx, label, w - 64, 40, at || marked ? "bold" : "normal", true), x + 48, yy + ROW_H / 2 + 1);
  }
  scrollMarks(ctx, start, total, visible, top);
}

function scrollMarks(ctx: CanvasRenderingContext2D, start: number, total: number, visible: number, top: number): void {
  font(ctx, 44, "bold");
  ctx.fillStyle = C.dim;
  ctx.textAlign = "right";
  if (start > 0) ctx.fillText("^", W - 10, top + 14);
  if (start + visible < total) ctx.fillText("v", W - 10, top + visible * ROW_STEP - 14);
  ctx.textAlign = "left";
}

function drawMatch(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav, puzzle } = m;
  const rows = listRows(nav);
  const off = offset(nav);
  const total = rows + 2 + off;
  const visible = visibleRows(top);
  const start = firstRow(m, total, visible);
  const colW = (W - PAD * 2 - 24) / 2;
  const matchedRight = new Set(Object.values(nav.pairs));
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    if (i >= rows) {
      const label = i === rows ? (m.solved ? tr("Fatto") : tr("Invia")) : tr("Chiedi aiuto");
      zone(PAD, yy, W - PAD * 2, ROW_H, i);
      row(ctx, PAD, yy, W - PAD * 2, ROW_H, label, at, { center: true, bold: i === rows });
      continue;
    }
    const lid = nav.ids[i];
    if (lid) {
      const paired = nav.pairs[lid];
      const held = nav.held === lid;
      const mark = paired ? ` > ${optionText(puzzle, "right", paired)}` : "";
      zone(PAD, yy, colW, ROW_H, i, 0);
      row(ctx, PAD, yy, colW, ROW_H, optionText(puzzle, "main", lid) + mark, at && nav.col === 0, {
        fill: held ? C.grabbed : paired ? C.selected : undefined,
      });
    }
    const rid = nav.rightIds[i];
    if (rid) {
      zone(PAD + colW + 24, yy, colW, ROW_H, i, 1);
      row(ctx, PAD + colW + 24, yy, colW, ROW_H, optionText(puzzle, "right", rid), at && nav.col === 1, {
        fill: matchedRight.has(rid) ? C.selected : undefined,
      });
    }
  }
  scrollMarks(ctx, start, total, visible, top);
}

const KEY_LABEL: Record<string, string> = { del: trKey("Canc"), neg: "±", submit: trKey("Invia"), hint: trKey("Aiuto") };

function drawNumeric(ctx: CanvasRenderingContext2D, m: PanelModel, top: number, code: string[] | undefined): void {
  const { nav, puzzle } = m;
  const unit = puzzle.type === "numeric" ? puzzle.data.unit : undefined;
  const off = offset(nav);
  if (off) { moreRow(ctx, nav, top); top += ROW_STEP; }
  // display a sinistra
  const lw = 400;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(PAD, top, lw, ROW_H);
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.border;
  ctx.strokeRect(PAD + 2, top + 2, lw - 4, ROW_H - 4);
  font(ctx, 44, "bold");
  ctx.fillStyle = parseNumber(nav.text) === null && nav.text !== "" ? C.err : C.ink;
  ctx.textAlign = "right";
  ctx.fillText(fit(ctx, (nav.text || "0") + (unit ? " " + unit : ""), lw - 24), PAD + lw - 12, top + ROW_H / 2 + 1);
  ctx.textAlign = "left";
  if (code && code.length > 0) {
    font(ctx, 40, "normal", true);
    ctx.fillStyle = C.ink;
    code.slice(0, CODE_ROWS.numeric).forEach((l, i) => ctx.fillText(shrink(ctx, l, lw, 40, "normal", true), PAD, top + 100 + i * 46));
  }
  // tastierino a destra
  const kx = PAD + lw + 24;
  const gap = 6;
  const kw = (W - PAD - kx - gap * (KEYPAD_COLS - 1)) / KEYPAD_COLS;
  const kh = off ? 48 : ROW_H;
  KEYPAD.forEach((key, i) => {
    const r = Math.floor(i / KEYPAD_COLS), c = i % KEYPAD_COLS;
    const label = key === "dot" ? decimalMark() : KEY_LABEL[key] ? tr(KEY_LABEL[key]) : key;
    zone(kx + c * (kw + gap), top + r * (kh + gap), kw, kh, i);
    row(ctx, kx + c * (kw + gap), top + r * (kh + gap), kw, kh, label, i === nav.cursor, {
      center: true, bold: true, color: key === "submit" && m.solved ? C.dim : C.ink,
    });
  });
}

function drawBottom(ctx: CanvasRenderingContext2D, m: PanelModel, note?: string, footer = tr("Grilletto: scegli. B o Y: chiudi. Levetta destra: scorri")): void {
  const innerW = W - PAD * 2;
  // esito e aiuto
  const lines: { text: string; color: string; bold: boolean; px?: number }[] = [];
  if (m.status) {
    lines.push({
      text: m.status.text, bold: true,
      color: m.status.kind === "ok" ? C.ok : m.status.kind === "err" ? C.err : C.accent,
    });
  }
  if (note) {
    font(ctx, 36, "bold");
    wrap(ctx, note, innerW, 2).forEach((text) => lines.push({ text, color: C.err, bold: true, px: 36 }));
  }
  if (m.hint && lines.length < 2) {
    font(ctx, 44, "normal");
    const room = 2 - lines.length;
    wrap(ctx, tr("Aiuto: ") + m.hint, innerW, room).forEach((t) => lines.push({ text: t, color: C.ink, bold: false }));
  }
  lines.slice(0, 2).forEach((l, i) => {
    font(ctx, l.px ?? 44, l.bold ? "bold" : "normal");
    ctx.fillStyle = l.color;
    ctx.textBaseline = "middle";
    ctx.fillText(fit(ctx, l.text, innerW), PAD, LIST_BOTTOM + 20 + i * 42);
  });
  // riga istruzione in basso, su fondo scuro
  drawBar(ctx, footer, 32);
}

function drawBar(ctx: CanvasRenderingContext2D, footer: string, px: number): void {
  ctx.fillStyle = C.bar;
  ctx.fillRect(0, BAR_Y, W, H - BAR_Y);
  font(ctx, px, "bold");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(fit(ctx, footer, W - PAD * 2), W / 2, BAR_Y + (H - BAR_Y) / 2);
  ctx.textAlign = "left";
}

/** Riga che si sta scrivendo (finestra scorrevole attorno al cursore) e, senza tastiera di sistema, i tasti. */
function drawKeyboard(ctx: CanvasRenderingContext2D, kb: NonNullable<PanelModel["keyboard"]>): void {
  const innerW = W - PAD * 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(PAD, 100, innerW, 80);
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.border;
  ctx.strokeRect(PAD + 2, 102, innerW - 4, 76);
  font(ctx, 40, "normal", true);
  const cw = ctx.measureText("M").width;
  const visible = Math.max(1, Math.floor((innerW - 28) / cw));
  const start = Math.max(0, Math.min(kb.caret - Math.floor(visible / 2), kb.text.length - visible));
  ctx.fillStyle = C.ink;
  ctx.fillText(kb.text.slice(start, start + visible), PAD + 14, 141);
  ctx.fillStyle = C.accent;
  ctx.fillRect(PAD + 14 + (kb.caret - start) * cw - 2, 116, 5, 48);

  if (kb.system) {
    font(ctx, 44, "600");
    ctx.fillStyle = C.ink;
    wrap(ctx, tr("Scrivi con la tastiera del visore. Invio conferma. Se non compare, premi il grilletto."), innerW, 3).forEach((l, i) => ctx.fillText(l, PAD, 260 + i * 52));
    drawBar(ctx, tr("Invio: conferma. B o Y: annulla"), 32);
    return;
  }

  const gap = 6;
  const key = (x: number, y: number, w: number, id: string, label: string, on = false) => {
    zone(x, y, w, ROW_H, 0, undefined, id);
    row(ctx, x, y, w, ROW_H, label, kb.hover === id, { center: true, fill: on ? C.selected : undefined });
  };
  const kw = (innerW - gap * 12) / 13;
  KB_CHARS.forEach((pair, r) => {
    const chars = pair[kb.shift ? 1 : 0];
    const x0 = PAD + ((13 - chars.length) * (kw + gap)) / 2;
    [...chars].forEach((c, i) => key(x0 + i * (kw + gap), 220 + r * ROW_STEP, kw, c, c));
  });
  const sw = (innerW - gap * (KB_SPECIAL.length - 1)) / KB_SPECIAL.length;
  KB_SPECIAL.forEach(([id, label], i) => key(PAD + i * (sw + gap), 220 + KB_CHARS.length * ROW_STEP + 8, sw, id, tr(label), id === "shift" && kb.shift));
  drawBar(ctx, tr("Grilletto: premi il tasto. B o Y: annulla"), 32);
}
