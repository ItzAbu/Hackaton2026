// Stanze scritte dall'azienda (/api/company/custom-rooms): bozze, anteprima, pubblicazione. Le soluzioni le vede solo
// l'azienda proprietaria; al candidato arriva toPublicRoom.
import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply } from "fastify";
import type { CustomRoom } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyCheckLimit, companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { evaluatePuzzle } from "../rooms/answer.js";
import { getRoom, toPublicRoom } from "../rooms/catalog.js";
import { DraftError, compileRoom } from "../rooms/custom/compile.js";
import { checkDraft, roomDraftSchema, tidy, type RoomDraft } from "../rooms/custom/draft.js";
import { ENVIRONMENTS } from "../rooms/custom/environments.js";
import { ROOM_TEMPLATES } from "../rooms/custom/templates.js";
import { NETWORK_ENABLED } from "../rooms/network/enabled.js";
import { NETWORK_CATALOG } from "../rooms/network/parts.js";
import type { Room } from "../rooms/types.js";
import { PAUSE_BUDGET_SEC } from "../services/game.js";
import { roomView } from "./company-games.js";

const MAX_ACTIVE_ROOMS = 30;
/** Id fisso dell'anteprima: l'ordine mescolato resta uguale tra una richiesta e l'altra. */
const PREVIEW_ID = "az-anteprima";

const draftBody = z.object({ draft: roomDraftSchema }).strict();
const publishBody = z.object({ confirmed: z.literal(true, "conferma che le attività riguardano solo la mansione") }).strict();
const previewAnswerBody = z.object({ draft: roomDraftSchema, puzzleId: z.string().min(1).max(50), answer: z.unknown() }).strict();

const newId = () => `az-${randomUUID().replaceAll("-", "")}`;
const notFound = () => new AppError(404, "not_found", "Stanza non trovata");

type Row = Pick<CustomRoom, "id" | "rootId" | "version" | "title" | "publishedAt" | "createdAt">;
const summary = (r: Row) => ({
  id: r.id,
  rootId: r.rootId,
  version: r.version,
  title: r.title,
  status: r.publishedAt ? "published" : "draft",
  publishedAt: r.publishedAt?.toISOString() ?? null,
  createdAt: r.createdAt.toISOString(),
});
const detail = (r: CustomRoom) => {
  const draft = JSON.parse(r.draft) as RoomDraft;
  return { ...summary(r), draft, problems: checkDraft(draft) };
};

/** Stanza dalla bozza, oppure 400 con l'elenco dei problemi (percorsi e messaggi, mai i testi scritti). */
function compileOr400(draft: RoomDraft, id: string, reply: FastifyReply): Room | null {
  try {
    return compileRoom(draft, id);
  } catch (err) {
    if (!(err instanceof DraftError)) throw err;
    reply.status(400).send({ error: "validation_error", message: "La stanza ha errori da correggere", problems: err.problems });
    return null;
  }
}

