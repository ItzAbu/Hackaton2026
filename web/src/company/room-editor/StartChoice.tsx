import { useEffect, useState } from "react";
import { api } from "../api";
import { activitiesCount } from "../customGames";
import { Link } from "../router";
import { countActivities } from "./draft";
import type { RoomDraft, RoomTemplate } from "./types";

/** Primo passo di una stanza nuova. Senza i modelli (server irraggiungibile) si parte lo stesso da vuota. */
export function StartChoice({ onPick }: { onPick: (draft?: RoomDraft) => void }) {
  const [templates, setTemplates] = useState<RoomTemplate[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.roomTemplates().then(
      (r) => { if (alive) setTemplates(r.templates); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Modelli non disponibili."); },
    );
    return () => { alive = false; };
  }, [attempt]);

  return (
    <div className="co-stack re-editor">
      <header>
        <h2 className="co-h2">Da dove vuoi partire?</h2>
        <p className="co-lead">Una stanza vuota, oppure un modello già scritto. Del modello puoi cambiare tutto.</p>
      </header>
      <div className="co-actions">
        <button type="button" className="co-btn co-btn-primary" onClick={() => onPick()}>Stanza vuota</button>
        <Link to="/company/games/ai" className="co-btn co-btn-secondary">Falla scrivere all'IA</Link>
      </div>
      <section className="co-card" aria-labelledby="re-h-templates">
        <h3 id="re-h-templates">Parti da un modello</h3>
        {error ? (
          <div className="co-alert co-alert-err co-top" role="alert">
            <p>Modelli non disponibili: {error}</p>
            <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Riprova</button></div>
          </div>
        ) : !templates ? <p className="co-muted co-top" role="status">Carico i modelli...</p> : (
          <ul className="co-list co-top">
            {templates.map((t) => (
              <li key={t.id} className="co-list-row">
                <span>
                  <strong>{t.name}</strong>
                  <span className="co-block">{t.description}</span>
                  <span className="co-caption co-block">{t.trade}. {activitiesCount(countActivities(t.draft))}, {t.draft.timeLimitMin} minuti.</span>
                </span>
                <button type="button" className="co-btn co-btn-secondary" onClick={() => onPick(t.draft)}>Usa questo modello<span className="co-sr">: {t.name}</span></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
