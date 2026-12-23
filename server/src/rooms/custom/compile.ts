// Dalla bozza dell'azienda alla stanza giocabile (con le soluzioni: resta sul server, al candidato va toPublicRoom).
import { choice, door, match, network, numeric, sequence } from "../build.js";
import type { Puzzle, Room, SceneProp } from "../types.js";
import { checkDraft, tidy, type Activity, type DraftProblem, type RoomDraft } from "./draft.js";
import { findEnvironment, propPosition } from "./environments.js";

/** Ruolo delle stanze scritte dalle aziende. */
export const CUSTOM_ROLE = "personalizzato";

export class DraftError extends Error {
  constructor(readonly problems: DraftProblem[]) {
    super(`Bozza con errori: ${problems.map((p) => `${p.path}: ${p.message}`).join(" ")}`);
  }
}

function compileActivity(id: string, a: Activity): Puzzle {
  const head = { id, level: a.level, skill: a.skill, title: tidy(a.title), prompt: tidy(a.prompt), hints: a.hints.map(tidy) };
  switch (a.kind) {
    case "wiring":
    case "ledger": return match(head, a.pairs.map((p) => [tidy(p.left), tidy(p.right)]), a.kind);
    case "panel":
    case "documents": return choice(head, a.options.map(tidy), a.correct, a.kind);
    case "choice": return choice(head, a.options.map(tidy), a.correct);
    case "procedure": return sequence(head, a.steps.map(tidy), a.kind);
    case "network": return network(
      head, a.system, Object.fromEntries(a.nodes.map((n) => [n.id, [n.type, n.cell, n.label && tidy(n.label)]])),
      a.links.map((l) => [l.from, l.to, l.material]), a.materials);
    case "multimeter":
    case "calculator": {
      const value = a.value!; // non null: controllato da checkDraft
      // margine sugli scarti binari: con 1,2 ± 0,1 anche 1,3 è giusto (1.3 - 1.2 = 0.10000000000000009)
      return numeric(head, value, tidy(a.unit), a.kind, a.tolerance && a.tolerance + Math.abs(value) * 1e-14);
    }
  }
}

/** Lancia DraftError se la bozza ha errori. Stessa bozza e stesso id = stessa stanza, ordine delle voci compreso. */
export function compileRoom(draft: RoomDraft, roomId: string): Room {
  // 37 = 40 (limite degli id negli eventi di gioco) meno "-p6"
  if (!/^az-[a-z0-9-]+$/.test(roomId) || roomId.length > 37) throw new Error(`Id di stanza non valido: ${roomId}`);
  const errors = checkDraft(draft).filter((p) => p.level === "error");
  if (errors.length) throw new DraftError(errors);

  const environment = findEnvironment(draft.environment)!;
  const puzzles: Puzzle[] = [];
  const props = draft.items.map((item): SceneProp => {
    const point = environment.points.find((p) => p.id === item.point)!;
    const prop: SceneProp = {
      id: point.id, type: item.prop, position: propPosition(environment, point, item.prop), rotationY: point.rotationY,
      label: point.props.find((p) => p.type === item.prop)!.name,
    };
    if (!item.activity) return prop;
    const puzzle = compileActivity(`${roomId}-p${puzzles.length + 1}`, item.activity);
    puzzles.push(puzzle);
    return { ...prop, puzzleId: puzzle.id };
  });
  return {
    id: roomId,
    role: CUSTOM_ROLE,
    title: tidy(draft.title),
    level: Math.max(...puzzles.map((p) => p.level)),
    timeLimitSec: draft.timeLimitMin * 60,
    skills: [...new Set(puzzles.map((p) => p.skill))],
    scene: { layout: environment.layout, props: [...props, door(environment.depth)] },
    puzzles,
  };
}
