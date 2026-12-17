import type { Db } from "../db/client.js";
import { getRoom } from "../rooms/catalog.js";
import { isLegacySession, roleRooms } from "../services/game.js";
import type { Room } from "../rooms/types.js";
import { validateEvent, type ValidEvent } from "./schema.js";

/** Tetto di eventi salvati per sessione: gli eccedenti si scartano. */
export const MAX_EVENTS_PER_SESSION = 5000;

export interface IngestResult {
  accepted: number;
  duplicates: number;
  discarded: number;
}

/**
 * Valida e salva gli eventi di una sessione. Se `room` manca, la stanza si ricava dalla sessione nel DB.
 * Gli eventi non validi per la stanza e quelli oltre il tetto vanno in `discarded`.
 */
export async function ingestEvents(
  db: Db,
  sessionId: string,
  rawEvents: unknown[],
  room?: Room | Room[],
  opts: { maxEvents?: number } = {},
): Promise<IngestResult> {
  const maxEvents = opts.maxEvents ?? MAX_EVENTS_PER_SESSION;
  if (!room) {
    // Partita v2: le stanze del ruolo; partita vecchia: la sua stanza (dev-1)
    const s = await db.session.findUnique({ where: { id: sessionId }, select: { roomId: true } });
    room = !s ? undefined : isLegacySession(s) ? getRoom(s.roomId) : roleRooms();
    if (!room) return { accepted: 0, duplicates: 0, discarded: rawEvents.length };
  }
  let discarded = 0;
  let duplicates = 0;
  const seen = new Set<string>();
  const valid: ValidEvent[] = [];

  for (const raw of rawEvents) {
    const ev = validateEvent(raw, room);
    if (!ev) {
      discarded++;
    } else if (seen.has(ev.id)) {
      duplicates++;
    } else {
      seen.add(ev.id);
      valid.push(ev);
    }
  }

  let fresh = valid;
  if (valid.length > 0) {
    const existing = await db.event.findMany({
      where: { sessionId, eventId: { in: valid.map((e) => e.id) } },
      select: { eventId: true },
    });
    const known = new Set(existing.map((e) => e.eventId));
    fresh = valid.filter((e) => !known.has(e.id));
    duplicates += valid.length - fresh.length;
  }

  if (fresh.length > 0) {
    const stored = await db.event.count({ where: { sessionId } });
    const spaceLeft = Math.max(0, maxEvents - stored);
    if (fresh.length > spaceLeft) {
      discarded += fresh.length - spaceLeft;
      fresh = fresh.slice(0, spaceLeft);
    }
  }

  let accepted = fresh.length;
  if (fresh.length > 0) {
    const rows = fresh.map((e) => ({
      sessionId,
      eventId: e.id,
      t: e.t,
      type: e.type,
      roomId: e.roomId ?? null,
      puzzleId: e.puzzleId ?? null,
      data: JSON.stringify(e.data),
    }));
    try {
      await db.event.createMany({ data: rows });
    } catch (err) {
      // Due invii dello stesso gruppo in contemporanea (nuovo tentativo del client mentre il primo è in corso):
      // l'indice unico (sessionId, eventId) blocca il secondo. Si salvano uno a uno e i già presenti sono duplicati.
      if ((err as { code?: string }).code !== "P2002") throw err;
      accepted = 0;
      for (const row of rows) {
        try {
          await db.event.create({ data: row });
          accepted++;
        } catch (e) {
          if ((e as { code?: string }).code !== "P2002") throw e;
          duplicates++;
        }
      }
    }
  }

  return { accepted, duplicates, discarded };
}
