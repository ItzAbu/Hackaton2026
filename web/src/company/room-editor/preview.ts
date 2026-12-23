// Dall'attività della bozza ai dati che ricevono i componenti del gioco, e verifica della risposta di prova.
// Le soluzioni sono quelle scritte dall'azienda in questa pagina: al candidato non arriva nulla di tutto questo.
import type { Answer, ChoiceData, MatchData, NumericData, SequenceData } from "../../types/api";
import { KINDS } from "./draft";
import type { Activity } from "./types";

export type PreviewData =
  | { type: "match"; data: MatchData } | { type: "choice"; data: ChoiceData }
  | { type: "numeric"; data: NumericData } | { type: "sequence"; data: SequenceData };

/** Mescola in modo fisso, prima le righe pari e poi le dispari: con 2 righe o più non è mai l'ordine giusto. */
const mix = <T,>(rows: T[]): T[] => [...rows.filter((_, i) => i % 2 === 1), ...rows.filter((_, i) => i % 2 === 0)];

export function previewData(a: Activity): PreviewData {
  const list = (texts: string[], label = "") => texts.map((t, i) => ({ id: String(i), text: t.trim() || `${label} ${i + 1}` }));
  const k = KINDS[a.kind];
  // nessun ambiente offre ancora gli impianti: qui non ci si arriva
  if (a.kind === "network") throw new Error("Anteprima degli impianti non ancora disponibile");
  if ("pairs" in a) {
    return { type: "match", data: { view: a.kind, left: list(a.pairs.map((p) => p.left), k.row), right: mix(list(a.pairs.map((p) => p.right), k.row2)) } };
  }
  if ("options" in a) return { type: "choice", data: { options: list(a.options, k.row), ...(a.kind === "choice" ? {} : { view: a.kind }) } };
  if ("steps" in a) return { type: "sequence", data: { view: "procedure", items: mix(list(a.steps, k.row)) } };
  return { type: "numeric", data: { view: a.kind, ...(a.unit ? { unit: a.unit } : {}) } };
}

export function isRight(a: Activity, answer: Answer): boolean {
  if ("pairs" in answer) return answer.pairs.every(([l, r]) => l === r);
  if ("order" in answer) return answer.order.every((id, i) => id === String(i));
  if ("optionId" in answer) return "correct" in a && answer.optionId === String(a.correct);
  // il margine assorbe gli errori dei decimali, es. 0,1 + 0,2
  return "value" in answer && "value" in a && a.value !== null && Math.abs(answer.value - a.value) <= a.tolerance + 1e-9;
}
