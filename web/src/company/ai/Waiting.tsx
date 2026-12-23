import { useEffect, useState, type ReactNode } from "react";

/** Attesa del modello: il tempo che passa dice che la pagina sta lavorando. I secondi non si annunciano ai lettori di schermo. */
export function Waiting({ text, onStop, children }: { text: string; onStop: () => void; children?: ReactNode }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSec((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="ai-wait">
      <div>
        <p role="status">{text}</p>
        {children}
        <p className="co-caption" aria-hidden="true">{sec} {sec === 1 ? "secondo" : "secondi"}. Può volerci circa un minuto.</p>
      </div>
      {/* chi ha premuto il pulsante ritrova qui il fuoco */}
      <button type="button" className="co-btn co-btn-secondary" autoFocus onClick={onStop}>Interrompi</button>
    </div>
  );
}
