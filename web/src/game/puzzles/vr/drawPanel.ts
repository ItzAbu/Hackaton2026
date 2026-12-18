/**
 * Disegno del pannello enigma su canvas 2D (funzione pura: riceve ctx e stato).
 * Si lavora in coordinate 1024x683; il canvas è grande il doppio (SCALE) per la nitidezza nel visore.
 * Stile leggibile: fondo chiaro opaco, testo scuro, font da 44 px in su (36 px solo nella riga in basso).
 */
import type { Puzzle } from "../../../types/api";
import { KEYPAD, KEYPAD_COLS, listRows, parseNumeric, type NavState } from "./vrNav";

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
}

const C = {
  bg: "#fffaf0", ink: "#111111", border: "#111111", accent: "#0b4a8f", cursor: "#ffd24a",
  selected: "#9bd8a8", grabbed: "#8cbcff", ok: "#0f5f2e", err: "#a01810", dim: "#333333", btn: "#e6dfc8",
  bar: "#1b1b1b",
};
const SANS = "Arial, Helvetica, sans-serif";
const MONO = "Consolas, 'Courier New', monospace";
const PAD = 32;
const ROW_H = 60;
const ROW_STEP = ROW_H + 4;
const LIST_BOTTOM = 560;
const BAR_Y = 643;
const MAX_PROMPT_LINES = 3;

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
  if (atCursor) {
    ctx.fillStyle = C.cursor;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.border;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  }
  font(ctx, 44, st.bold ?? atCursor ? "bold" : "600");
  ctx.fillStyle = st.color ?? C.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = st.center ? "center" : "left";
  const pad = st.center ? 6 : 14;
  ctx.fillText(fit(ctx, text, w - pad * 2), st.center ? x + w / 2 : x + pad, y + h / 2 + 1);
  ctx.textAlign = "left";
}

const MORE = "Leggi tutto";
/** Righe visibili: "Leggi tutto" (se c'è) conta come riga 0 e ha cursore -1. */
function offset(nav: NavState): number { return nav.hasMore ? 1 : 0; }

/** Prima riga visibile, tenendo il cursore dentro la finestra. */
function windowStart(cursor: number, total: number, visible: number): number {
  return Math.max(0, Math.min(cursor - Math.floor(visible / 2), total - visible));
}

function visibleRows(top: number, rowH = ROW_H): number {
  return Math.max(2, Math.floor((LIST_BOTTOM - top) / (rowH + 4)));
}

function footerText(nav: NavState): string {
  if (nav.reading) return "Usa o Indietro: torna";
  if (nav.cursor === -1) return "Usa: leggi il testo intero";
  switch (nav.kind) {
    case "choice": return "Su/Giù · Usa: scegli · poi Invia";
    case "sequence": return "Usa: prendi/lascia · Su/Giù: sposta";
    case "numeric": return "Muoviti · Usa: premi il tasto";
    case "match": return "Usa a sinistra: prendi · a destra: abbina";
    case "codefix": return nav.expects === "line" ? "Usa: scegli la riga sbagliata" : "Usa: scegli la riga · scrivi sul joystick";
    default: return "Usa: avviso · Indietro: chiudi";
  }
}

