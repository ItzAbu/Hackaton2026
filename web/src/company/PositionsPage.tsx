// Posizioni aperte: chi si candida allo stesso posto, tutti con lo stesso gioco.
import { useState, type FormEvent } from "react";
import { api } from "./api";
import { GameSelect, pickGame } from "./InviteTarget";
import { LIST_PATH } from "./listUrl";
import { formatDay } from "./plans";
import { POSITION_STATE, positionGame, positionState, romeToday, usePositions, type PositionState } from "./positions";
import { Link } from "./router";
import { useAccess } from "./team";
import type { Position } from "./types";
import { ErrorBox, focusOnMount, Loader, showOnMount } from "./ui";
import { useGames } from "./useGames";

const MAX_TITLE = 80;
const BADGE: Record<PositionState, string> = { open: "co-badge-finished", closed: "co-badge-invited", expired: "co-badge-invite_expired" };
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Errore imprevisto.");

/** Titolo e scadenza, uguali per creare e per modificare. */
function Fields({ title, setTitle, closesAt, setClosesAt, min }: {
  title: string; setTitle: (v: string) => void; closesAt: string; setClosesAt: (v: string) => void; min?: string;
}) {
  return (
    <>
      <label className="co-field">
        <span>Titolo</span>
        <input ref={focusOnMount} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={MAX_TITLE} autoComplete="off" />
      </label>
      <label className="co-field">
        <span>Ultimo giorno per gli inviti (facoltativo)</span>
        <input type="date" value={closesAt} min={min} onChange={(e) => setClosesAt(e.target.value)} />
      </label>
    </>
  );
}

function CreateForm({ onDone }: { onDone: (p: Position) => void }) {
  const { games, customGames, error: gamesError } = useGames();
  const [title, setTitle] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [game, setGame] = useState("sviluppatore");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { role, customGameId } = pickGame(game, games, customGames);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!role) return;
    setSaving(true);
    setError(null);
    try {
      onDone((await api.createPosition({ title: title.trim(), role, customGameId, closesAt: closesAt || null })).position);
    } catch (err) {
      setError(messageOf(err));
      setSaving(false);
    }
  }

  return (
    <form id="co-new-position" className="co-form co-form-top" onSubmit={(e) => void create(e)}>
      <div className="co-form-grid">
        <Fields title={title} setTitle={setTitle} closesAt={closesAt} setClosesAt={setClosesAt} min={romeToday()} />
        <GameSelect value={customGameId ?? role ?? ""} onChange={setGame} games={games} customGames={customGames} failed={!!gamesError} />
      </div>
      <p className="co-caption">Il gioco non si potrà cambiare: tutti i candidati della posizione fanno la stessa prova.</p>
      <div className="co-actions">
        <button type="submit" className="co-btn co-btn-primary" disabled={saving || !role}>{saving ? "Creo..." : "Crea posizione"}</button>
      </div>
      {(error ?? gamesError) && <p className="co-alert co-alert-err" role="alert">{error ?? `Elenco dei giochi non caricato: ${gamesError}`}</p>}
    </form>
  );
}

