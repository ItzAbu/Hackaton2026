import { DEV1_PUZZLES, GAMES, MEASURED, PUZZLE_TYPE_LABEL, SKILL_LABEL } from "./catalog";
import { Link } from "./router";

export function GameDetailPage({ id }: { id: string }) {
  const game = GAMES.find((g) => g.id === id && g.status === "active");
  if (!game) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Gioco non disponibile</h2>
        <p className="co-muted">Questo gioco non esiste o non è ancora attivo.</p>
        <Link to="/company/games" className="co-btn co-btn-secondary">Torna ai giochi</Link>
      </div>
    );
  }
  return (
    <div className="co-stack">
      <section className="co-card">
        <div className="co-row-between">
          <div>
            <h2 className="co-h2">{game.title}</h2>
            <p className="co-muted">Ruolo: {game.role}</p>
          </div>
          <span className="co-badge co-badge-finished">Attivo</span>
        </div>
        <p>{game.description}</p>
        <ul className="co-meta">
          <li>{game.puzzleCount} enigmi</li>
          <li>{game.timeLimitMin} minuti</li>
          <li>Competenze: {game.skills.map((s) => SKILL_LABEL[s] ?? s).join(", ")}</li>
        </ul>
        <div className="co-actions">
          <Link to="/company/candidates" className="co-btn co-btn-primary">Invita candidati</Link>
          <Link to={`/company/games/${game.id}/edit`} className="co-btn co-btn-secondary">Modifica gioco</Link>
        </div>
      </section>

      <section className="co-card">
        <h2 className="co-h2">I 5 enigmi</h2>
        <div className="co-scroll">
          <table className="co-table">
            <thead>
              <tr><th>Livello</th><th>Tipo</th><th>Competenza</th><th>Tempo previsto</th></tr>
            </thead>
            <tbody>
              {DEV1_PUZZLES.map((p) => (
                <tr key={p.id}>
                  <td>{p.level}</td>
                  <td>{PUZZLE_TYPE_LABEL[p.type]}</td>
                  <td>{SKILL_LABEL[p.skill] ?? p.skill}</td>
                  <td>{p.expectedMin} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="co-caption">Il testo degli enigmi e le soluzioni sono riservati e restano sul server.</p>
      </section>

      <section className="co-card">
        <h2 className="co-h2">Cosa viene misurato</h2>
        <ul className="co-checks">
          {MEASURED.map((m) => <li key={m}>{m}</li>)}
        </ul>
        <p className="co-caption">
          Sono misure di come si svolge il compito: non descrivono personalità, emozioni o stato d'animo.
        </p>
      </section>
    </div>
  );
}