export function drawPanel(ctx: CanvasRenderingContext2D, m: PanelModel): void {
  const { puzzle, nav } = m;
  const innerW = W - PAD * 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, PANEL_W, PANEL_H);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 14;
  ctx.strokeStyle = C.border;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // titolo
  font(ctx, 56, "bold");
  ctx.fillStyle = C.accent;
  ctx.fillText(fit(ctx, puzzle.title, innerW), PAD, 50);

  if (nav.reading) {
    font(ctx, 44, "600");
    ctx.fillStyle = C.ink;
    wrap(ctx, puzzle.prompt, innerW, 10).forEach((l, i) => ctx.fillText(l, PAD, 118 + i * 52));
    drawBottom(ctx, m, footerText(nav), false);
    return;
  }

  // testo dell'enigma
  font(ctx, 44, "600");
  ctx.fillStyle = C.ink;
  const prompt = wrap(ctx, puzzle.prompt, innerW, MAX_PROMPT_LINES);
  prompt.forEach((l, i) => ctx.fillText(l, PAD, 112 + i * 52));
  const y = 112 + (prompt.length - 1) * 52 + 38;

  if (nav.kind === "flat") {
    font(ctx, 44, "bold");
    ctx.fillStyle = C.err;
    wrap(ctx, "Togli il telefono dal visore per rispondere", innerW, 4).forEach((l, i) => ctx.fillText(l, PAD, y + 30 + i * 52));
    drawBottom(ctx, m, footerText(nav));
    return;
  }

  const code = puzzle.type === "choice" || puzzle.type === "numeric" ? puzzle.data.code : undefined;

  if (nav.kind === "numeric") {
    drawNumeric(ctx, m, y, code);
  } else {
    let top = y;
    if (code && code.length > 0) {
      font(ctx, 40, "normal", true);
      ctx.fillStyle = C.ink;
      const lines = code.slice(0, 2);
      lines.forEach((l, i) => ctx.fillText(fit(ctx, l, innerW), PAD, top + 20 + i * 46));
      top += lines.length * 46 + 6;
    }
    if (nav.kind === "codefix") drawCodeFix(ctx, m, top);
    else if (nav.kind === "match") drawMatch(ctx, m, top);
    else drawList(ctx, m, top);
  }
  drawBottom(ctx, m, footerText(nav));
}

/** Riga "Leggi tutto" in cima alla lista (cursore -1). */
function moreRow(ctx: CanvasRenderingContext2D, nav: NavState, yy: number): void {
  row(ctx, PAD, yy, W - PAD * 2, ROW_H, MORE, nav.cursor === -1, { center: true, bold: true });
}

function drawList(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav, puzzle } = m;
  const n = nav.ids.length;
  const off = offset(nav);
  const total = n + 2 + off;
  const visible = visibleRows(top);
  const start = windowStart(nav.cursor + off, total, visible);
  const x = PAD, w = W - PAD * 2;
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    if (i === n) {
      row(ctx, x, yy, w, ROW_H, m.solved ? "Fatto" : "Invia", at, { center: true, bold: true, color: m.solved ? C.dim : C.ink });
    } else if (i === n + 1) {
      row(ctx, x, yy, w, ROW_H, "Chiedi aiuto", at, { center: true });
    } else {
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

function drawCodeFix(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav } = m;
  const n = nav.lines.length;
  const off = offset(nav);
  const total = n + 2 + off;
  const visible = Math.min(5, visibleRows(top));
  const start = windowStart(nav.cursor + off, total, visible);
  const x = PAD, w = W - PAD * 2;
  const numW = String(n).length;
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    if (i === n) { row(ctx, x, yy, w, ROW_H, m.solved ? "Fatto" : "Invia", at, { center: true, bold: true, color: m.solved ? C.dim : C.ink }); continue; }
    if (i === n + 1) { row(ctx, x, yy, w, ROW_H, "Chiedi aiuto", at, { center: true }); continue; }
    const marked = nav.marked === i;
    ctx.fillStyle = at ? C.cursor : marked ? C.selected : C.btn;
    ctx.fillRect(x, yy, w, ROW_H);
    if (marked || at) {
      const lw = 4;
      ctx.lineWidth = lw;
      ctx.strokeStyle = C.border;
      ctx.strokeRect(x + lw / 2, yy + lw / 2, w - lw, ROW_H - lw);
    }
    font(ctx, 40, at || marked ? "bold" : "normal", true);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (nav.edited.includes(i)) { ctx.fillStyle = C.accent; ctx.fillText("✎", x + 8, yy + ROW_H / 2 + 1); }
    ctx.fillStyle = C.ink;
    const label = `${String(i + 1).padStart(numW, " ")} ${nav.lines[i]}`;
    ctx.fillText(fit(ctx, label, w - 64), x + 48, yy + ROW_H / 2 + 1);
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
  const start = windowStart(nav.cursor + off, total, visible);
  const colW = (W - PAD * 2 - 24) / 2;
  const matchedRight = new Set(Object.values(nav.pairs));
  for (let j = start; j < Math.min(total, start + visible); j++) {
    const yy = top + (j - start) * ROW_STEP;
    if (j < off) { moreRow(ctx, nav, yy); continue; }
    const i = j - off;
    const at = i === nav.cursor;
    if (i >= rows) {
      const label = i === rows ? (m.solved ? "Fatto" : "Invia") : "Chiedi aiuto";
      row(ctx, PAD, yy, W - PAD * 2, ROW_H, label, at, { center: true, bold: i === rows });
      continue;
    }
    const lid = nav.ids[i];
    if (lid) {
      const paired = nav.pairs[lid];
      const held = nav.held === lid;
      const mark = paired ? ` > ${optionText(puzzle, "right", paired)}` : "";
      row(ctx, PAD, yy, colW, ROW_H, optionText(puzzle, "main", lid) + mark, at && nav.col === 0, {
        fill: held ? C.grabbed : paired ? C.selected : undefined,
      });
    }
    const rid = nav.rightIds[i];
    if (rid) {
      row(ctx, PAD + colW + 24, yy, colW, ROW_H, optionText(puzzle, "right", rid), at && nav.col === 1, {
        fill: matchedRight.has(rid) ? C.selected : undefined,
      });
    }
  }
  scrollMarks(ctx, start, total, visible, top);
}

