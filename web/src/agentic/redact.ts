// Email e telefoni si tolgono nel browser, prima che la domanda parta verso il modello o altri siti.

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

// shortcut: forme italiane, internazionali con + o 00 e nordamericane; un numero estero senza prefisso può restare
const PHONE = new RegExp(
  [
    // Non dentro un numero o un codice più lungo, né dopo "P.IVA", "rif.", "codice"
    String.raw`(?<![\p{L}\p{N}+]|\p{N}[.,:/-])(?<!(?:\biva|\brif\.?|\bcod\.?|\bcodice|\bprot\.?)\s*[:n°.]{0,3}\s*)`,
    "(?:",
    // Internazionale
    String.raw`(?:\+|00(?=[1-9]\d{0,2}[ .-]|[1-9]\d{8}))[ ]?[1-9]\d{0,2}(?:[ .\-/]{0,2}(?:\(\d{1,4}\)|\d{1,12})){1,6}`,
    // Cellulare italiano: gruppi separati sempre allo stesso modo ("30000-40000" non lo è)
    String.raw`|3[1-9]\d(?:[ .\-/]?\d{6,7}|([ .-])\d{3}\1?\d{3,4}|([ .-])\d{2}\2\d{2}\2\d{2,3})`,
    // Fisso italiano
    String.raw`|0[1-9]\d{0,2}[ .\-/]?\d{3,8}(?:[ .-]?\d{3,4})?`,
    // Nordamericano
    String.raw`|(?:\(\d{3}\)[ ]?\d{3}[ .-]|\d{3}[.-]\d{3}[.-])\d{4}`,
    ")",
    String.raw`(?![\p{L}\p{N}]|[.,:/-]\p{N})(?!\s?(?:€|euros?\b|eur\b))`,
  ].join(""),
  "giu",
);

function isPhone(match: string): boolean {
  const digits = match.replace(/\D/g, "").length;
  // 11 cifre attaccate con lo 0 davanti: è una partita IVA
  if (match.startsWith("0") && !match.startsWith("00")) return digits >= 8 && digits <= 11 && !/^\d{11}$/.test(match);
  return digits >= (match.startsWith("00") ? 10 : 8) && digits <= 15;
}

/** Il testo con `[email]` e `[phone]` al posto dei contatti, e quanti ne sono stati tolti */
export function redact(input: string): { text: string; emails: number; phones: number } {
  let emails = 0;
  let phones = 0;
  const text = input
    .replace(EMAIL, () => (emails++, "[email]"))
    .replace(PHONE, (match) => (isPhone(match) ? (phones++, "[phone]") : match));
  return { text, emails, phones };
}
