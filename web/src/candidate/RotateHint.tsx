import { tr } from "../game/text";
/** Telefono in verticale: il gioco va in orizzontale. Visibile solo con CSS (media query in game.css), niente JS. */
export function RotateHint() {
  return (
    <div className="gm-alert gm-rotate" role="status" aria-live="polite">
      <svg width="72" height="80" viewBox="0 0 72 80" aria-hidden fill="none" strokeWidth="4">
        <rect x="22" y="6" width="28" height="48" rx="4" stroke="var(--se-ink)" />
        <path d="M10 60 A 30 30 0 0 0 62 60 M58 52 L62 62 L52 62" stroke="var(--se-blue)" />
      </svg>
      <h1>{tr("Ruota il telefono in orizzontale")}</h1>
    </div>
  );
}
