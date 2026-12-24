// L'annuncio incollato nella home arriva nel campo della guida: non passa nell'indirizzo, che resterebbe nella cronologia.
const KEY = "skillescape.annuncio";

/** Un annuncio di lavoro intero */
export const MAX_QUESTION = 8000;

/** Senza sessionStorage la guida si apre con il campo vuoto */
export function saveJobAd(text: string) {
  try {
    sessionStorage.setItem(KEY, text.slice(0, MAX_QUESTION));
  } catch { /* si perde solo il testo già scritto */ }
}

export function readJobAd(): string {
  try {
    return (sessionStorage.getItem(KEY) ?? "").slice(0, MAX_QUESTION);
  } catch {
    return "";
  }
}

export function clearJobAd() {
  try {
    sessionStorage.removeItem(KEY);
  } catch { /* non c'era */ }
}
