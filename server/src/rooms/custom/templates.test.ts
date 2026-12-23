import { describe, expect, it } from "vitest";
import { compileRoom } from "./compile.js";
import { checkDraft, roomDraftSchema } from "./draft.js";
import { ROOM_TEMPLATES } from "./templates.js";

describe("modelli di stanza", () => {
  it("sono sei, con id diversi", () => {
    expect(ROOM_TEMPLATES).toHaveLength(6);
    expect(new Set(ROOM_TEMPLATES.map((t) => t.id)).size).toBe(6);
  });

  it.each(ROOM_TEMPLATES)("$id passa la validazione della pubblicazione, senza avvisi", ({ draft }) => {
    expect(roomDraftSchema.parse(draft)).toEqual(draft);
    expect(checkDraft(draft)).toEqual([]);
    expect(compileRoom(draft, "az-modello").puzzles.length).toBeGreaterThanOrEqual(3);
  });
});
