import { isEnglish } from "../text";

/** Segno dei decimali: la virgola, nella demo in inglese il punto. L'altro separa le migliaia. */
export const decimalMark = (): "," | "." => (isEnglish() ? "." : ",");

/**
 * Legge un numero scritto a mano, all'italiana. "0,5" e "0.5" sono mezzo; "1.300" e "1.300,50" hanno il punto delle migliaia.
 * Un punto solo seguito da tre cifre (con cifre intere diverse da 0) è sempre migliaia: il valore letto si mostra prima dell'invio.
 * Nella demo in inglese punto e virgola si scambiano: "1,300" sono milletrecento, "1.300" è uno e tre.
 */
export function parseNumber(text: string): number | null {
  const dec = decimalMark(), group = dec === "," ? "." : ",";
  let t = text.replace(/[\s€'’]/g, "").replace("−", "-");
  if (new RegExp(`^[+-]?[1-9]\\d{0,2}([${group}]\\d{3})+([${dec}]\\d*)?$`).test(t)) t = t.replaceAll(group, ""); // 1.300 | 1.300,50
  else if (new RegExp(`^[+-]?[1-9]\\d{0,2}([${dec}]\\d{3})+[${group}]\\d*$`).test(t)) t = t.replaceAll(dec, ""); // 1,300.50 nell'altra lingua
  t = t.replace(",", ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

/** Valore senza separatore delle migliaia, così "1.300" letto milletrecento (1300) non si confonde con 1,3. */
export const plainNumber = (n: number): string => String(n).replace(".", decimalMark());
