import type { Db } from "../db/client.js";
import { validateEvent, type ValidEvent } from "./schema.js";

export interface IngestResult {
  accepted: number;
  duplicates: number;
  discarded: number;
}

export async function ingestEvents(
  db: Db,
  sessionId: string,
  rawEvents: unknown[],
): Promise<IngestResult> {
  let discarded = 0;
  let duplicates = 0;
  const seen = new Set<string>();
  const valid: ValidEvent[] = [];

  for (const raw of rawEvents) {
    const ev = validateEvent(raw);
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
    await db.event.createMany({
      data: fresh.map((e) => ({
        sessionId,
        eventId: e.id,
        t: e.t,
        type: e.type,
        roomId: e.roomId ?? null,
        puzzleId: e.puzzleId ?? null,
        data: JSON.stringify(e.data),
      })),
    });
  }

  return { accepted: fresh.length, duplicates, discarded };
}
