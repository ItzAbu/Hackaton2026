import type { CSSProperties } from "react";

// Stile condiviso dalle schermate del candidato: pannelli opachi, bordi spessi, niente angoli tondi.
// Contrasto: crema #f6f1e4 su inchiostro #1d1a14 = circa 15:1 (WCAG AA ≥ 4.5:1).
export const INK = "#1d1a14";
export const PAPER = "#f6f1e4";
/** Testo secondario su INK (circa 8:1). */
export const SOFT = "#cfc8b4";
/** Font dei testi: leggibile. */
export const SANS = "system-ui, 'Segoe UI', Roboto, sans-serif";
/** Monospace solo per timer, livello e piccole etichette. */
export const MONO = "ui-monospace, Consolas, 'Courier New', monospace";

export const pxBox: CSSProperties = {
  fontFamily: SANS,
  fontSize: 16,
  lineHeight: 1.45,
  background: INK,
  color: PAPER,
  border: `3px solid ${PAPER}`,
  borderRadius: 0,
  boxShadow: "4px 4px 0 #000",
};

export const pxButton: CSSProperties = {
  fontFamily: SANS,
  fontSize: 15,
  fontWeight: 700,
  background: "#f29a4a",
  color: "#1b1208",
  border: "3px solid #000",
  borderRadius: 0,
  boxShadow: "3px 3px 0 #000",
  padding: "8px 16px",
};

export const pxButtonSecondary: CSSProperties = {
  ...pxButton,
  background: INK,
  color: PAPER,
  border: `3px solid ${PAPER}`,
};

export const pxTitle: CSSProperties = { fontFamily: SANS, marginTop: 0, fontSize: 24, fontWeight: 800 };

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
