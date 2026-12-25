// Richieste del candidato (revisione o cancellazione), dal link d'invito e dal portale: stesse regole.
import type { CandidateRequest, Session } from "@prisma/client";
import { z } from "zod";
import { isGone, prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { DEMO_DOMAIN } from "../routes/demo.js";

export const requestBody = z.object({ kind: z.enum(["review", "deletion"]) }).strict();

export const requestView = (r: CandidateRequest) => ({
  kind: r.kind,
  status: r.open ? "open" : "done",
  createdAt: r.createdAt.toISOString(),
  closedAt: r.closedAt?.toISOString() ?? null,
});

/** Per `include`: dalla più recente. */
export const byNewest = { orderBy: { createdAt: "desc" } } as const;

/** Apre la richiesta, o restituisce quella già aperta. `session` va passata già aggiornata all'ora attuale. */
export async function openRequest(candidate: { id: string; email: string }, session: Session | null, kind: "review" | "deletion") {
  if (candidate.email.endsWith(DEMO_DOMAIN)) throw new AppError(409, "conflict", "Nelle partite di prova non si possono fare richieste");
  if (!session) throw new AppError(403, "consent_required", "Serve prima il consenso");
  if (kind === "review" && !session.finishedAt) throw new AppError(409, "conflict", "Puoi chiedere la revisione quando la prova è conclusa");
  const data = { candidateId: candidate.id, kind };
  const existing = await prisma.candidateRequest.findFirst({ where: { ...data, open: true } });
  if (existing) return { created: false, request: requestView(existing) };
  try {
    return { created: true, request: requestView(await prisma.candidateRequest.create({ data })) };
  } catch (err) {
    if (isGone(err)) throw new AppError(410, "invite_expired", "I dati di questo invito sono stati cancellati");
    // Due invii insieme: l'indice unico ne fa passare uno, l'altro riceve la stessa richiesta
    if ((err as { code?: string }).code !== "P2002") throw err;
    return { created: false, request: requestView(await prisma.candidateRequest.findFirstOrThrow({ where: { ...data, open: true } })) };
  }
}
