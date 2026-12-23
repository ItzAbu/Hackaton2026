import { useState } from "react";
import { KINDS, copyable, propName, type CopySource } from "./draft";
import type { Activity, RoomDraft, RoomEnvironment, RoomItem } from "./types";

/** Altre stanze dell'azienda, chieste al server da chi usa l'editor. */
export interface OtherRooms {
  list: () => Promise<{ id: string; title: string }[]>;
  draft: (id: string) => Promise<RoomDraft>;
}

const failed = (e: unknown) => (e instanceof Error ? e.message : "Stanze non disponibili.");

/** Porta sull'arredo aperto una copia di un'attività già scritta, qui o in un'altra stanza. */
export function CopyActivity({ env, draft, target, others, onPick }: {
  env: RoomEnvironment; draft: RoomDraft; target: RoomItem; others?: OtherRooms; onPick: (a: Activity) => boolean;
}) {
  const [rooms, setRooms] = useState<{ id: string; title: string }[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [loaded, setLoaded] = useState<{ id: string; draft: RoomDraft } | null>(null);
  const [error, setError] = useState("");

  function loadRooms() {
    setError("");
    others?.list().then(setRooms, (e: unknown) => setError(failed(e)));
  }
  function chooseRoom(id: string) {
    setChosen(id);
    setError("");
    if (id) others?.draft(id).then((d) => setLoaded({ id, draft: d }), (e: unknown) => { setError(failed(e)); setChosen(""); });
  }
  function pick(a: Activity, button: HTMLElement) {
    const details = button.closest("details")!; // prima di onPick, che può togliere il pulsante
    if (onPick(a)) details.open = false;
  }

  const here = copyable(env, target, draft);
  const list = (sources: CopySource[], none: string) => sources.length === 0 ? <p className="co-muted">{none}</p> : (
    <ul className="co-list">
      {sources.map(({ item, activity }) => (
        <li key={item.point} className="co-list-row">
          <span>
            <strong>{activity.title.trim() || "Attività senza titolo"}</strong>
            <span className="co-caption co-block">{KINDS[activity.kind].name}{sources === here && `. Arredo: ${propName(env, item).toLowerCase()}`}</span>
          </span>
          <button type="button" className="co-btn co-btn-secondary" onClick={(e) => pick(activity, e.currentTarget)}>Copia qui<span className="co-sr">: {activity.title}</span></button>
        </li>
      ))}
    </ul>
  );

  return (
    <details className="re-more" onToggle={(e) => { if (e.currentTarget.open && !rooms) loadRooms(); }}>
      <summary>Copia un'attività già scritta</summary>
      <p className="co-muted">Vedi solo le attività adatte a: {propName(env, target).toLowerCase()}. La copia si può modificare e l'originale resta com'è.</p>
      <h4>Da questa stanza</h4>
      {list(here, "Negli altri arredi non c'è un'attività adatta.")}
      {others && (
        <>
          <label className="co-field">
            <span>Prendi da un'altra stanza</span>
            <select value={chosen} disabled={!rooms?.length} onChange={(e) => chooseRoom(e.target.value)}>
              <option value="">{!rooms ? (error ? "Elenco non disponibile" : "Carico le stanze...") : rooms.length ? "Scegli una stanza" : "Non ci sono altre stanze"}</option>
              {rooms?.map((r) => <option key={r.id} value={r.id}>{r.title || "Stanza senza nome"}</option>)}
            </select>
          </label>
          {error && (
            <div className="co-alert co-alert-err" role="alert">
              <p>{error}</p>
              {!rooms && <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={loadRooms}>Riprova</button></div>}
            </div>
          )}
          {chosen && (loaded?.id === chosen ? list(copyable(env, target, loaded.draft), "In quella stanza non c'è un'attività adatta.") : !error && <p role="status">Carico la stanza...</p>)}
        </>
      )}
    </details>
  );
}