const KEY_LABEL: Record<string, string> = { del: "Canc", neg: "±", dot: ",", submit: "Invia", hint: "Aiuto" };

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
  ctx.fillStyle = parseNumeric(nav.text) === null && nav.text !== "" ? C.err : C.ink;
  ctx.textAlign = "right";
  ctx.fillText(fit(ctx, (nav.text || "0") + (unit ? " " + unit : ""), lw - 24), PAD + lw - 12, top + ROW_H / 2 + 1);
  ctx.textAlign = "left";
  if (code && code.length > 0) {
    font(ctx, 40, "normal", true);
    ctx.fillStyle = C.ink;
    code.slice(0, 4).forEach((l, i) => ctx.fillText(fit(ctx, l, lw), PAD, top + 100 + i * 46));
  }
  // tastierino a destra
  const kx = PAD + lw + 24;
  const gap = 6;
  const kw = (W - PAD - kx - gap * (KEYPAD_COLS - 1)) / KEYPAD_COLS;
  const kh = off ? 48 : ROW_H;
  KEYPAD.forEach((key, i) => {
    const r = Math.floor(i / KEYPAD_COLS), c = i % KEYPAD_COLS;
    const label = KEY_LABEL[key] ?? key;
    row(ctx, kx + c * (kw + gap), top + r * (kh + gap), kw, kh, label, i === nav.cursor, {
      center: true, bold: true, color: key === "submit" && m.solved ? C.dim : C.ink,
    });
  });
}

function drawBottom(ctx: CanvasRenderingContext2D, m: PanelModel, footer: string, showStatus = true): void {
  const innerW = W - PAD * 2;
  // esito e aiuto
  const lines: { text: string; color: string; bold: boolean }[] = [];
  if (showStatus && m.status) {
    lines.push({
      text: m.status.text, bold: true,
      color: m.status.kind === "ok" ? C.ok : m.status.kind === "err" ? C.err : C.accent,
    });
  }
  if (showStatus && m.hint) {
    font(ctx, 44, "normal");
    const room = 2 - lines.length;
    wrap(ctx, "Aiuto: " + m.hint, innerW, room).forEach((t) => lines.push({ text: t, color: C.ink, bold: false }));
  }
  lines.slice(0, 2).forEach((l, i) => {
    font(ctx, 44, l.bold ? "bold" : "normal");
    ctx.fillStyle = l.color;
    ctx.textBaseline = "middle";
    ctx.fillText(fit(ctx, l.text, innerW), PAD, LIST_BOTTOM + 20 + i * 42);
  });
  // riga istruzione in basso, su fondo scuro
  ctx.fillStyle = C.bar;
  ctx.fillRect(7, BAR_Y, W - 14, H - 7 - BAR_Y);
  font(ctx, 36, "bold");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(fit(ctx, footer, innerW), W / 2, BAR_Y + (H - 7 - BAR_Y) / 2);
  ctx.textAlign = "left";
}
