// Carica nell'indice in memoria le stanze pubblicate dalle aziende (tabella CustomRoom). Una stanza pubblicata non
// cambia mai: basta aggiungere quelle nuove. Anche le archiviate: servono a inviti e partite già fatti.
// shortcut: tutte le stanze restano in memoria (5-10 KB l'una), da rivedere oltre qualche migliaio
import { z } from "zod";
import { prisma } from "../db/client.js";
import { ROOMS_BY_ID, addCompanyRoom } from "./registry.js";
import type { Room } from "./types.js";

const puzzleBase = {
  id: z.string(), level: z.number(), skill: z.string(), title: z.string(), prompt: z.string(), data: z.record(z.string(), z.unknown()),
  hints: z.array(z.string()), expectedSec: z.number(), points: z.number(),
};
const roomSchema = z.object({
  id: z.string(), role: z.string(), title: z.string(), level: z.number(), timeLimitSec: z.number().positive(), skills: z.array(z.string()),
  scene: z.object({
    layout: z.string(),
    props: z.array(z.object({
      id: z.string(), type: z.string(), position: z.tuple([z.number(), z.number(), z.number()]), rotationY: z.number().optional(),
      label: z.string().optional(), puzzleId: z.string().optional(), locked: z.boolean().optional(),
    })),
  }),
  puzzles: z.array(z.discriminatedUnion("type", [
    z.object({ ...puzzleBase, type: z.literal("choice"), solution: z.object({ optionId: z.string() }) }),
    z.object({ ...puzzleBase, type: z.literal("sequence"), solution: z.object({ order: z.array(z.string()) }) }),
    z.object({ ...puzzleBase, type: z.literal("numeric"), solution: z.object({ value: z.number(), tolerance: z.number() }) }),
    z.object({ ...puzzleBase, type: z.literal("match"), solution: z.object({ pairs: z.array(z.tuple([z.string(), z.string()])) }) }),
    z.object({
      ...puzzleBase, type: z.literal("network"),
      solution: z.object({ nets: z.array(z.object({ materials: z.array(z.string()), terminals: z.array(z.string()) })), groups: z.array(z.array(z.string())) }),
    }),
  ])).min(1),
});

function readRoom(id: string, content: string | null): Room {
  const room = roomSchema.parse(JSON.parse(content ?? "null"));
  if (room.id !== id || room.puzzles.some((p) => !p.id.startsWith(`${id}-p`))) throw new Error("id diversi dalla riga");
  return room;
}

// Orologi diversi tra le istanze e scritture lente: si rilegge sempre anche l'ultimo minuto
const MARGIN_MS = 60_000;
let newest = 0;
const broken = new Set<string>();

type Log = { error: (data: object, message: string) => void };

/** Una query leggera sull'indice di publishedAt; il contenuto si legge solo per le stanze nuove. */
export async function loadCompanyRooms(log: Log): Promise<void> {
  const recent = await prisma.customRoom.findMany({
    where: { publishedAt: { gte: new Date(newest - MARGIN_MS) } },
    select: { id: true, publishedAt: true },
  });
  const missing = recent.filter((r) => !ROOMS_BY_ID.has(r.id) && !broken.has(r.id)).map((r) => r.id);
  if (missing.length > 0) {
    const rows = await prisma.customRoom.findMany({ where: { id: { in: missing } }, select: { id: true, companyId: true, content: true } });
    for (const row of rows) {
      try {
        addCompanyRoom({ ...readRoom(row.id, row.content), companyId: row.companyId });
      } catch {
        // solo l'id: il contenuto ha le soluzioni
        broken.add(row.id);
        log.error({ customRoomId: row.id }, "Stanza aziendale illeggibile: saltata");
      }
    }
  }
  // Mai oltre l'ora di qui: una data nel futuro nasconderebbe le stanze pubblicate dopo
  newest = Math.max(newest, Math.min(Date.now(), Math.max(0, ...recent.map((r) => r.publishedAt!.getTime()))));
}
