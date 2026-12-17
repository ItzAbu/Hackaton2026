import { Link } from "./router";

export function NotFound() {
  return (
    <div className="co-card co-empty co-notfound">
      <svg viewBox="0 0 200 140" role="img" aria-label="Porta chiusa con un punto interrogativo">
        <rect x="55" y="12" width="90" height="116" rx="6" fill="var(--panel-2)" stroke="var(--co-border)" strokeWidth="4" />
        <rect x="65" y="22" width="70" height="96" rx="3" fill="none" stroke="var(--co-border)" strokeWidth="2" />
        <circle cx="123" cy="70" r="5" fill="var(--accent-2)" />
        <text x="100" y="82" textAnchor="middle" fontSize="44" fontWeight="700" fill="var(--accent-2)">?</text>
        <line x1="20" y1="128" x2="180" y2="128" stroke="var(--co-border)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <h2 className="co-h2">Pagina non trovata</h2>
      <p className="co-muted">L'indirizzo non esiste o la pagina è stata spostata.</p>
      <Link to="/company" className="co-btn co-btn-primary">Vai alla panoramica</Link>
    </div>
  );
}
