// Risposta al candidato dopo la prova. Usa solo ciò che ha già visto alla fine: mai punteggi o confronti.
import { solvedRooms, totalPuzzles } from "./detail-facts";
import { mmss } from "./format";
import type { CandidateDetail } from "./types";

export type ReplyKind = "yes" | "no";

export const REPLY_SUBJECT = "La tua prova di selezione";

const OUTCOME: Record<ReplyKind, string> = {
  yes: "Vorremmo andare avanti con te. Rispondi con i giorni in cui puoi fare un colloquio.",
  no: "Questa volta non andiamo avanti. Grazie per il tempo che ci hai dedicato.",
};

export function buildReply(d: CandidateDetail, company: string, kind: ReplyKind): string {
  const solved = (d.puzzles ?? []).filter((p) => p.solved).length;
  const duration = d.session?.durationSec;
  return [
    `Ciao ${d.candidate.name},`,
    "",
    `grazie per aver svolto la prova di ${company}.`,
    `Stanze superate: ${solvedRooms(d)} su ${d.rooms?.length ?? 0}. Enigmi risolti: ${solved} su ${totalPuzzles(d)}.${duration == null ? "" : ` Durata: ${mmss(duration)}.`}`,
    "",
    OUTCOME[kind],
    "",
    "Puoi chiedere una spiegazione o una revisione rispondendo a questo messaggio.",
    "",
    company,
  ].join("\n");
}
