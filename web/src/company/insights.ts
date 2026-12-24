// Sintesi della prova: frasi descrittive SOLO sul compito svolto.
// Niente giudizi su carattere, emozioni o idoneità: decide una persona (docs/dati.md).
import { puzzlesCount, roomsCount } from "./customGames";
import { totalPuzzles } from "./detail-facts";
import { MIN_PUZZLES, skillAreas } from "./scoreReasons";
import type { CandidateDetail, PuzzleResult } from "./types";

// Argomento degli enigmi della vecchia stanza dev-1 (docs/room-schema.md). Gli enigmi estratti
// della versione 2 non sono in elenco: per loro si usa il titolo che arriva dal server.
export const PUZZLE_TOPIC: Record<string, string> = {
  p1: "leggere lo snippet",
  p2: "correggere il ciclo",
  p3: "ordinare i passi della ricerca binaria",
  p4: "calcolare il risultato dei cicli annidati",
  p5: "collegare i log alle cause",
};

export interface Insights {
  strengths: string[];
  toExplore: string[];
}

const isOld = (id: string) => /^p\d+$/.test(id);

// "l'enigma 3 (argomento)" per la stanza vecchia, "l'enigma «titolo» (livello 3)" per quelli estratti.
function labelOf(p: PuzzleResult): string {
  if (isOld(p.puzzleId)) {
    const t = PUZZLE_TOPIC[p.puzzleId];
    return `l'enigma ${p.puzzleId.slice(1)}${t ? ` (${t})` : ""}`;
  }
  return `l'enigma «${p.title}» (livello ${p.level})`;
}

export function buildInsights(d: CandidateDetail): Insights {
  const strengths: string[] = [];
  const toExplore: string[] = [];
  const { score, puzzles, metrics } = d;
  if (!score) return { strengths, toExplore };

  for (const s of skillAreas(d)) {
    if (s.puzzles.length < MIN_PUZZLES || s.max <= 0) continue;
    const f = s.score / s.max;
    const txt = `${s.skill}: ${s.score} punti su ${s.max} (${Math.round(f * 100)}%) in ${puzzlesCount(s.puzzles.length)}.`;
    if (f >= 0.7) strengths.push(txt);
    else if (f < 0.5) toExplore.push(txt);
    if (s.puzzles.every((p) => p.solved && p.attempts <= 2)) {
      strengths.push(`${s.skill}: tutti gli enigmi risolti al primo o secondo tentativo.`);
    }
  }

  // Una stanza scaduta non ferma la partita: le risolte si contano, il livello più alto non basta
  const rooms = d.rooms ?? [];
  const open = rooms.filter((r) => r.status !== "solved").map((r) => r.title);
  if (open.length > 0) toExplore.push(`Ha risolto ${roomsCount(rooms.length - open.length)} su ${rooms.length}. Non risolte: ${open.join(", ")}.`);
  else if (rooms.length > 0) strengths.push(rooms.length === 1 ? `Ha risolto la stanza ${rooms[0].title}.` : `Ha risolto tutte le ${rooms.length} stanze.`);

  if (puzzles && puzzles.length > 0) {
    for (const p of puzzles) {
      if (!p.solved) {
        toExplore.push(`Non ha risolto ${labelOf(p)}.`);
      } else if (p.wrongAttempts >= 3) {
        toExplore.push(`Su ${labelOf(p)} ha inviato ${p.wrongAttempts} risposte errate prima di risolverlo.`);
      }
    }
    if (puzzles.length > 0 && puzzles.length === totalPuzzles(d) && puzzles.every((p) => p.solved)) {
      strengths.push(`Ha risolto tutti i ${puzzles.length} enigmi.`);
    }
  }

  if (metrics) {
    if (metrics.hintsAvailable > 0) {
      const line = `Ha usato ${metrics.hintsUsed} aiuti su ${metrics.hintsAvailable}.`;
      // "Senza aiuti" è un punto forte solo se ha risolto qualcosa
      const solvedAny = (puzzles ?? []).some((p) => p.solved);
      if (metrics.hintsUsed === 0 && solvedAny) strengths.push("Ha risolto gli enigmi senza usare aiuti.");
      else if (metrics.hintsUsed / metrics.hintsAvailable >= 0.3) toExplore.push(line);
    }
    const a = metrics.anomalies;
    if (a.focusLostCount > 0) {
      toExplore.push(`Durante la prova la finestra è stata lasciata ${a.focusLostCount} ${a.focusLostCount === 1 ? "volta" : "volte"}: può avere cause tecniche, da chiarire con il candidato.`);
    }
    if (a.pasteCount > 0) {
      toExplore.push(`Sono stati incollati testi ${a.pasteCount} ${a.pasteCount === 1 ? "volta" : "volte"} (${a.pasteChars} caratteri): da chiarire con il candidato.`);
    }
  }
  return { strengths, toExplore };
}
