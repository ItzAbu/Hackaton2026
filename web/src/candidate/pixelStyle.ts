import type { CSSProperties } from "react";

// Stile pixel condiviso dalle schermate del candidato: monospace, bordi spessi, niente angoli tondi.
export const MONO = "ui-monospace, Consolas, 'Courier New', monospace";

export const pxBox: CSSProperties = {
  fontFamily: MONO,
  background: "#18233a",
  border: "3px solid #e8eef8",
  borderRadius: 0,
  boxShadow: "4px 4px 0 #000",
};

export const pxButton: CSSProperties = {
  fontFamily: MONO,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: 1,
  border: "3px solid #1b1208",
  borderRadius: 0,
  boxShadow: "3px 3px 0 #000",
  padding: "8px 14px",
};

export const pxButtonSecondary: CSSProperties = {
  ...pxButton,
  background: "#22304d",
  color: "#e8eef8",
  border: "3px solid #e8eef8",
};

export const pxTitle: CSSProperties = { fontFamily: MONO, marginTop: 0, fontSize: 22, textTransform: "uppercase", letterSpacing: 1 };

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
