// Mescolamento degli enigmi, condiviso dai ruoli: gli id si assegnano DOPO aver mescolato, in base alla
// posizione mostrata, quindi né gli id né l'ordine rivelano la soluzione.
import { createHash } from "node:crypto";

// Solo sul server: l'id dell'enigma è pubblico, senza questo seme si potrebbe ricostruire la permutazione.
const SEED = "b7f1c09e-4d52-4a3b-9e86-1f0a7c55d2e4";

/** Indici 0..n-1 mescolati: stesso enigma = stesso ordine, anche dopo un riavvio e su ogni istanza. */
function permutation(key: string, n: number, avoid?: number[]): number[] {
  for (let round = 0; ; round++) {
    const hash = Array.from({ length: n }, (_, i) => createHash("sha256").update(`${SEED}|${key}|${round}|${i}`).digest("hex"));
    const order = hash.map((_, i) => i).sort((a, b) => (hash[a] < hash[b] ? -1 : 1));
    if (n < 2 || !avoid || order.some((x, i) => x !== avoid[i])) return order;
  }
}

export const shuffled = <T>(key: string, items: T[]): T[] => permutation(key, items.length).map((i) => items[i]);

const show = (texts: string[], order: number[], idAt: (i: number) => string) => order.map((x, i) => ({ id: idAt(i), text: texts[x] }));

export function shuffledChoice(puzzleId: string, options: string[], correct: number, idAt = (i: number) => String.fromCharCode(97 + i)) {
  const order = permutation(`${puzzleId}|choice`, options.length);
  return { options: show(options, order, idAt), solution: { optionId: idAt(order.indexOf(correct)) } };
}

/** `steps` è nell'ordine giusto; quello mostrato è sempre diverso. */
export function shuffledSequence(puzzleId: string, steps: string[]) {
  const idAt = (i: number) => `s${i + 1}`;
  const order = permutation(`${puzzleId}|sequence`, steps.length, steps.map((_, i) => i));
  return { items: show(steps, order, idAt), solution: { order: steps.map((_, i) => idAt(order.indexOf(i))) } };
}

/** Le due colonne si mescolano separatamente e non sono mai allineate riga per riga. */
export function shuffledMatch(puzzleId: string, pairs: [string, string][]) {
  const l = permutation(`${puzzleId}|left`, pairs.length);
  const r = permutation(`${puzzleId}|right`, pairs.length, l);
  return {
    left: show(pairs.map((p) => p[0]), l, (i) => `l${i + 1}`),
    right: show(pairs.map((p) => p[1]), r, (i) => `r${i + 1}`),
    solution: { pairs: l.map((x, i) => [`l${i + 1}`, `r${r.indexOf(x) + 1}`] as [string, string]) },
  };
}
