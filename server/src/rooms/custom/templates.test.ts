import { describe, expect, it } from "vitest";
import { NETWORK_ENABLED } from "../network/enabled.js";
import { compileRoom } from "./compile.js";
import { checkDraft, roomDraftSchema } from "./draft.js";
import { ROOM_TEMPLATES } from "./templates.js";

describe("modelli di stanza", () => {
  it("sono sei, più due con gli impianti quando sono accesi, con id diversi", () => {
    expect(ROOM_TEMPLATES).toHaveLength(NETWORK_ENABLED ? 8 : 6);
    expect(new Set(ROOM_TEMPLATES.map((t) => t.id)).size).toBe(ROOM_TEMPLATES.length);
  });

  it.each(ROOM_TEMPLATES)("$id passa la validazione della pubblicazione, senza avvisi", ({ draft }) => {
    expect(roomDraftSchema.parse(draft)).toEqual(draft);
    expect(checkDraft(draft)).toEqual([]);
    expect(compileRoom(draft, "az-modello").puzzles.length).toBeGreaterThanOrEqual(3);
  });
});
