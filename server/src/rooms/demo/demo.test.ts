import { describe, expect, it } from "vitest";
import { LANGUAGES, getRoom, isKnownRole, isRoleId, pickPuzzleIds, roleRoomIds, toPublicRoom } from "../catalog.js";
import { ALL_ROOMS } from "../registry.js";
import type { Puzzle } from "../types.js";

const demo = ALL_ROOMS.filter((r) => r.game);
const real = ALL_ROOMS.filter((r) => !r.game);
const texts = (p: Puzzle) => [p.id, p.title, p.prompt];

describe("enigmi della demo", () => {
  it("due stanze per ruolo disponibile, fuori dai ruoli sceglibili e dalle partite vere", () => {
    for (const role of ["sviluppatore", "elettricista"]) {
      expect(roleRoomIds(`demo-${role}`)).toHaveLength(2);
      expect(roleRoomIds(`demo-${role}`).map((id) => getRoom(id)!.role)).toEqual([role, role]);
      expect(isKnownRole(`demo-${role}`)).toBe(true);
      expect(isRoleId(`demo-${role}`)).toBe(false);
      expect(roleRoomIds(role)).toHaveLength(5);
      for (const id of roleRoomIds(role)) expect(getRoom(id)!.game).toBeUndefined();
    }
  });

  it("nessun id, titolo o testo in comune con i pool veri", () => {
    const used = new Set(real.flatMap((r) => r.puzzles.flatMap(texts)));
    for (const p of demo.flatMap((r) => r.puzzles)) for (const t of texts(p)) expect(used.has(t), t).toBe(false);
  });

  it("si giocano tutti, e niente soluzioni nella vista del candidato", () => {
    for (const room of demo) {
      const puzzleIds = pickPuzzleIds(room.id, Math.random);
      expect(puzzleIds).toEqual(room.puzzles.map((p) => p.id));
      for (const { id } of LANGUAGES) {
        const json = JSON.stringify(toPublicRoom(room, { puzzleIds, language: id, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 }));
        for (const key of ["solution", "accepted", "hints", "variants", "tolerance", "points", "game"]) expect(json).not.toContain(`"${key}"`);
      }
    }
  });
});
