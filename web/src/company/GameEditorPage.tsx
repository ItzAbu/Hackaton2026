import { useState, type CSSProperties, type FormEvent } from "react";
import { api } from "./api";
import { roomsCount, viewsText } from "./customGames";
import { minutesLabel } from "./format";
import { Link, navigate } from "./router";
import type { CustomGame, Game } from "./types";
import { ErrorBox, Loader } from "./ui";
import { useGames } from "./useGames";

/** Crea (senza id) o modifica un gioco fatto di stanze già pronte dello stesso ruolo. */
export function GameEditorPage({ id }: { id?: string }) {
  const { games, customGames, error, reload } = useGames();
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!games) return <Loader />;
  const game = customGames.find((g) => g.id === id);
  if (id && !game) {
    return (
      <div className="co-card co-empty">
        <h2 className="co-h2">Gioco non disponibile</h2>
        <p className="co-muted">Questo gioco non esiste o è stato archiviato.</p>
        <Link to="/company/games" className="co-btn co-btn-secondary">Torna ai giochi</Link>
      </div>
    );
  }
  return <Editor games={games} game={game} />;
}

function Editor({ games, game }: { games: Game[]; game?: CustomGame }) {
  const [name, setName] = useState(game?.name ?? "");
  const [role, setRole] = useState<string>(game?.role ?? new URLSearchParams(location.search).get("role") ?? "");
  const base = games.find((g) => g.id === role) ?? games[0]!;
  const [roomIds, setRoomIds] = useState<string[]>(game?.roomIds ?? []);
  const [said, setSaid] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const chosen = roomIds.flatMap((id) => base.rooms.find((r) => r.id === id) ?? []);
  const total = chosen.reduce((n, r) => n + r.timeSec, 0);

  function toggle(id: string, title: string) {
    const on = roomIds.includes(id);
    setRoomIds(on ? roomIds.filter((x) => x !== id) : [...roomIds, id]);
    setSaid(on ? `${title} tolta.` : `${title} aggiunta in posizione ${roomIds.length + 1}.`);
  }

  function move(i: number, step: 1 | -1) {
    const j = i + step;
    if (j < 0 || j >= roomIds.length) return;
    const next = [...roomIds];
    [next[i], next[j]] = [next[j], next[i]];
    setRoomIds(next);
    setSaid(`${chosen[i].title} ora in posizione ${j + 1} di ${next.length}.`);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (roomIds.length === 0) {
      setErr("Scegli almeno una stanza.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const body = { name: name.trim(), role: base.id, roomIds };
      await (game ? api.updateCustomGame(game.id, body) : api.createCustomGame(body));
      navigate("/company/games");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Salvataggio non riuscito.");
      setSaving(false);
    }
  }

  return (
    <form className="co-stack" onSubmit={(e) => void save(e)}>
      <p className="co-lead">Scegli da 1 a {base.rooms.length} stanze già pronte e mettile nell'ordine che preferisci.</p>
      {game && game.candidates > 0 && (
        <p className="co-notice" role="note">
          Gli inviti già creati restano con le stanze di prima. Se cambi le stanze o l'ordine, i risultati vecchi e nuovi non si confrontano tra loro.
        </p>
      )}

      <section className="co-card">
        <div className="co-form-grid">
          <label className="co-field">
            <span>Nome del gioco</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoComplete="off" />
          </label>
          <label className="co-field">
            <span>Ruolo</span>
            <select value={base.id} onChange={(e) => { setRole(e.target.value); setRoomIds([]); setSaid("Ruolo cambiato: scegli di nuovo le stanze."); }}>
              {games.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </label>
        </div>
        <p className="co-caption co-top">Il nome lo vede solo la tua azienda. Se cambi ruolo, le stanze scelte si azzerano.</p>
      </section>

      <section className="co-card" aria-labelledby="co-h-rooms">
        <h2 className="co-h2" id="co-h-rooms">Stanze pronte</h2>
        <ul className="co-list">
          {base.rooms.map((r, i) => {
            const on = roomIds.includes(r.id);
            return (
              <li key={r.id} className="co-list-row">
                <span>
                  <strong>{r.title}</strong>
                  <span className="co-caption co-block">
                    Livello {i + 1}, {minutesLabel(r.timeSec)}, {r.puzzleCount} enigmi. Attività: {viewsText(r.views)}.
                  </span>
                </span>
                <button type="button" className="co-btn co-btn-secondary" onClick={() => toggle(r.id, r.title)}>
                  {on ? "Togli" : "Aggiungi"}<span className="co-sr"> {r.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="co-caption">
          Gli enigmi sono estratti a caso per ogni candidato
          {base.rooms.some((r) => r.views.length > 0) ? ": non tutte le attività elencate escono in ogni partita." : "."}
        </p>
      </section>

      <section className="co-card co-match" aria-labelledby="co-h-order">
        <header>
          <h2 className="co-h2" id="co-h-order">Ordine delle stanze</h2>
          {chosen.length > 0 && <p className="co-muted">{roomsCount(chosen.length)}, durata massima {minutesLabel(total)}</p>}
        </header>
        {chosen.length === 0 ? (
          <p className="co-muted co-top">Nessuna stanza scelta: aggiungine almeno una dall'elenco qui sopra.</p>
        ) : (
          <>
            <ol className="co-line" aria-hidden="true" style={{ "--levels": 0, "--rooms": chosen.length } as CSSProperties}>
              {chosen.map((r) => (
                <li key={r.id} className="co-seg" style={{ "--share": r.timeSec / total } as CSSProperties}>
                  <i className="co-run" style={{ "--run": "100%" } as CSSProperties} />
                  <strong>{r.title}</strong>
                  <span>{minutesLabel(r.timeSec)}</span>
                </li>
              ))}
            </ol>
            <ol className="co-list co-top">
              {chosen.map((r, i) => (
                <li key={r.id} className="co-list-row">
                  <span>{i + 1}. <strong>{r.title}</strong></span>
                  {/* aria-disabled e non disabled: arrivati in cima o in fondo il focus resta sul pulsante */}
                  <span className="co-actions">
                    <button type="button" className="co-btn co-btn-secondary" aria-disabled={i === 0} onClick={() => move(i, -1)}>
                      Sposta su<span className="co-sr"> {r.title}</span>
                    </button>
                    <button type="button" className="co-btn co-btn-secondary" aria-disabled={i === chosen.length - 1} onClick={() => move(i, 1)}>
                      Sposta giù<span className="co-sr"> {r.title}</span>
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="co-sr" role="status" aria-live="polite">{said}</p>
      </section>

      {err && <p className="co-alert co-alert-err" role="alert">{err}</p>}
      <div className="co-actions">
        <button type="submit" className="co-btn co-btn-primary" disabled={saving}>
          {saving ? "Salvo..." : game ? "Salva modifiche" : "Crea gioco"}
        </button>
        <Link to="/company/games" className="co-btn co-btn-secondary">Annulla</Link>
      </div>
    </form>
  );
}
