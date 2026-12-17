import { GAMES, MEASURED, SKILL_LABEL } from "./catalog";
import { DEV_ROOMS, LANGUAGES } from "./rooms";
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
  const rooms = game.rooms ?? DEV_ROOMS;
  const totMin = rooms.reduce((a, r) => a + r.timeMin, 0);
  const totPuz = rooms.reduce((a, r) => a + r.puzzles, 0);
  const isDev = !game.rooms;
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
          <li>{rooms.length} stanze</li>
          <li>fino a {totPuz} enigmi per partita</li>
          <li>fino a {game.timeLimitMin} minuti</li>
          <li>Competenze: {game.skills.map((s) => SKILL_LABEL[s] ?? s).join(", ")}</li>
        </ul>
        <div className="co-actions">
          <Link to="/company/candidates" className="co-btn co-btn-primary">Invita candidati</Link>
          <Link to={`/company/games/${game.id}/edit`} className="co-btn co-btn-secondary">Modifica gioco</Link>
        </div>
      </section>

      <section className="co-card">
        <h2 className="co-h2">Le {rooms.length} stanze</h2>
        <div className="co-scroll">
          <table className="co-table">
            <thead>
              <tr><th>Livello</th><th>Stanza</th><th>Ambiente</th><th>Tempo</th><th>Enigmi per partita</th></tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id}>
                  <td>{r.level}</td>
                  <td>{r.title}</td>
                  <td>{r.environment}</td>
                  <td>{r.timeMin} min</td>
                  <td>{r.puzzles}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row" colSpan={3}>Totale (durata massima)</th><td>{totMin} min</td><td>{totPuz}</td></tr>
            </tfoot>
          </table>
        </div>
        <p className="co-muted co-top">
          Competenze valutate: {game.skills.map((s) => SKILL_LABEL[s] ?? s).join(", ")}.
        </p>
        <p className="co-notice co-top" role="note">
          Gli enigmi sono estratti a caso per ogni candidato da un insieme più ampio; {isDev ? "il candidato sceglie il linguaggio tra 15." : `prove pratiche e teoriche; riferimenti: ${game.references}.`}
          Il testo degli enigmi e le soluzioni sono riservati e restano sul server.
        </p>
      </section>

      {isDev && <section className="co-card">
        <h2 className="co-h2">Linguaggi disponibili</h2>
        <ul className="co-meta">
          {LANGUAGES.map((l) => <li key={l.id}>{l.name}</li>)}
        </ul>
      </section>}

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
