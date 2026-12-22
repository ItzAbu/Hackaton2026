// Schemi degli eventi: solo i tipi di docs/dati.md, nessun campo in più.
import { z } from "zod";
import type { Room } from "../rooms/types.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const ms = z.number().int().min(0).max(DAY_MS);
const coord = z.number().finite().min(-100).max(100);
const shortText = z.string().min(1).max(40);

/** Campi di incolla ammessi (elenco chiuso): il contenuto incollato non si raccoglie mai. */
// Nomi inviati dal client: `${tipo di enigma}-text` (web/src/game/puzzles/PuzzlePanel.tsx)
export const PASTE_FIELDS = ["choice-text", "code-fix-text", "sequence-text", "numeric-text", "match-text", "priority-text"] as const;

const empty = z.object({}).strict();

const dataSchemas = {
  room_enter: empty,
  room_exit: z.object({ reason: z.enum(["solved", "timeout", "exit"]) }).strict(),
  object_interact: z.object({ objectId: shortText, durationMs: ms }).strict(),
  puzzle_open: empty,
  puzzle_close: empty,
  answer_submit: z
    .object({ attempt: z.number().int().min(1).max(10000), msSinceOpen: ms, correct: z.boolean() })
    .strict(),
  answer_change: z.object({ changes: z.number().int().min(0).max(100000) }).strict(),
  hint_request: z.object({ hintNumber: z.number().int().min(1).max(100) }).strict(),
  position_sample: z.object({ x: coord, z: coord }).strict(),
  focus_lost: empty,
  focus_gained: z.object({ msAway: ms }).strict(),
  paste: z.object({ field: z.enum(PASTE_FIELDS), chars: z.number().int().min(0).max(1_000_000) }).strict(),
  session_meta: z
    .object({
      device: z.enum(["desktop", "mobile"]),
      screenBand: z.enum(["<768", "768-1279", "1280-1919", ">=1920"]),
      avgFps: z.number().int().min(0).max(240),
    })
    .strict(),
  mode_change: z.object({ mode: z.enum(["desktop", "mobile", "vr"]) }).strict(),
  first_action: z.object({ msSinceOpen: ms }).strict(),
  fullscreen_exit: empty,
  fullscreen_enter: z.object({ msAway: ms }).strict(),
  tech_issue: z.object({ kind: z.enum(["low_fps", "network", "xr_exit"]) }).strict(),
} as const;

export type EventType = keyof typeof dataSchemas;
/** Tipi accettati solo con il consenso alla versione 3 (docs/dati.md). */
export const V3_EVENT_TYPES: ReadonlySet<EventType> = new Set<EventType>([
  "mode_change",
  "first_action",
  "fullscreen_exit",
  "fullscreen_enter",
  "tech_issue",
]);
export const EVENT_TYPES = Object.keys(dataSchemas) as EventType[];

export interface ValidEvent {
  id: string;
  t: number;
  type: EventType;
  roomId?: string;
  puzzleId?: string;
  data: Record<string, unknown>;
}

const envelope = z
  .object({
    id: z.string().uuid(),
    t: z.number().int().min(0).max(DAY_MS),
    type: z.string(),
    roomId: z.string().min(1).max(40).optional(),
    puzzleId: z.string().min(1).max(40).optional(),
    data: z.unknown().optional(),
  })
  .strict();

/**
 * Restituisce l'evento validato oppure null (tipo sconosciuto o campi non validi).
 * Se è data la stanza, roomId, puzzleId e objectId devono appartenere a quella stanza.
 */
// Con più stanze (partita v2): roomId deve essere una di esse; puzzleId e objectId si cercano nella stanza
// indicata da roomId o, senza roomId, in tutte (pool del catalogo).
export function validateEvent(raw: unknown, room?: Room | Room[]): ValidEvent | null {
  const env = envelope.safeParse(raw);
  if (!env.success) return null;
  const { type } = env.data;
  if (!Object.prototype.hasOwnProperty.call(dataSchemas, type)) return null;
  const schema = dataSchemas[type as EventType];
  const data = schema.safeParse(env.data.data ?? {});
  if (!data.success) return null;
  const { id, t, roomId, puzzleId } = env.data;
  if (type === "first_action" && puzzleId === undefined) return null;
  if (room) {
    const rooms = Array.isArray(room) ? room : [room];
    const scope = roomId !== undefined ? rooms.filter((r) => r.id === roomId) : rooms;
    if (scope.length === 0) return null;
    if (puzzleId !== undefined && !scope.some((r) => r.puzzles.some((p) => p.id === puzzleId))) return null;
    if (type === "object_interact") {
      const objectId = (data.data as { objectId: string }).objectId;
      if (!scope.some((r) => r.scene.props.some((p) => p.id === objectId))) return null;
    }
  }
  const ev: ValidEvent = { id, t, type: type as EventType, data: data.data };
  if (roomId !== undefined) ev.roomId = roomId;
  if (puzzleId !== undefined) ev.puzzleId = puzzleId;
  return ev;
}
