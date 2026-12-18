/**
 * Disegno del pannello enigma su canvas 2D (funzione pura: riceve ctx e stato).
 * Stile come i pannelli 2D: fondo chiaro opaco, testo scuro, bordo spesso, font da 34 px in su.
 */
import type { Puzzle } from "../../../types/api";
import { KEYPAD, KEYPAD_COLS, listRows, parseNumeric, type NavState } from "./vrNav";

export const PANEL_W = 1024;
export const PANEL_H = 683;

export interface PanelStatus { kind: "ok" | "err" | "info"; text: string }

export interface PanelModel {
  puzzle: Puzzle;
  nav: NavState;
  status: PanelStatus | null;
  hint: string | null;
  solved: boolean;
}

const C = {
  bg: "#fdf8ea", ink: "#1b1b1b", border: "#222222", accent: "#0b5cad", cursor: "#ffd54a",
  selected: "#9bd8a8", grabbed: "#8cbcff", ok: "#16723a", err: "#b3261e", dim: "#8a8a8a", btn: "#e6dfc8",
};
const SANS = "Arial, Helvetica, sans-serif";
const MONO = "Consolas, 'Courier New', monospace";
const PAD = 32;
const LIST_BOTTOM = 535;

function font(ctx: CanvasRenderingContext2D, px: number, bold = false, mono = false): void {
  ctx.font = `${bold ? "bold " : ""}${px}px ${mono ? MONO : SANS}`;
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
    ctx.lineWidth = 5;
    ctx.strokeStyle = C.border;
    ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  }
  font(ctx, 34, st.bold ?? atCursor);
  ctx.fillStyle = st.color ?? C.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = st.center ? "center" : "left";
  const pad = 14;
  ctx.fillText(fit(ctx, text, w - pad * 2), st.center ? x + w / 2 : x + pad, y + h / 2 + 1);
  ctx.textAlign = "left";
}

/** Prima riga visibile, tenendo il cursore dentro la finestra. */
function windowStart(cursor: number, total: number, visible: number): number {
  return Math.max(0, Math.min(cursor - Math.floor(visible / 2), total - visible));
}

function instruction(kind: NavState["kind"], expects: NavState["expects"] = "line"): string {
  switch (kind) {
    case "choice": return "Su/Giù: sposta · Usa: scegli, poi Invia";
    case "sequence": return "Usa: prendi o lascia · Su/Giù sposta la voce";
    case "numeric": return "Muoviti sul tastierino, Usa preme il tasto";
    case "match": return "Usa a sinistra prende, Usa a destra abbina";
    case "codefix": return expects === "line" ? "Usa: scegli la riga sbagliata"
      : "Usa: scegli la riga · la correzione si scrive sul joystick";
    default: return "";
  }
}

export function drawPanel(ctx: CanvasRenderingContext2D, m: PanelModel): void {
  const { puzzle, nav } = m;
  const W = PANEL_W, H = PANEL_H, innerW = W - PAD * 2;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 14;
  ctx.strokeStyle = C.border;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // titolo
  font(ctx, 44, true);
  ctx.fillStyle = C.accent;
  ctx.fillText(fit(ctx, puzzle.title, innerW), PAD, 46);

  // testo dell'enigma
  font(ctx, 34);
  ctx.fillStyle = C.ink;
  const prompt = wrap(ctx, puzzle.prompt, innerW, 3);
  prompt.forEach((l, i) => ctx.fillText(l, PAD, 102 + i * 40));
  let y = 102 + prompt.length * 40 + 2;

  if (nav.kind === "flat") {
    font(ctx, 40, true);
    ctx.fillStyle = C.err;
    const msg = wrap(ctx, "Togli il telefono dal visore per rispondere a questo enigma", innerW, 4);
    msg.forEach((l, i) => ctx.fillText(l, PAD, y + 50 + i * 50));
    drawBottom(ctx, m, "Usa: avviso · Indietro: chiudi");
    return;
  }

  font(ctx, 34, true);
  ctx.fillStyle = C.accent;
  ctx.fillText(fit(ctx, instruction(nav.kind, nav.expects), innerW), PAD, y + 20);
  y += 44;

  const code = puzzle.type === "choice" || puzzle.type === "numeric" ? puzzle.data.code : undefined;

  if (nav.kind === "numeric") {
    drawNumeric(ctx, m, y, code);
  } else {
    let top = y;
    if (code && code.length > 0) {
      font(ctx, 34, false, true);
      ctx.fillStyle = C.ink;
      const lines = code.slice(0, 2);
      lines.forEach((l, i) => ctx.fillText(fit(ctx, l, innerW), PAD, top + 18 + i * 40));
      top += lines.length * 40 + 4;
    }
    if (nav.kind === "codefix") drawCodeFix(ctx, m, top);
    else if (nav.kind === "match") drawMatch(ctx, m, top);
    else drawList(ctx, m, top);
  }
  drawBottom(ctx, m, "Usa: scegli · Indietro: chiudi");
}

