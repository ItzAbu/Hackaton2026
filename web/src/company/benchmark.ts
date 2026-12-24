// Confronto interno: solo con i candidati conclusi della stessa azienda e dello stesso gioco (non è una norma generale).
import { gameKey } from "./customGames";
import { shownStatus } from "./format";
import type { CandidateListItem, CandidateDetail } from "./types";

export const MIN_BENCHMARK = 3;

type Scored = CandidateListItem & { score: { total: number; max: number } };

export function isConcluded(c: CandidateListItem): c is Scored {
  return (c.status === "finished" || c.status === "expired") && c.score != null && c.score.max > 0;
}

export const fraction = (c: Scored): number => c.score.total / c.score.max;

export interface Position {
  /** 1 = migliore; a pari punteggio stessa posizione. */
  rank: number;
  /** Candidati che hanno concluso lo stesso gioco. */
  n: number;
}

/** Posizione tra chi ha concluso lo stesso gioco. Con meno di MIN_BENCHMARK candidati non c'è. */
export function positions(all: CandidateListItem[]): Map<string, Position> {
  const done = all.filter(isConcluded);
  return new Map(done.flatMap((me) => {
    const peers = done.filter((c) => gameKey(c) === gameKey(me));
    if (peers.length < MIN_BENCHMARK) return [];
    return [[me.id, { rank: 1 + peers.filter((c) => fraction(c) > fraction(me)).length, n: peers.length }] as const];
  }));
}

export interface FunnelStep {
  label: string;
  count: number;
  /** Passaggio rispetto al passo precedente (0-1), null per il primo. */
  fromPrev: number | null;
}

export function funnel(all: CandidateListItem[]): { steps: FunnelStep[]; stops: string[] } {
  const c = { invited: 0, consented: 0, playing: 0, finished: 0, interrupted: 0, expired: 0 };
  all.forEach((x) => { c[shownStatus(x)] += 1; });
  const counts = [
    all.length,
    all.length - c.invited,
    c.playing + c.finished + c.interrupted + c.expired,
    c.finished + c.expired,
  ];
  const labels = ["Invitati", "Consenso dato", "Partita iniziata", "Arrivati alla fine"];
  const steps = counts.map((count, i) => ({
    label: labels[i],
    count,
    fromPrev: i === 0 ? null : counts[i - 1] > 0 ? count / counts[i - 1] : null,
  }));
  const stops: string[] = [];
  const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (c.invited) stops.push(`${pl(c.invited, "candidato non ha", "candidati non hanno")} ancora dato il consenso`);
  if (c.consented) stops.push(`${pl(c.consented, "candidato ha dato", "candidati hanno dato")} il consenso ma non ${c.consented === 1 ? "ha" : "hanno"} iniziato`);
  if (c.playing) stops.push(`${pl(c.playing, "candidato è", "candidati sono")} in gioco`);
  if (c.interrupted) stops.push(`${c.interrupted} ${c.interrupted === 1 ? "prova interrotta" : "prove interrotte"}`);
  if (c.expired) stops.push(`${c.expired} ${c.expired === 1 ? "tempo scaduto" : "tempi scaduti"}`);
  return { steps, stops };
}

export interface PuzzleStat {
  puzzleId: string;
  title: string;
  /** Candidati che hanno aperto l'enigma. */
  n: number;
  solvedShare: number;
  avgAttempts: number | null;
}

export function puzzleStats(details: CandidateDetail[]): PuzzleStat[] {
  const acc = new Map<string, { title: string; n: number; solved: number; att: number; attN: number }>();
  for (const d of details) {
    for (const p of d.puzzles ?? []) {
      const a = acc.get(p.puzzleId) ?? { title: p.title, n: 0, solved: 0, att: 0, attN: 0 };
      a.n += 1;
      if (p.solved) a.solved += 1;
      if (p.attempts > 0) { a.att += p.attempts; a.attN += 1; }
      acc.set(p.puzzleId, a);
    }
  }
  return [...acc.entries()]
    .map(([puzzleId, a]) => ({
      puzzleId,
      title: a.title,
      n: a.n,
      solvedShare: a.n ? a.solved / a.n : 0,
      avgAttempts: a.attN ? a.att / a.attN : null,
    }))
    .sort((x, y) => x.solvedShare - y.solvedShare || (y.avgAttempts ?? 0) - (x.avgAttempts ?? 0));
}
