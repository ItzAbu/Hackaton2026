import { useCallback, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { api, getToken } from "./api";
import { MAX_ROOMS, OWN_ROLE, activitiesCount, puzzlesCount, roomsCount, viewsText, withLatest, type PlayableRoom } from "./customGames";
import { minutesLabel, roleName } from "./format";
import { PlanNotice } from "./PlanNotice";
import { Link, navigate, useLeaveGuard } from "./router";
import type { CustomGame, CustomRoomItem, Game } from "./types";
import { ErrorBox, Loader } from "./ui";
import { useCustomRooms } from "./useCustomRooms";
import { useGames } from "./useGames";

/** Oltre questa durata si dà un consiglio, senza bloccare */
const LONG_SEC = 30 * 60;

/** Crea (senza id) o modifica un gioco fatto di stanze pronte dello stesso ruolo e di stanze scritte dall'azienda. */
export function GameEditorPage({ id }: { id?: string }) {
  const { games, customGames, error, reload } = useGames();
  const own = useCustomRooms();
  if (error ?? own.error) return <ErrorBox message={(error ?? own.error)!} onRetry={() => { if (error) reload(); if (own.error) own.reload(); }} />;
  if (!games || !own.rooms) return <Loader />;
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
  return <Editor games={games} own={own.rooms} game={game} />;
}

function Editor({ games, own, game }: { games: Game[]; own: CustomRoomItem[]; game?: CustomGame }) {
  const [name, setName] = useState(game?.name ?? "");
  const [role, setRole] = useState<string>(game?.role ?? new URLSearchParams(location.search).get("role") ?? "");
  const base = games.find((g) => g.id === role) ?? (role === OWN_ROLE ? undefined : games[0]);
  const readyRooms = base?.rooms ?? [];
  const [roomIds, setRoomIds] = useState<string[]>(game?.roomIds ?? []);
  const [said, setSaid] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const snapshot = JSON.stringify([name, role, roomIds]);
  const [initial] = useState(snapshot);
  const stored = useRef(false);
  // Senza token si sta andando all'accesso: niente domanda
  const canLeave = useCallback(() => stored.current || !getToken() || window.confirm("Ci sono modifiche non salvate. Vuoi uscire e perderle?"), []);
  useLeaveGuard(snapshot !== initial, canLeave);

  const saved = game?.rooms ?? [];
  const ownRooms = own.flatMap((r) => r.published ?? []);
  // Le stanze già nel gioco (anche archiviate o in una versione vecchia) si conoscono solo da `saved`
  const known: PlayableRoom[] = [...saved, ...readyRooms, ...ownRooms.map((r) => ({ ...r, custom: true as const }))];
  const chosen = roomIds.flatMap((id) => known.find((r) => r.id === id) ?? []);
  const full = roomIds.length >= MAX_ROOMS;
  const total = chosen.reduce((n, r) => n + r.timeSec, 0);

  function toggle(id: string, title: string) {
    const on = roomIds.includes(id);
    if (!on && full) {
      setSaid(`Hai già scelto ${MAX_ROOMS} stanze: togline una.`);
      return;
    }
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

  /** Passa alla versione pubblicata ora; se è già nell'elenco la vecchia si toglie. */
  function update(room: PlayableRoom) {
    const next = withLatest(roomIds, [room]);
    setRoomIds(next.filter((id, i) => next.indexOf(id) === i));
    setSaid(`${room.title} aggiornata alla versione pubblicata.`);
  }

  function changeRole(next: string) {
    const kept = roomIds.filter((id) => known.find((r) => r.id === id)?.custom);
    setRole(next);
    setRoomIds(kept);
    setSaid(kept.length < roomIds.length ? "Ruolo cambiato: le stanze pronte scelte sono state tolte." : "Ruolo cambiato.");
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
      const body = { name: name.trim(), role: base?.id ?? OWN_ROLE, roomIds };
      await (game ? api.updateCustomGame(game.id, body) : api.createCustomGame(body));
      stored.current = true;
      navigate("/company/games");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Salvataggio non riuscito.");
      setSaving(false);
    }
  }

  return (
    <form className="co-stack" onSubmit={(e) => void save(e)}>
      <p className="co-lead">Scegli da 1 a {MAX_ROOMS} stanze, pronte o scritte da te, e mettile nell'ordine che preferisci.</p>
      {!game && <PlanNotice resource="games" />}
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
            <select value={base?.id ?? OWN_ROLE} onChange={(e) => changeRole(e.target.value)}>
              {games.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              <option value={OWN_ROLE}>{roleName(OWN_ROLE)}</option>
            </select>
          </label>
        </div>
        <p className="co-caption co-top">Il nome lo vede solo la tua azienda. Se cambi ruolo restano solo le stanze scritte da te. "{roleName(OWN_ROLE)}" usa solo le tue.</p>
      </section>

      <section className="co-card" aria-labelledby="co-h-mine">
        <h2 className="co-h2" id="co-h-mine">Le mie stanze</h2>
        {ownRooms.length === 0 ? (
          <p className="co-muted">
            {own.length === 0 ? "Non hai ancora scritto stanze." : "Le tue stanze sono ancora in bozza: qui compaiono quelle pubblicate."}{" "}
            <Link to={own.length === 0 ? "/company/rooms/new" : "/company/rooms"}>{own.length === 0 ? "Crea stanza" : "Vai alle tue stanze"}</Link>
          </p>
        ) : (
          <ul className="co-list">
            {ownRooms.map((r) => {
              const older = chosen.find((c) => c.latestId === r.id);
              return (
                <RoomRow key={r.id} title={r.title} on={roomIds.includes(r.id)} full={full}
                  onToggle={older ? undefined : () => toggle(r.id, r.title)}
                  info={`${minutesLabel(r.timeSec)}, ${activitiesCount(r.puzzleCount)}: ${viewsText(r.views, "domande a scelta")}.${older ? " Nel gioco c'è una versione vecchia: aggiornala qui sotto." : ""}`} />
              );
            })}
          </ul>
        )}
        <p className="co-caption co-top">Non sai da dove partire? <Link to="/company/games/ai">Fai scrivere una bozza all'IA</Link>.</p>
      </section>

      {base && <section className="co-card" aria-labelledby="co-h-rooms">
        <h2 className="co-h2" id="co-h-rooms">Stanze pronte</h2>
        <ul className="co-list">
          {base.rooms.map((r, i) => (
            <RoomRow key={r.id} title={r.title} on={roomIds.includes(r.id)} full={full} onToggle={() => toggle(r.id, r.title)}
              info={`Livello ${i + 1}, ${minutesLabel(r.timeSec)}, ${puzzlesCount(r.puzzleCount)}. Attività: ${viewsText(r.views)}.`} />
          ))}
        </ul>
        <p className="co-caption">
          Gli enigmi sono estratti a caso per ogni candidato
          {base.rooms.some((r) => r.views.length > 0) ? ": non tutte le attività elencate escono in ogni partita." : "."}
        </p>
      </section>}

      <section className="co-card co-match" aria-labelledby="co-h-order">
        <header>
          <h2 className="co-h2" id="co-h-order">Ordine delle stanze</h2>
          {chosen.length > 0 && <p className="co-muted">{roomsCount(chosen.length)}, durata massima {minutesLabel(total)}</p>}
        </header>
        {total > LONG_SEC && <p className="co-muted">Più di {LONG_SEC / 60} minuti: una prova lunga può scoraggiare chi la riceve. Per una prima selezione valuta di togliere una stanza.</p>}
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
                  <span>
                    {i + 1}. <strong>{r.title}</strong>
                    {r.latestId && <span className="co-caption co-block">Versione vecchia: ne hai pubblicata una più recente.</span>}
                    {r.archived && <span className="co-caption co-block">Archiviata: resta nel gioco, ma se la togli non la puoi rimettere.</span>}
                  </span>
                  {/* aria-disabled e non disabled: arrivati in cima o in fondo il focus resta sul pulsante */}
                  <span className="co-actions">
                    {r.latestId && (
                      <button type="button" className="co-btn co-btn-secondary" onClick={() => update(r)}>
                        Aggiorna<span className="co-sr"> {r.title}</span>
                      </button>
                    )}
                    {r.custom && !ownRooms.some((o) => o.id === r.id) && (
                      <button type="button" className="co-btn co-btn-secondary" onClick={() => toggle(r.id, r.title)}>
                        Togli<span className="co-sr"> {r.title}</span>
                      </button>
                    )}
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

function RoomRow({ title, info, on, full, onToggle }: { title: string; info: string; on: boolean; full: boolean; onToggle?: () => void }) {
  return (
    <li className="co-list-row">
      <span>
        <strong>{title}</strong>
        <span className="co-caption co-block">{info}</span>
      </span>
      {onToggle && (
        <button type="button" className="co-btn co-btn-secondary" aria-disabled={!on && full} onClick={onToggle}>
          {on ? "Togli" : "Aggiungi"}<span className="co-sr"> {title}</span>
        </button>
      )}
    </li>
  );
}
