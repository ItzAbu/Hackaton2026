import { useEffect, useState } from "react";
import { api } from "./api";
import { minutesLabel, skillName } from "./format";
import { Icon } from "./icons";
import { Link, navigate } from "./router";
import type { Game } from "./types";
import { ErrorBox, Skeleton } from "./ui";

export function GamesPage() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    api.games().then(
      (r) => { if (alive) setGames(r.games); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Errore di caricamento."); },
    );
    return () => { alive = false; };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setGames(null);
    setAttempt((n) => n + 1);
  };

  if (error) return <ErrorBox message={error} onRetry={retry} />;
  if (!games) {
    return (
      <div className="co-grid-cards">
        <Skeleton h={260} />
        <Skeleton h={260} />
      </div>
    );
  }

  return (
    <div className="co-stack">
      <p className="co-lead">
        Ogni gioco è un'escape room 3D pensata per un ruolo, con stanze di difficoltà crescente. Scegli il gioco da proporre ai candidati.
      </p>
      <div className="co-grid-cards">
        {games.map((g) => (
          <article key={g.id} className="co-card co-game">
            <div className="co-row-between">
              <span className="co-game-icon"><Icon name="cube" size={24} /></span>
              <span className="co-badge co-badge-finished">Attivo</span>
            </div>
            <h2 className="co-h2">{g.title}</h2>
            <p>{g.rooms.map((r) => r.title).join(" → ")}</p>
            <ul className="co-meta">
              <li>{g.rooms.length} stanze</li>
              <li>durata massima {minutesLabel(g.totalSec)}</li>
              <li>{g.playedCount} candidati hanno giocato</li>
            </ul>
            <p className="co-caption">Competenze: {g.skills.map(skillName).join(", ")}</p>
            <div className="co-actions">
              <Link to={`/company/games/${g.id}`} className="co-btn co-btn-secondary">
                Vedi dettagli <Icon name="arrow" size={16} />
              </Link>
              <button
                type="button"
                className="co-btn co-btn-primary"
                onClick={() => navigate(`/company/candidates?role=${g.id}&new=1`)}
              >
                Invita a questo gioco
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
