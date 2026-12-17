import { GAMES, SKILL_LABEL } from "./catalog";
import { Icon } from "./icons";
import { Link } from "./router";

export function GamesPage() {
  return (
    <div className="co-stack">
      <p className="co-lead">
        Ogni gioco è un'escape room 3D pensata per un ruolo, con stanze di difficoltà crescente. Scegli il gioco da proporre ai candidati.
      </p>
      <div className="co-grid-cards">
        {GAMES.map((g) => {
          const active = g.status === "active";
          return (
            <article key={g.id} className={`co-card co-game${active ? "" : " co-game-soon"}`}>
              <div className="co-row-between">
                <span className="co-game-icon"><Icon name="cube" size={24} /></span>
                <span className={`co-badge ${active ? "co-badge-finished" : "co-badge-soon"}`}>
                  {active ? "Attivo" : "Presto disponibile"}
                </span>
              </div>
              <h2 className="co-h2">{g.title}</h2>
              <p className="co-muted">Ruolo: {g.role}</p>
              <p>{g.description}</p>
              {active && (
                <>
                  <ul className="co-meta">
                    {g.roomCount && <li>{g.roomCount} stanze</li>}
                    <li>fino a {g.puzzleCount} enigmi per partita</li>
                    <li>fino a {g.timeLimitMin} minuti</li>
                  </ul>
                  <p className="co-caption">Competenze: {g.skills.map((s) => SKILL_LABEL[s] ?? s).join(", ")}</p>
                  <Link to={`/company/games/${g.id}`} className="co-btn co-btn-primary">
                    Vedi dettagli <Icon name="arrow" size={16} />
                  </Link>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
