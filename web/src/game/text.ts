// Lingua del gioco. L'italiano è la chiave, l'inglese sta in en.ts: si accende solo nella demo pubblica
// aperta da una pagina in inglese (CandidateFlow.tsx). Un candidato invitato gioca sempre in italiano.
import { EN } from "./en";

let english = false;

export const isEnglish = (): boolean => english;

/** Va chiamata prima di disegnare la partita, e con false quando si chiude. */
export function setEnglish(on: boolean): void {
  english = on;
  document.documentElement.lang = on ? "en" : "it"; // i lettori di schermo scelgono la pronuncia da qui
}

/** Testo da mostrare; {0}, {1}... sono i valori. */
export function tr(it: string, ...values: (string | number)[]): string {
  const text = english ? EN[it] ?? it : it;
  return text.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)]));
}

/** Segna un testo scritto fuori dai componenti: si traduce con tr() quando si mostra. text.test.ts lo cerca. */
export const trKey = (it: string): string => it;