export async function customRoomRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit }, bodyLimit: 32 * 1024 };
  const authCreate = { ...auth, config: { rateLimit: companyCreateLimit } };

  /** Versione della stanza, solo se è dell'azienda e non archiviata; altrimenti 404. */
  async function ownRoom(request: { params: unknown; companyId: string }) {
    const { id } = request.params as { id: string };
    const row = await prisma.customRoom.findFirst({ where: { id, companyId: request.companyId, archivedAt: null } });
    if (!row) throw notFound();
    return row;
  }

  app.get("/room-environments", auth, async () => ({ environments: ENVIRONMENTS, ...(NETWORK_ENABLED && { network: NETWORK_CATALOG }) }));
  // I modelli contengono le risposte: solo con l'accesso azienda
  app.get("/room-templates", auth, async () => ({ templates: ROOM_TEMPLATES }));

  // Una voce per stanza: la versione più recente (anche bozza) e, in `published`, quella da usare nei giochi
  app.get("/custom-rooms", auth, async (request) => {
    const rows = await prisma.customRoom.findMany({
      where: { companyId: request.companyId, archivedAt: null },
      orderBy: [{ createdAt: "desc" }, { version: "desc" }],
      select: { id: true, rootId: true, version: true, title: true, publishedAt: true, createdAt: true },
    });
    const latest = new Map<string, Row>();
    const published = new Map<string, Row>();
    for (const r of rows) {
      if (r.version > (latest.get(r.rootId)?.version ?? 0)) latest.set(r.rootId, r);
      if (r.publishedAt && r.version > (published.get(r.rootId)?.version ?? 0)) published.set(r.rootId, r);
    }
    return {
      rooms: [...latest.values()].map((r) => {
        const p = published.get(r.rootId);
        const room = p && getRoom(p.id);
        return { ...summary(r), published: room ? { ...roomView(room), version: p.version } : null };
      }),
    };
  });

  app.get("/custom-rooms/:id", auth, async (request) => detail(await ownRoom(request)));

  app.post("/custom-rooms", authCreate, async (request, reply) => {
    const { draft } = parse(draftBody, request.body);
    const active = await prisma.customRoom.findMany({ where: { companyId: request.companyId, archivedAt: null }, distinct: ["rootId"], select: { id: true } });
    if (active.length >= MAX_ACTIVE_ROOMS) throw new AppError(409, "conflict", `Hai già ${MAX_ACTIVE_ROOMS} stanze attive: archiviane una`);
    const id = newId();
    const row = await prisma.customRoom.create({
      data: { id, rootId: id, companyId: request.companyId, title: tidy(draft.title), draft: JSON.stringify(draft) },
    });
    return reply.status(201).send(detail(row));
  });

  // Una bozza si aggiorna; di una versione pubblicata si crea la bozza della versione dopo, con un id nuovo
  app.put("/custom-rooms/:id", auth, async (request) => {
    const { draft } = parse(draftBody, request.body);
    const row = await ownRoom(request);
    const data = { title: tidy(draft.title), draft: JSON.stringify(draft) };
    if (!row.publishedAt) {
      const r = await prisma.customRoom.updateMany({ where: { id: row.id, publishedAt: null, archivedAt: null }, data });
      if (r.count === 0) throw new AppError(409, "conflict", "La stanza è appena stata pubblicata o archiviata: ricarica la pagina");
      return detail({ ...row, ...data });
    }
    const last = await prisma.customRoom.findFirstOrThrow({ where: { rootId: row.rootId }, orderBy: { version: "desc" } });
    const conflict = new AppError(409, "conflict", "Di questa stanza c'è già una bozza più recente: aprila dall'elenco");
    if (!last.publishedAt) throw conflict;
    try {
      return detail(await prisma.customRoom.create({
        data: { ...data, id: newId(), rootId: row.rootId, companyId: request.companyId, version: last.version + 1 },
      }));
    } catch (err) {
      // Due modifiche insieme: la chiave unica (rootId, version) ne fa passare una
      if ((err as { code?: string }).code === "P2002") throw conflict;
      throw err;
    }
  });

  app.post("/custom-rooms/:id/publish", authCreate, async (request, reply) => {
    parse(publishBody, request.body);
    const row = await ownRoom(request);
    if (row.publishedAt) throw new AppError(409, "conflict", "Questa versione è già pubblicata");
    const room = compileOr400(JSON.parse(row.draft) as RoomDraft, row.id, reply);
    if (!room) return reply;
    // Si pubblica esattamente la bozza controllata: se nel frattempo è cambiata, 409
    const publishedAt = new Date();
    const r = await prisma.customRoom.updateMany({
      where: { id: row.id, publishedAt: null, archivedAt: null, draft: row.draft },
      data: { content: JSON.stringify(room), publishedAt },
    });
    if (r.count === 0) throw new AppError(409, "conflict", "La stanza è cambiata nel frattempo: ricarica la pagina");
    return detail({ ...row, publishedAt });
  });

  // Archivia tutte le versioni: fuori dalle scelte, mentre giochi, inviti e partite già fatti continuano
  app.delete("/custom-rooms/:id", auth, async (request, reply) => {
    const { rootId } = await ownRoom(request);
    await prisma.customRoom.updateMany({ where: { rootId, companyId: request.companyId, archivedAt: null }, data: { archivedAt: new Date() } });
    return reply.status(204).send();
  });

  // Controlli mentre si scrive: non salva nulla
  app.post("/custom-rooms/check", { ...auth, config: { rateLimit: companyCheckLimit } }, async (request) => ({
    problems: checkDraft(parse(draftBody, request.body).draft),
  }));

  // Anteprima: non salva nulla
  app.post("/custom-rooms/preview", auth, async (request, reply) => {
    const { draft } = parse(draftBody, request.body);
    const room = compileOr400(draft, PREVIEW_ID, reply);
    if (!room) return reply;
    return toPublicRoom(room, {
      puzzleIds: room.puzzles.map((p) => p.id), states: [], remainingSec: room.timeLimitSec, paused: false, pauseLeftSec: PAUSE_BUDGET_SEC,
    });
  });

  app.post("/custom-rooms/preview/answer", auth, async (request, reply) => {
    const { draft, puzzleId, answer } = parse(previewAnswerBody, request.body);
    const room = compileOr400(draft, PREVIEW_ID, reply);
    if (!room) return reply;
    const puzzle = room.puzzles.find((p) => p.id === puzzleId);
    if (!puzzle) throw new AppError(404, "not_found", "Enigma non trovato");
    const { valid, correct } = evaluatePuzzle(puzzle, answer);
    if (!valid) throw new AppError(400, "validation_error", "Campo non valido: answer (formato errato per questo enigma)");
    return { correct };
  });
}
