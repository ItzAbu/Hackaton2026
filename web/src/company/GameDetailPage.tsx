import { useEffect, useState } from "react";
import { ApiError, api } from "./api";
import { DemoLink } from "./GamesPage";
import { minutesLabel, roleName, skillName } from "./format";
import { Link, navigate } from "./router";
import { LANGUAGES } from "./rooms";
import { useAccess } from "./team";
import type { Game } from "./types";
import { ErrorBox, Loader } from "./ui";

// Cosa viene misurato (docs/dati.md).
const MEASURED = [
  "Stanze ed enigmi risolti",
  "Precisione delle risposte",
  "Tempo e tentativi per ogni enigma",
  "Uso degli aiuti",
  "Anomalie (uscite dalla finestra, incolla)",
];

const KIND_LABEL = { pratica: "pratiche", teorica: "teoriche" } as const;
const NOT_FOUND = "__not_found__";

// Il componente viene rimontato con key={id} in routes.tsx: stato e richiesta partono puliti per ogni gioco.
export function GameDetailPage({ id }: { id: string }) {
  const { edit } = useAccess();
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    api.game(id).then(
      (g) => { if (alive) setGame(g); },
      (e: unknown) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 404) setError(NOT_FOUND);
        else setError(e instanceof Error ? e.message : "Errore di caricamento.");
      },
    );
    return () => { alive = false; };
  }, [id, attempt]);

  if (error === NOT_FOUND) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Gioco non disponibile</h2>
        <p className="co-muted">Questo gioco non esiste.</p>
        <Link to="/company/games" className="co-btn co-btn-secondary">Torna ai giochi</Link>
      </div>
    );
  }
  if (error) {
    return <ErrorBox message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  }
  if (!game) {
    return (
      <Loader />
    );
  }

  const totPuz = game.rooms.reduce((a, r) => a + r.puzzleCount, 0);
  const showKinds = game.rooms.some((r) => r.kinds);
  const skills = game.skills.map(skillName).join(", ");

  return (
    <div className="co-stack">
      <section className="co-card">
        <div className="co-row-between">
          <div>
            <h2 className="co-h2">{game.title}</h2>
            <p className="co-muted">Ruolo: {roleName(game.id)}</p>
          </div>
          <span className="co-badge co-badge-finished">Attivo</span>
        </div>
        <ul className="co-meta">
          <li>{game.rooms.length} stanze</li>
          <li>fino a {totPuz} enigmi per partita</li>
          <li>durata massima {minutesLabel(game.totalSec)}</li>
          <li>{game.playedCount} candidati dell'azienda hanno giocato</li>
          <li>Competenze: {skills}</li>
        </ul>
        <div className="co-actions">
          {edit && <button
            type="button"
            className="co-btn co-btn-primary"
            onClick={() => navigate(`/company/candidates?role=${game.id}&new=1`)}
          >
            Invita a questo gioco
          </button>}
          {edit && <Link to={`/company/games/new?role=${game.id}`} className="co-btn co-btn-secondary">Scegli tu le stanze</Link>}
          <DemoLink role={game.id} title={game.title} />
        </div>
      </section>

      <section className="co-card">
        <h2 className="co-h2">Le {game.rooms.length} stanze</h2>
        <div className="co-scroll">
          <table className="co-table">
            <thead>
              <tr>
                <th>Ordine</th><th>Stanza</th><th>Tempo</th><th>Enigmi per partita</th>
                {showKinds && <th>Tipo di prova</th>}
              </tr>
            </thead>
            <tbody>
              {game.rooms.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td>
                  <td>{r.title}</td>
                  <td>{minutesLabel(r.timeSec)}</td>
                  <td>{r.puzzleCount}</td>
                  {showKinds && <td>{r.kinds ? r.kinds.map((k) => KIND_LABEL[k]).join(", ") : "-"}</td>}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>Totale (durata massima)</th>
                <td>{minutesLabel(game.totalSec)}</td>
                <td>{totPuz}</td>
                {showKinds && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="co-notice co-top" role="note">
          Gli enigmi sono estratti a caso per ogni candidato da un insieme più ampio; {game.usesLanguages ? `il candidato sceglie il linguaggio tra ${LANGUAGES.length}.` : "prove pratiche e teoriche."}{" "}
          Il testo degli enigmi e le soluzioni sono riservati e restano sul server.
        </p>
      </section>

      {game.usesLanguages && (
        <section className="co-card">
          <h2 className="co-h2">Linguaggi disponibili</h2>
          <ul className="co-meta">
            {LANGUAGES.map((l) => <li key={l.id}>{l.name}</li>)}
          </ul>
        </section>
      )}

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
