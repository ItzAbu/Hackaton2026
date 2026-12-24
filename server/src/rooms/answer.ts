// Controllo delle risposte del candidato, con validazione del formato per tipo di enigma.
import { z } from "zod";
import { codeMatches, MAX_CODE_BYTES, MAX_CODE_LINES } from "./code-check.js";
import { findPuzzle } from "./registry.js";
import { isLanguage } from "./languages.js";
import { MAX_LINKS, checkNetwork, piecesFit, terminalsOf, withMounted } from "./network/check.js";
import { checkLan, isLanConfig, onePlugEach } from "./network/lan-check.js";
import type { LanguageId, NetworkData, NetworkMounted, Puzzle } from "./types.js";

const choiceAnswer = z.object({ optionId: z.string().min(1).max(50) }).strict();
const codeAnswer = z
  .object({
    code: z.array(z.string().max(MAX_CODE_BYTES)).max(MAX_CODE_LINES)
      .refine((c) => Buffer.byteLength(c.join("\n"), "utf8") <= MAX_CODE_BYTES),
  })
  .strict();
const lineAnswer = z
  .object({ line: z.number().int().min(1).max(10000), text: z.string().max(500).optional() })
  .strict();
const sequenceAnswer = z.object({ order: z.array(z.string().max(50)).max(50) }).strict();
const numericAnswer = z.object({ value: z.number().finite() }).strict();
const matchAnswer = z
  .object({ pairs: z.array(z.tuple([z.string().max(50), z.string().max(50)])).max(50) })
  .strict();

const networkAnswer = z
  .object({ links: z.array(z.object({ from: z.string().max(50), to: z.string().max(50), material: z.string().max(50) }).strict()).max(MAX_LINKS) })
  .strict();
// config la controlla isLanConfig sulle chiavi così come arrivano (z.record salterebbe "__proto__")
const lanAnswer = networkAnswer.extend({ config: z.unknown().optional() });
// per lo stesso motivo mounted la controlla withMounted; se manca non è valida
const mountAnswer = networkAnswer.extend({ mounted: z.unknown() });

const normalizeText = (s: string) => s.replace(/\s+/g, "").replace(/;$/, "").replace(/"/g, "'");

/** true se il formato della risposta è valido per il tipo di enigma (da usare per rispondere 400). */
export function isAnswerValid(puzzleId: string, answer: unknown): boolean {
  return evaluate(puzzleId, answer, "python").valid;
}

/**
 * Risposta giusta? Formato non valido o enigma sconosciuto = false.
 * `language` serve agli enigmi con varianti (default python se assente o sconosciuto).
 */
export function checkAnswer(puzzleId: string, answer: unknown, language?: string | null): boolean {
  return evaluate(puzzleId, answer, language).correct;
}

/** Come checkAnswer ma distingue formato non valido (valid=false) da risposta sbagliata. */
export function evaluateAnswer(puzzleId: string, answer: unknown, language?: string | null): { valid: boolean; correct: boolean } {
  return evaluate(puzzleId, answer, language);
}

function evaluate(puzzleId: string, answer: unknown, language?: string | null): { valid: boolean; correct: boolean } {
  const puzzle = findPuzzle(puzzleId);
  return puzzle ? evaluatePuzzle(puzzle, answer, language) : { valid: false, correct: false };
}

/** Controllo su un enigma che può non essere nell'indice (anteprima di una bozza). */
export function evaluatePuzzle(puzzle: Puzzle, answer: unknown, language?: string | null): { valid: boolean; correct: boolean } {
  const invalid = { valid: false, correct: false };
  const lang: LanguageId = isLanguage(language) ? language : "python";
  const variant = puzzle.variants ? (puzzle.variants[lang] ?? puzzle.variants.python) : undefined;
  const sol = (variant?.solution ?? puzzle.solution) as any;
  switch (puzzle.type) {
    case "choice": {
      const r = choiceAnswer.safeParse(answer);
      if (!r.success) return invalid;
      return { valid: true, correct: r.data.optionId === sol.optionId };
    }
    case "code-fix": {
      // Modifica libera: { code } contro le versioni accettate della variante
      if (variant?.accepted) {
        if (answer && typeof answer === "object" && "code" in answer) {
          const r = codeAnswer.safeParse(answer);
          if (!r.success) return invalid;
          return { valid: true, correct: codeMatches(r.data.code, variant.accepted, lang) };
        }
        // Vecchio formato { line, text }
        const r = lineAnswer.safeParse(answer);
        if (!r.success || r.data.text === undefined || !variant.lineCheck) return invalid;
        return {
          valid: true,
          correct: r.data.line === variant.lineCheck.line && variant.lineCheck.accept.test(normalizeText(r.data.text)),
        };
      }
      // Enigma legacy (dev-1): { line } o { line, text }
      const r = lineAnswer.safeParse(answer);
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
      return { valid: true, correct: r.data.order.length === exp.length && r.data.order.every((id, i) => id === exp[i]) };
    }
    case "numeric": {
      const r = numericAnswer.safeParse(answer);
      if (!r.success) return invalid;
      return { valid: true, correct: Math.abs(r.data.value - sol.value) <= (sol.tolerance ?? 0) };
    }
    case "match": {
      const r = matchAnswer.safeParse(answer);
      if (!r.success) return invalid;
      const key = (p: readonly string[]) => `${p[0]}\u0000${p[1]}`;
      const got = r.data.pairs.map(key).sort();
      const exp = (sol.pairs as [string, string][]).map(key).sort();
      return { valid: true, correct: got.length === exp.length && got.every((k, i) => k === exp[i]) };
    }
    case "network": {
      const data = puzzle.data as unknown as NetworkData;
      const { materials } = data;
      const isLan = data.system === "lan";
      const r = (isLan ? lanAnswer : data.mounts ? mountAnswer : networkAnswer).safeParse(answer);
      if (!r.success) return invalid;
      const { mounted } = r.data as { mounted?: unknown };
      const nodes = data.mounts ? withMounted(data, mounted) : data.nodes;
      if (!nodes) return invalid;
      const known = terminalsOf(nodes);
      const real = r.data.links.every((l) => l.from !== l.to && known.has(l.from) && known.has(l.to) && materials.some((m) => m.id === l.material));
      if (!real) return invalid;
      // prima i pezzi, poi i collegamenti; al candidato non si dice quale dei due è sbagliato
      if (!isLan) return { valid: true, correct: piecesFit(sol, (mounted ?? {}) as NetworkMounted) && checkNetwork(nodes, sol, r.data.links) };
      const { config = {} } = r.data as { config?: unknown };
      return onePlugEach(r.data.links) && isLanConfig(nodes, config) ? { valid: true, correct: checkLan(data, sol, r.data.links, config) } : invalid;
    }
    default:
      return invalid;
  }
}
