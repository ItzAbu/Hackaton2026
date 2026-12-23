// Marchio: la linea delle cinque stanze piegata su sé stessa. I tratti sono lunghi 6, 8, 10, 12 e 14, come i minuti
// delle stanze, e insieme si leggono S (e 5). Stesso disegno in web/public/favicon.svg.
import type { CSSProperties } from "react";
import { PRODUCT_NAME } from "../brand";
import "./logo.css";

/** Solo il segno. size in px è l'altezza; prende il colore del testo. */
export function BrandMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`brand-mark ${className}`} viewBox="0 -2 16 24" height={size} fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
      <path d="M10 0H4V8H14V20H0" />
    </svg>
  );
}

/** Segno e nome. height in px è l'altezza della riga. */
export function BrandLogo({ height = 36, className = "" }: { height?: number; className?: string }) {
  return (
    <span className={`brand-logo ${className}`} style={{ "--h": `${height}px` } as CSSProperties}>
      <BrandMark size={Math.round(height * 0.78)} />
      <span className="brand-word">{PRODUCT_NAME}</span>
    </span>
  );
}