function EditForm({ position, busy, onSave, onCancel }: {
  position: Position; busy: boolean; onSave: (v: Pick<Position, "title" | "closesAt">) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(position.title);
  const [closesAt, setClosesAt] = useState(position.closesAt ?? "");
  return (
    <form className="co-form" aria-label={`Modifica ${position.title}`} onSubmit={(e) => { e.preventDefault(); onSave({ title: title.trim(), closesAt: closesAt || null }); }}>
      <div className="co-form-grid">
        <Fields title={title} setTitle={setTitle} closesAt={closesAt} setClosesAt={setClosesAt} />
      </div>
      <p className="co-caption">Gli inviti già mandati tengono la loro scadenza.</p>
      <div className="co-actions">
        <button type="submit" className="co-btn co-btn-primary" disabled={busy}>{busy ? "Salvo..." : "Salva"}</button>
        <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={onCancel}>Annulla</button>
      </div>
    </form>
  );
}

/** Quanti, con il link ai loro nomi nell'elenco dei candidati. */
function Count({ n, one, many, filter, title }: { n: number; one: string; many: string; filter: string; title: string }) {
  const text = `${n} ${n === 1 ? one : many}`;
  return n > 0 ? <Link to={`${LIST_PATH}?${filter}`}>{text}<span className="co-sr"> per {title}</span></Link> : <>{text}</>;
}

const until = (p: Position, state: PositionState) =>
  !p.closesAt ? "Senza scadenza" : `${state === "expired" ? "Ultimo giorno per gli inviti:" : "Inviti fino al"} ${formatDay(p.closesAt)}`;

export function PositionsPage() {
  const { edit } = useAccess();
  const { positions, error, reload, loaded } = usePositions();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** ultimo cambiamento: il fuoco va qui, perché il pulsante premuto può essere sparito */
  const [status, setStatus] = useState({ text: "", n: 0 });

  const say = (text: string) => setStatus((s) => ({ text, n: s.n + 1 }));

  async function act(p: Position, action: () => Promise<string>) {
    setBusy(p.id);
    setActionError(null);
    try {
      say(await action());
      setEditing(null);
      reload();
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  const save = (p: Position, v: Pick<Position, "title" | "closesAt">) => act(p, async () => {
    await api.updatePosition(p.id, v);
    return `"${v.title}" salvata.`;
  });
  const toggle = (p: Position) => act(p, async () => {
    const status = p.status === "open" ? "closed" : "open";
    const { position } = await api.updatePosition(p.id, { status });
    if (status === "closed") return `"${p.title}" chiusa: niente inviti nuovi. Chi è già invitato può giocare.`;
    return positionState(position) === "expired" ? `"${p.title}" riaperta, ma l'ultimo giorno è passato: con Modifica spostalo.` : `"${p.title}" riaperta.`;
  });
  function remove(p: Position) {
    if (!window.confirm(`Eliminare la posizione "${p.title}"? I candidati e i loro risultati restano nell'elenco, senza posizione.`)) return;
    void act(p, async () => {
      await api.deletePosition(p.id);
      return `"${p.title}" eliminata. I suoi candidati restano nell'elenco.`;
    });
  }

  if (error && !loaded) return <ErrorBox message={error} onRetry={reload} />;
  if (!loaded) return <Loader />;

  return (
    <div className="co-stack">
      <p className="co-lead">Una posizione tiene insieme i candidati della stessa selezione: fanno tutti lo stesso gioco, quindi si possono confrontare.</p>
      {edit && (
        <section className="co-card" aria-labelledby="co-h-newpos">
          <div className="co-row-between">
            <h2 className="co-h2" id="co-h-newpos">Nuova posizione</h2>
            <button type="button" className={`co-btn ${creating ? "co-btn-secondary" : "co-btn-primary"}`} aria-expanded={creating} aria-controls="co-new-position" onClick={() => setCreating((v) => !v)}>
              {creating ? "Chiudi" : "Apri una posizione"}
            </button>
          </div>
          {creating && <CreateForm onDone={(p) => { setCreating(false); setActionError(null); say(`"${p.title}" creata: ora puoi invitare i candidati.`); reload(); }} />}
        </section>
      )}
      <section className="co-card" aria-labelledby="co-h-pos">
        <h2 className="co-h2" id="co-h-pos">Le tue posizioni</h2>
        {status.text && <p key={status.n} role="status" tabIndex={-1} ref={showOnMount} className="co-saved">{status.text}</p>}
        {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
        {error && <p className="co-alert co-alert-err" role="alert">Elenco non aggiornato: {error}</p>}
        {positions.length === 0 ? (
          <p className="co-muted">{edit ? "Non hai ancora posizioni. Gli inviti funzionano anche senza." : "L'azienda non ha ancora posizioni."}</p>
        ) : (
          <ul className="co-list">
            {positions.map((p) => {
              const state = positionState(p);
              return (
                <li key={p.id} className="co-list-row">
                  {editing === p.id ? (
                    <EditForm position={p} busy={busy === p.id} onSave={(v) => void save(p, v)} onCancel={() => { setEditing(null); say("Nessuna modifica."); }} />
                  ) : (
                    <>
                      <span className="co-request">
                        <strong>{p.title}</strong>{" "}
                        <span className={`co-badge co-badge-pill ${BADGE[state]}`}>{POSITION_STATE[state]}</span>
                        <span className="co-caption co-block">{positionGame(p)}. {until(p, state)}.</span>
                        <span className="co-block">
                          <Count n={p.counts.invited} one="invitato" many="invitati" filter={`posizione=${p.id}`} title={p.title} />,{" "}
                          <Count n={p.counts.completed} one="prova conclusa" many="prove concluse" filter={`stato=over&posizione=${p.id}`} title={p.title} />
                        </span>
                      </span>
                      {edit && (
                        <span className="co-actions">
                          {state === "open" && <Link to={`${LIST_PATH}?position=${p.id}&new=1`} className="co-btn co-btn-secondary">Invita<span className="co-sr"> per {p.title}</span></Link>}
                          <button type="button" className="co-btn co-btn-secondary" disabled={busy !== null} onClick={() => { setActionError(null); setStatus((s) => ({ ...s, text: "" })); setEditing(p.id); }}>Modifica<span className="co-sr"> {p.title}</span></button>
                          <button type="button" className="co-btn co-btn-secondary" disabled={busy !== null} onClick={() => void toggle(p)}>{p.status === "open" ? "Chiudi" : "Riapri"}<span className="co-sr"> {p.title}</span></button>
                          <button type="button" className="co-btn co-btn-secondary" disabled={busy !== null} onClick={() => remove(p)}>Elimina<span className="co-sr"> {p.title}</span></button>
                        </span>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
