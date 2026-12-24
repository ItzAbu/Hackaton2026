// Registro degli accessi: chi ha visto o usato i dati di un candidato (docs/dati.md, versione 4).
import type { FastifyRequest } from "fastify";
import { actorOf } from "../auth/plugin.js";
import { prisma } from "../db/client.js";

export type AccessAction = "view" | "decision" | "decision_removed" | "request_closed" | "extra_time" | "renew" | "send";
const HOUR = 60 * 60 * 1000;

/** Scrive una riga nel registro; "view" al massimo una volta all'ora per persona. Se non riesce finisce nei log e la richiesta prosegue. */
export async function logAccess(request: FastifyRequest, candidateId: string, action: AccessAction): Promise<void> {
  try {
    const actor = await actorOf(request);
    if (action !== "view") {
      await prisma.accessLog.create({ data: { candidateId, actor, action } });
      return;
    }
    const now = Date.now();
    if (await prisma.accessLog.findFirst({ where: { candidateId, actor, action, at: { gt: new Date(now - HOUR) } } })) return;
    // Id fisso nell'ora: due aperture contemporanee scrivono la stessa riga
    const id = `${candidateId}:${actor}:${Math.floor(now / HOUR)}`;
    await prisma.accessLog.upsert({ where: { id }, create: { id, candidateId, actor, action }, update: {} });
  } catch (err) {
    request.log.error(err, "Registro degli accessi non scritto");
  }
}
