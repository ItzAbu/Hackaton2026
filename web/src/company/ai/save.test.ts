import { expect, it } from "vitest";
import { ApiError } from "../api";
import { DRAFT } from "../room-editor/example";
import type { RoomDraft } from "../room-editor/types";
import type { CustomRoomDetail } from "../types";
import { saveRooms, type SaveApi } from "./save";

const drafts = ["Una", "Due", "Tre"].map((title): RoomDraft => ({ ...DRAFT, title }));

/** Server finto. `lost`: la stanza arriva ma la risposta no; `refused`: non arriva. */
function server(first: Record<string, "lost" | "refused">) {
  const rooms: { id: string; title: string; draft: RoomDraft }[] = [];
  const api: SaveApi = {
    createCustomRoom: async (draft) => {
      const problem = first[draft.title];
      delete first[draft.title];
      if (problem === "refused") throw new ApiError(409, "conflict", "Troppe stanze attive.");
      const room = { id: `az-${rooms.length + 1}`, title: draft.title, draft };
      rooms.push(room);
      if (problem === "lost") throw new ApiError(0, "network", "Server non raggiungibile.");
      return room as unknown as CustomRoomDetail;
    },
    customRooms: async () => ({ rooms }) as unknown as Awaited<ReturnType<SaveApi["customRooms"]>>,
    customRoom: async (id) => rooms.find((r) => r.id === id) as unknown as CustomRoomDetail,
  };
  return { rooms, api };
}

it("se una stanza non si salva le altre restano, e riprovando non ci sono doppioni", async () => {
  const { rooms, api } = server({ Due: "refused", Tre: "lost" });
  const saved: Record<number, string> = {};
  const save = (retry: boolean) => saveRooms(drafts, { ...saved }, retry, api, (i, id) => { saved[i] = id; });
  expect(await save(false)).toEqual({ 1: "Troppe stanze attive.", 2: "Server non raggiungibile." });
  expect(Object.keys(saved)).toEqual(["0"]);
  expect(await save(true)).toEqual({});
  expect(rooms.map((r) => r.title).sort()).toEqual(["Due", "Tre", "Una"]);
  expect(new Set(Object.values(saved)).size).toBe(3);
});
