// "Salva come bozze": una stanza alla volta, con le rotte di sempre. Non pubblica mai.
import { ApiError, type api } from "../api";
import { activitiesOf } from "../room-editor/draft";
import type { RoomDraft } from "../room-editor/types";

export type SaveApi = Pick<typeof api, "createCustomRoom" | "customRooms" | "customRoom">;

const same = (a: RoomDraft, b: RoomDraft): boolean =>
  a.title === b.title && JSON.stringify(activitiesOf(a).map((x) => x.prompt)) === JSON.stringify(activitiesOf(b).map((x) => x.prompt));

/**
 * Salva le bozze che non sono in `saved` (posizione: id) e restituisce il motivo per quelle rimaste fuori.
 * retry: c'è già stato un tentativo. Una stanza può essere arrivata al server anche se la risposta si è persa: prima di rimandarla si cerca.
 */
export async function saveRooms(drafts: (RoomDraft | null)[], saved: Record<number, string>, retry: boolean, server: SaveApi, onSaved: (index: number, id: string) => void): Promise<Record<number, string>> {
  const failed: Record<number, string> = {};
  const taken = new Set(Object.values(saved));
  async function find(draft: RoomDraft): Promise<string | undefined> {
    for (const r of (await server.customRooms()).rooms) {
      if (r.title === draft.title && !taken.has(r.id) && same((await server.customRoom(r.id)).draft, draft)) return r.id;
    }
  }
  for (const [i, draft] of drafts.entries()) {
    if (!draft || saved[i]) continue;
    try {
      const id = (retry ? await find(draft) : undefined) ?? (await server.createCustomRoom(draft)).id;
      taken.add(id);
      onSaved(i, id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) throw e; // accesso scaduto: si torna qui dopo
      failed[i] = e instanceof Error ? e.message : "Salvataggio non riuscito.";
    }
  }
  return failed;
}
