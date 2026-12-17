import { z } from "zod";
import type { Puzzle } from "../rooms/types.js";

const choiceAnswer = z.object({ optionId: z.string().min(1).max(50) }).strict();
const codeFixAnswer = z
  .object({ line: z.number().int().min(1).max(10000), text: z.string().max(500).optional() })
  .strict();
const sequenceAnswer = z.object({ order: z.array(z.string().max(50)).max(50) }).strict();
const numericAnswer = z.object({ value: z.number().finite() }).strict();
const matchAnswer = z
  .object({ pairs: z.array(z.tuple([z.string().max(50), z.string().max(50)])).max(50) })
  .strict();

const normalizeText = (s: string) => s.replace(/\s+/g, "").replace(/;+$/, "");

export function checkAnswer(puzzle: Puzzle, answer: unknown): { valid: boolean; correct: boolean } {
  const invalid = { valid: false, correct: false };
  const sol = puzzle.solution as any;
  switch (puzzle.type) {
    case "choice": {
      const r = choiceAnswer.safeParse(answer);
      if (!r.success) return invalid;
      return { valid: true, correct: r.data.optionId === sol.optionId };
    }
    case "code-fix": {
      const r = codeFixAnswer.safeParse(answer);
      if (!r.success) return invalid;
      const needsText = puzzle.data.expects === "line+text";
      if (needsText && r.data.text === undefined) return invalid;
      let correct = r.data.line === sol.line;
      if (correct && needsText) {
        correct = normalizeText(r.data.text ?? "") === normalizeText(String(sol.text ?? ""));
      }
      return { valid: true, correct };
    }
    case "sequence": {
      const r = sequenceAnswer.safeParse(answer);
      if (!r.success) return invalid;
      const exp: string[] = sol.order;
      return {
        valid: true,
        correct: r.data.order.length === exp.length && r.data.order.every((id, i) => id === exp[i]),
      };
    }
    case "numeric": {
      const r = numericAnswer.safeParse(answer);
      if (!r.success) return invalid;
      return { valid: true, correct: Math.abs(r.data.value - sol.value) <= sol.tolerance };
    }
    case "match": {
      const r = matchAnswer.safeParse(answer);
      if (!r.success) return invalid;
      const key = (p: readonly string[]) => `${p[0]}\u0000${p[1]}`;
      const got = r.data.pairs.map(key).sort();
      const exp = (sol.pairs as [string, string][]).map(key).sort();
      return { valid: true, correct: got.length === exp.length && got.every((k, i) => k === exp[i]) };
    }
    default:
      return invalid;
  }
}
