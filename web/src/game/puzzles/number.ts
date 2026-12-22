/**
 * Legge un numero scritto a mano, all'italiana. "0,5" e "0.5" sono mezzo; "1.300" e "1.300,50" hanno il punto delle migliaia.
 * Un punto solo seguito da tre cifre (con cifre intere diverse da 0) è sempre migliaia: il valore letto si mostra prima dell'invio.
 */
export function parseNumber(text: string): number | null {
  let t = text.replace(/[\s€'’]/g, "").replace("−", "-");
  if (/^[+-]?[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replaceAll(".", ""); // 1.300 | 1.300,50
  else if (/^[+-]?[1-9]\d{0,2}(,\d{3})+\.\d*$/.test(t)) t = t.replaceAll(",", ""); // 1,300.50 all'inglese
  t = t.replace(",", ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

/** Valore senza punti delle migliaia, così "1.300" letto milletrecento (1300) non si confonde con 1,3. */
export const plainNumber = (n: number): string => String(n).replace(".", ",");
