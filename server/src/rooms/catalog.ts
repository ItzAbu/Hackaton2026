import { dev1 } from "./dev-1.js";
import type { Room } from "./types.js";

export const DEFAULT_ROOM_ID = "dev-1";

const rooms = new Map<string, Room>([[dev1.id, dev1]]);

export function getRoom(id: string): Room | undefined {
  return rooms.get(id);
}
