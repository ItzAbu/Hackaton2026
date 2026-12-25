import { useState } from "react";
import { api } from "./api";
import { relDate, ErrorBox, Loader, useToast } from "./ui";
import { activitiesCount } from "./customGames";
import { duplicate } from "./room-editor/draft";
import { minutesLabel } from "./format";
import { PlanNotice } from "./PlanNotice";
import { Link } from "./router";
import { useAccess } from "./team";
import type { CustomRoomItem } from "./types";
import { useCustomRooms } from "./useCustomRooms";

const statusText = (r: CustomRoomItem): string =>
  !r.published ? "Bozza" : r.status === "published" ? "Pubblicata" : "Pubblicata, con modifiche in bozza";

/** Stanze scritte dall'azienda: bozze e pubblicate. */
export function RoomsPage() {
  const { edit } = useAccess();
  const { rooms, error, reload } = useCustomRooms();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const toast = useToast();

  async function archive(r: CustomRoomItem) {
    const name = r.title || "Stanza senza nome";
    const after = r.published
      ? "Non si potrà più scegliere per altri giochi. I giochi che la usano già, gli inviti e i risultati restano."
      : "La bozza non si potrà più riaprire.";
    if (!window.confirm(`Archiviare "${name}"? ${after}`)) return;
    await act(r, async () => {
      await api.archiveCustomRoom(r.id);
      return `"${name}" archiviata.`;
    });
  }

  const copy = (r: CustomRoomItem) => act(r, async () => {
    const made = await api.createCustomRoom(duplicate((await api.customRoom(r.id)).draft));
    return `Creata "${made.title}".`;
  });

  /** Un'azione su una stanza: poi l'elenco si ricarica e si dice com'è andata. */
  async function act(r: CustomRoomItem, action: () => Promise<string>) {
    setBusy(r.id);
    setActionError(null);
    try {
      toast.show(await action());
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Operazione non riuscita.");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!rooms) return <Loader />;

  return (
    <div className="co-stack">
      {toast.node}
      <p className="co-lead">Stanze scritte dalla tua azienda.{edit && " Quando ne pubblichi una la puoi mettere in un gioco e usarla negli inviti."}</p>
      {edit && <div className="co-actions">
        <Link to="/company/rooms/new" className="co-btn co-btn-primary">Crea stanza</Link>
        {rooms.some((r) => r.published) && <Link to="/company/games/new" className="co-btn co-btn-secondary">Crea gioco</Link>}
      </div>}
      <PlanNotice resource="rooms" refresh={rooms} />
      {actionError && <p className="co-alert co-alert-err" role="alert">{actionError}</p>}
      <section className="co-card" aria-label="Le mie stanze">
        {rooms.length === 0 ? (
          <p className="co-muted">{edit ? "Non hai ancora creato stanze." : "L'azienda non ha ancora creato stanze."}</p>
        ) : (
          <ul className="co-list">
            {rooms.map((r) => {
              const title = r.title || "Stanza senza nome";
              return (
                <li key={r.rootId} className="co-list-row">
                  <span>
                    <strong>{title}</strong>
                    <span className="co-caption co-block">
                      {statusText(r)}
                      {r.published ? `. ${activitiesCount(r.published.puzzleCount)}, ${minutesLabel(r.published.timeSec)}, versione ${r.published.version}` : ""}.
                      {" "}Creata il {relDate(r.createdAt)}.
                    </span>
                  </span>
                  {edit && <span className="co-actions">
                    <Link to={`/company/rooms/${r.id}/edit`} className="co-btn co-btn-secondary">Modifica<span className="co-sr"> {title}</span></Link>
                    <button type="button" className="co-btn co-btn-secondary" disabled={busy !== null} onClick={() => void copy(r)}>
                      Duplica<span className="co-sr"> {title}</span>
                    </button>
                    <button type="button" className="co-btn co-btn-secondary" disabled={busy !== null} onClick={() => void archive(r)}>
                      Archivia<span className="co-sr"> {title}</span>
                    </button>
                  </span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
