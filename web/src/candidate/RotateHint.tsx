import { INK, PAPER, SANS } from "./pixelStyle";

/** Telefono in verticale: il gioco va in orizzontale. Visibile solo con CSS (media query), niente JS. */
const css = `
.rotate-hint { display: none; }
@media (orientation: portrait) and (pointer: coarse) and (max-width: 700px) {
  .rotate-hint { display: flex; }
}
`;

export function RotateHint() {
  return (
    <div
      className="rotate-hint"
      role="status"
      aria-live="polite"
      style={{
        position: "fixed", inset: 0, zIndex: 2000, background: "#000", color: PAPER, fontFamily: SANS,
        alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 20, padding: 24, textAlign: "center",
      }}
    >
      <style>{css}</style>
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden>
        <rect x="22" y="6" width="28" height="48" fill="none" stroke={PAPER} strokeWidth="4" />
        <path d="M10 60 A 30 30 0 0 0 62 60" fill="none" stroke="#f29a4a" strokeWidth="4" />
        <path d="M58 52 L62 62 L52 62" fill="none" stroke="#f29a4a" strokeWidth="4" />
      </svg>
      <p style={{ margin: 0, fontSize: 26, fontWeight: 800, background: INK, padding: "12px 16px", border: `3px solid ${PAPER}` }}>
        Ruota il telefono in orizzontale
      </p>
    </div>
  );
}