function drawList(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav, puzzle } = m;
  const n = nav.ids.length;
  const total = n + 2;
  const rowH = 46;
  const visible = Math.max(2, Math.floor((LIST_BOTTOM - top) / (rowH + 4)));
  const start = windowStart(nav.cursor, total, visible);
  const x = PAD, w = PANEL_W - PAD * 2;
  for (let i = start; i < Math.min(total, start + visible); i++) {
    const yy = top + (i - start) * (rowH + 4);
    const at = i === nav.cursor;
    if (i === n) {
      row(ctx, x, yy, w, rowH, m.solved ? "Fatto" : "Invia", at, { center: true, bold: true, color: m.solved ? C.dim : C.ink });
    } else if (i === n + 1) {
      row(ctx, x, yy, w, rowH, "Chiedi aiuto", at, { center: true });
    } else {
      const id = nav.ids[i];
      const text = optionText(puzzle, "main", id);
      if (nav.kind === "choice") {
        const sel = nav.selected === id;
        row(ctx, x, yy, w, rowH, `${sel ? "(•)" : "( )"} ${text}`, at, { fill: sel ? C.selected : undefined });
      } else {
        const grabbed = nav.grabbed && at;
        row(ctx, x, yy, w, rowH, `${i + 1}. ${text}`, at, { fill: grabbed ? C.grabbed : undefined, bold: grabbed || at });
      }
    }
  }
  scrollMarks(ctx, start, total, visible, top);
}

function drawCodeFix(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav } = m;
  const n = nav.lines.length;
  const total = n + 2;
  const rowH = 42;
  const visible = Math.max(2, Math.floor((LIST_BOTTOM - top) / (rowH + 4)));
  const start = windowStart(nav.cursor, total, visible);
  const x = PAD, w = PANEL_W - PAD * 2;
  const numW = String(n).length;
  for (let i = start; i < Math.min(total, start + visible); i++) {
    const yy = top + (i - start) * (rowH + 4);
    const at = i === nav.cursor;
    if (i === n) { row(ctx, x, yy, w, rowH, m.solved ? "Fatto" : "Invia", at, { center: true, bold: true, color: m.solved ? C.dim : C.ink }); continue; }
    if (i === n + 1) { row(ctx, x, yy, w, rowH, "Chiedi aiuto", at, { center: true }); continue; }
    const marked = nav.marked === i;
    ctx.fillStyle = at ? C.cursor : marked ? C.selected : C.btn;
    ctx.fillRect(x, yy, w, rowH);
    if (marked || at) {
      const lw = marked ? 7 : 4;
      ctx.lineWidth = lw;
      ctx.strokeStyle = C.border;
      ctx.strokeRect(x + lw / 2, yy + lw / 2, w - lw, rowH - lw);
    }
    font(ctx, 34, false, true);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (nav.edited.includes(i)) { ctx.fillStyle = C.accent; ctx.fillText("✎", x + 10, yy + rowH / 2 + 1); }
    ctx.fillStyle = C.ink;
    const label = `${String(i + 1).padStart(numW, " ")} ${nav.lines[i]}`;
    ctx.fillText(fit(ctx, label, w - 64), x + 48, yy + rowH / 2 + 1);
  }
  scrollMarks(ctx, start, total, visible, top);
}

function scrollMarks(ctx: CanvasRenderingContext2D, start: number, total: number, visible: number, top: number): void {
  font(ctx, 34, true);
  ctx.fillStyle = C.dim;
  ctx.textAlign = "right";
  if (start > 0) ctx.fillText("^", PANEL_W - 12, top + 12);
  if (start + visible < total) ctx.fillText("v", PANEL_W - 12, LIST_BOTTOM - 10);
  ctx.textAlign = "left";
}

