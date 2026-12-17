import type { Room } from "./types.js";

export interface PuzzleStateInput {
  puzzleId: string;
  attempts: number;
  hintsUsed: number;
  solvedAt: Date | null;
}

// Vista per il candidato: niente solution, hints, expectedSec, points, role.
export function toPublicRoom(room: Room, states: PuzzleStateInput[], remainingSec: number) {
  const byId = new Map(states.map((s) => [s.puzzleId, s]));
  const puzzles = room.puzzles.map((p) => {
    const s = byId.get(p.id);
    return {
      id: p.id,
      level: p.level,
      type: p.type,
      skill: p.skill,
      title: p.title,
      prompt: p.prompt,
      data: p.data,
      hintsAvailable: p.hints.length,
      hintsUsed: s?.hintsUsed ?? 0,
      solved: s?.solvedAt != null,
      attempts: s?.attempts ?? 0,
    };
  });
  const allSolved = puzzles.every((p) => p.solved);
  return {
    id: room.id,
    title: room.title,
    timeLimitSec: room.timeLimitSec,
    remainingSec,
    scene: {
      layout: room.scene.layout,
      props: room.scene.props.map((pr) =>
        // Solo campi pubblici noti: un campo riservato aggiunto in futuro non arriva al client
        ({
          id: pr.id,
          type: pr.type,
          position: pr.position,
          ...(pr.puzzleId ? { puzzleId: pr.puzzleId } : {}),
          ...(pr.type === "door" ? { locked: !allSolved } : {}),
        }),
      ),
    },
    puzzles,
  };
}
