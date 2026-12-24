// Sintesi della prova: frasi descrittive SOLO sul compito svolto.
// Niente giudizi su carattere, emozioni o idoneità: decide una persona (docs/dati.md).
import { totalPuzzles } from "./detail-facts";
import { skillName as niceSkill } from "./format";
import { DEV_ROOMS, detailRoomTitle } from "./rooms";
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

// Dentro una frase la competenza va in minuscolo ("lettura del codice").
const skillName = (s: string) => { const n = niceSkill(s); return /^.[A-Z]/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1); }; // "SQL" resta maiuscolo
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

  for (const s of score.bySkill) {
    if (s.max <= 0) continue;
    const f = s.score / s.max;
    const txt = `${s.score} punti su ${s.max} (${Math.round(f * 100)}%)`;
    if (f >= 0.7) strengths.push(`Competenza ${skillName(s.skill)}: ${txt}.`);
    else if (f < 0.5) toExplore.push(`Competenza ${skillName(s.skill)}: ${txt}.`);
  }

  // Livello raggiunto (versione 2, 5 stanze, 2 nella demo).
  const lv = d.levelReached;
  if (d.candidate.customGame) {
    // Gioco composto: il livello non dice quante stanze sono state risolte, si contano
    const rooms = d.rooms ?? [];
    const open = rooms.filter((r) => r.status !== "solved").map((r) => r.title);
    if (open.length > 0) toExplore.push(`Stanze non risolte: ${open.length} su ${rooms.length} (${open.join(", ")}).`);
    else if (rooms.length > 0) strengths.push(rooms.length === 1 ? `Ha risolto la stanza ${rooms[0].title}.` : `Ha risolto tutte le ${rooms.length} stanze.`);
  } else if (lv != null) {
    const last = d.rooms?.[0]?.id?.startsWith("demo-") ? d.rooms.length : DEV_ROOMS.length;
    if (lv >= last) strengths.push(`Ha risolto tutte le ${last} stanze, fino a ${detailRoomTitle(d, last)}.`);
    else if (lv >= 3) strengths.push(`Ha raggiunto il livello ${lv} su ${last} (${detailRoomTitle(d, lv)}).`);
    else toExplore.push(lv === 0 ? "Non ha risolto nessuna stanza." : `Si è fermato al livello ${lv} su ${last} (${detailRoomTitle(d, lv)}).`);
  }

  if (puzzles && puzzles.length > 0) {
    const skills = [...new Set(puzzles.map((p) => p.skill))];
    for (const sk of skills) {
      const group = puzzles.filter((p) => p.skill === sk);
      if (group.length >= 2 && group.every((p) => p.solved && p.attempts <= 2)) {
        strengths.push(`Ha risolto tutti gli enigmi di ${skillName(sk)} al primo o secondo tentativo.`);
      }
    }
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