function drawMatch(ctx: CanvasRenderingContext2D, m: PanelModel, top: number): void {
  const { nav, puzzle } = m;
  const rows = listRows(nav);
  const total = rows + 2;
  const rowH = 46;
  const visible = Math.max(2, Math.floor((LIST_BOTTOM - top) / (rowH + 4)));
  const start = windowStart(nav.cursor, total, visible);
  const colW = (PANEL_W - PAD * 2 - 24) / 2;
  const matchedRight = new Set(Object.values(nav.pairs));
  for (let i = start; i < Math.min(total, start + visible); i++) {
    const yy = top + (i - start) * (rowH + 4);
    const at = i === nav.cursor;
    if (i >= rows) {
      const label = i === rows ? (m.solved ? "Fatto" : "Invia") : "Chiedi aiuto";
      row(ctx, PAD, yy, PANEL_W - PAD * 2, rowH, label, at, { center: true, bold: i === rows });
      continue;
    }
    const lid = nav.ids[i];
    if (lid) {
      const paired = nav.pairs[lid];
      const held = nav.held === lid;
      const mark = paired ? ` > ${optionText(puzzle, "right", paired)}` : "";
      row(ctx, PAD, yy, colW, rowH, optionText(puzzle, "main", lid) + mark, at && nav.col === 0, {
        fill: held ? C.grabbed : paired ? C.selected : undefined,
      });
    }
    const rid = nav.rightIds[i];
    if (rid) {
      row(ctx, PAD + colW + 24, yy, colW, rowH, optionText(puzzle, "right", rid), at && nav.col === 1, {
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
  // display a sinistra
  const lw = 470;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(PAD, top, lw, 64);
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.border;
  ctx.strokeRect(PAD + 2, top + 2, lw - 4, 60);
  font(ctx, 44, true);
  ctx.fillStyle = parseNumeric(nav.text) === null && nav.text !== "" ? C.err : C.ink;
  ctx.textAlign = "right";
  ctx.fillText(fit(ctx, (nav.text || "0") + (unit ? " " + unit : ""), lw - 24), PAD + lw - 12, top + 34);
  ctx.textAlign = "left";
  if (code && code.length > 0) {
    font(ctx, 34, false, true);
    ctx.fillStyle = C.ink;
    code.slice(0, 5).forEach((l, i) => ctx.fillText(fit(ctx, l, lw), PAD, top + 100 + i * 40));
  }
  // tastierino a destra
  const kx = PAD + lw + 24;
  const gap = 6;
  const kw = (PANEL_W - PAD - kx - gap * (KEYPAD_COLS - 1)) / KEYPAD_COLS;
  const kh = 50;
  KEYPAD.forEach((key, i) => {
    const r = Math.floor(i / KEYPAD_COLS), c = i % KEYPAD_COLS;
    const label = KEY_LABEL[key] ?? key;
    row(ctx, kx + c * (kw + gap), top + r * (kh + gap), kw, kh, label, i === nav.cursor, {
      center: true, bold: true, color: key === "submit" && m.solved ? C.dim : C.ink,
    });
  });
}

function drawBottom(ctx: CanvasRenderingContext2D, m: PanelModel, footer: string): void {
  const innerW = PANEL_W - PAD * 2;
  // esito e aiuto
  const lines: { text: string; color: string; bold: boolean }[] = [];
  if (m.status) {
    lines.push({
      text: m.status.text, bold: true,
      color: m.status.kind === "ok" ? C.ok : m.status.kind === "err" ? C.err : C.accent,
    });
  }
  if (m.hint) {
    font(ctx, 34);
    const room = 2 - lines.length;
    wrap(ctx, "Aiuto: " + m.hint, innerW, room).forEach((t) => lines.push({ text: t, color: C.ink, bold: false }));
  }
  lines.slice(0, 2).forEach((l, i) => {
    font(ctx, 34, l.bold);
    ctx.fillStyle = l.color;
    ctx.textBaseline = "middle";
    ctx.fillText(fit(ctx, l.text, innerW), PAD, LIST_BOTTOM + 28 + i * 40);
  });
  // riga in basso
  ctx.fillStyle = C.border;
  ctx.fillRect(PAD, 628, innerW, 4);
  font(ctx, 34, true);
  ctx.fillStyle = C.ink;
  ctx.textAlign = "center";
  ctx.fillText(footer, PANEL_W / 2, 656);
  ctx.textAlign = "left";
}
