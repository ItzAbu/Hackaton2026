import { decimalMark, parseNumber, plainNumber } from "./number";
import { tr } from "../text";

/** Calcolatrice da tavolo: conti in sequenza (senza precedenze), come quelle vere. */
export interface CalcState {
  text: string;
  /** conto in sospeso: finché c'è, il display non è una risposta */
  pending: { value: number; op: string } | null;
  /** il prossimo tasto sostituisce il display */
  fresh: boolean;
  tape: string[];
}
export const CALC_START: CalcState = { text: "", pending: null, fresh: false, tape: [] };
export const OPS = ["÷", "×", "−", "+"];

const apply = (a: number, op: string, b: number) => (op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b);

export function calcPress(s: CalcState, k: string): CalcState {
  if (k === "C") return CALC_START;
  if (k === "⌫") return s.fresh ? s : { ...s, text: s.text.slice(0, -1) };
  if (k === "=" || OPS.includes(k)) {
    if (s.fresh && s.pending) return k === "=" ? s : { ...s, pending: { ...s.pending, op: k }, tape: [...s.tape.slice(0, -1), `${plainNumber(s.pending.value)} ${k}`] };
    const n = parseNumber(s.text);
    if (n === null || (k === "=" && !s.pending)) return s;
    // 12 cifre significative: via gli scarti binari (0,1 + 0,2)
    const v = s.pending ? Number(apply(s.pending.value, s.pending.op, n).toPrecision(12)) : n;
    const tape = [...s.tape, `${plainNumber(n)} ${k}`, ...(k === "=" ? [Number.isFinite(v) ? plainNumber(v) : tr("errore")] : [])];
    if (!Number.isFinite(v)) return { ...CALC_START, tape };
    return { text: plainNumber(v), pending: k === "=" ? null : { value: v, op: k }, fresh: true, tape };
  }
  const cur = s.fresh ? "" : s.text;
  if (k === decimalMark() && /[.,]/.test(cur)) return s;
  return { ...s, text: cur + k, fresh: false };
}
