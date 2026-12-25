import { useState } from "react";
import { api } from "./api";
import { roomsCount } from "./customGames";
import { minutesLabel, roleName, skillName } from "./format";
import { copyText } from "./InviteCard";
import { PlanNotice } from "./PlanNotice";
import { Link, navigate } from "./router";
import { useAccess } from "./team";
import type { CustomGame } from "./types";
import { ErrorBox, Loader, useToast } from "./ui";
import { useGames } from "./useGames";

/** Giochi che hanno la demo pubblica (landing/DemoPage.tsx). */
const hasDemo = (role: string) => role === "sviluppatore" || role === "elettricista" || role === "sistemista";

/** Si apre a parte per non lasciare l'area. */
export function DemoLink({ role, title }: { role: string; title: string }) {
  if (!hasDemo(role)) return null;
  return (
    <a href={`/demo?gioco=${role}`} target="_blank" rel="noopener" className="co-btn co-btn-secondary">
      Prova la demo<span className="co-sr"> di {title} (nuova scheda)</span>
    </a>
  );
}

/** Il link pubblico della demo, da mettere in un annuncio di lavoro. */
function AdLink({ role, title, onCopied }: { role: string; title: string; onCopied: (message: string) => void }) {
  const [failed, setFailed] = useState(false);
  if (!hasDemo(role)) return null;
  const url = `${location.origin}/demo?gioco=${role}`;
  async function copy() {
    const ok = await copyText(url);
    setFailed(!ok);
    if (ok) onCopied("Link copiato: chi legge l'annuncio prova due stanze, senza account.");
  }
  return (
    <>
      <button type="button" className="co-btn co-btn-secondary" onClick={() => void copy()}>
        Copia il link per l'annuncio<span className="co-sr"> di {title}</span>
      </button>
      {failed && (
        <label className="co-field">
          <span role="alert">Copia non riuscita: seleziona il link e copialo a mano.</span>
          <input readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

export function GamesPage() {
  const { edit } = useAccess();
  const { games, customGames, error, reload } = useGames();
  const [busy, setBusy] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const toast = useToast();

  async function archive(g: CustomGame) {
    if (!window.confirm(`Archiviare "${g.name}"? Non si potrà più usare per nuovi inviti. Gli inviti già creati e i risultati restano.`)) return;
    setBusy(g.id);
    setArchiveError(null);
    try {
      await api.archiveCustomGame(g.id);
      toast.show(`"${g.name}" archiviato.`);
      reload();
    } catch (e) {
      setArchiveError(e instanceof Error ? e.message : "Archiviazione non riuscita.");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!games) {
    return (
      <Loader />
    );
  }

  return (
    <div className="co-stack">
      {toast.node}
      <p className="co-lead">
        Ogni gioco è un'escape room 3D pensata per un ruolo.{" "}
        {edit && (
          <>
            Usa un gioco pronto oppure scegli tu le stanze e il loro ordine.
            Puoi anche <Link to="/company/rooms">scrivere stanze tue</Link> o <Link to="/company/games/ai">farne scrivere una bozza all'IA</Link>.
          </>
        )}
      </p>

      <section aria-labelledby="co-h-own">
        <div className="co-row-between">
          <h2 className="co-h2" id="co-h-own">I tuoi giochi</h2>
          {edit && <Link to="/company/games/new" className="co-btn co-btn-primary">Crea gioco</Link>}
        </div>
        <PlanNotice resource="games" refresh={customGames} />
        {archiveError && <p className="co-alert co-alert-err" role="alert">{archiveError}</p>}
        {customGames.length === 0 ? (
          <p className="co-muted">{edit ? "Non hai ancora creato giochi." : "L'azienda non ha ancora creato giochi."}</p>
        ) : (
          <div className="co-grid-cards">
            {customGames.map((g) => {
              const rooms = g.rooms;
              const old = rooms.filter((r) => r.latestId).length;
              return (
                <article key={g.id} className="co-card co-game">
                  <h3 className="co-h2">{g.name}</h3>
                  <p>{rooms.map((r) => r.title).join(" → ")}</p>
                  <ul className="co-meta">
                    <li>{roleName(g.role)}</li>
                    <li>{roomsCount(g.roomIds.length)}</li>
                    <li>durata massima {minutesLabel(rooms.reduce((n, r) => n + r.timeSec, 0))}</li>
                    <li>{g.candidates} {g.candidates === 1 ? "candidato invitato" : "candidati invitati"}</li>
                  </ul>
                  {edit && old > 0 && (
                    <p className="co-notice">
                      {old === 1 ? "Una stanza è" : `${old} stanze sono`} in una versione vecchia: con Modifica la puoi aggiornare.
                    </p>
                  )}
                  {edit && <div className="co-actions">
                    <button type="button" className="co-btn co-btn-primary" onClick={() => navigate(`/company/candidates?game=${g.id}&new=1`)}>
                      Invita<span className="co-sr"> a {g.name}</span>
                    </button>
                    <Link to={`/company/games/${g.id}/edit`} className="co-btn co-btn-secondary">
                      Modifica<span className="co-sr"> {g.name}</span>
                    </Link>
                    <button type="button" className="co-btn co-btn-secondary" disabled={busy === g.id} onClick={() => void archive(g)}>
                      Archivia<span className="co-sr"> {g.name}</span>
                    </button>
                  </div>}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="co-h-ready">
        <h2 className="co-h2" id="co-h-ready">Giochi pronti</h2>
        <div className="co-grid-cards">
          {games.map((g) => (
            <article key={g.id} className="co-card co-game">
              <h3 className="co-h2">{g.title}</h3>
              <p>{g.rooms.map((r) => r.title).join(" → ")}</p>
              <ul className="co-meta">
                <li>{g.rooms.length} stanze</li>
                <li>durata massima {minutesLabel(g.totalSec)}</li>
                <li>{g.playedCount} candidati hanno giocato</li>
              </ul>
              <p className="co-caption">Competenze: {g.skills.map(skillName).join(", ")}</p>
              <div className="co-actions">
                <Link to={`/company/games/${g.id}`} className="co-btn co-btn-secondary">
                  Vedi dettagli
                </Link>
                <DemoLink role={g.id} title={g.title} />
                <AdLink role={g.id} title={g.title} onCopied={toast.show} />
                {edit && <button
                  type="button"
                  className="co-btn co-btn-primary"
                  onClick={() => navigate(`/company/candidates?role=${g.id}&new=1`)}
                >
                  Invita a questo gioco
                </button>}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
