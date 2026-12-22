// Giochi composti dall'azienda (/api/company/custom-games): stanze del catalogo e stanze scritte dall'azienda, scelte e ordinate.
import type { FastifyInstance } from "fastify";
import type { CustomGame } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { MAX_GAME_ROOMS, composeGameId, customFlag, gameRole, getRoom, isComposableRole, roleRoomIds } from "../rooms/catalog.js";

const MAX_ACTIVE_GAMES = 20;

const gameBody = z
  .object({
    name: z.string().trim().min(2).max(60),
    role: z.string().refine(isComposableRole, "ruolo non disponibile"),
    roomIds: z.array(z.string().max(40).regex(/^[\w-]+$/)).min(1).max(MAX_GAME_ROOMS),
  })
  .refine((b) => gameRole(composeGameId(b.role, b.roomIds)) !== undefined, {
    path: ["roomIds"],
    message: "stanze ripetute o di un altro ruolo",
  });

const ownRooms = (companyId: string, ids: string[]) => ids.every((id) => [undefined, companyId].includes(getRoom(id)?.companyId));

/**
 * Unico punto da cui una stanza aziendale entra in un gioco: dev'essere di questa azienda e non archiviata.
 * `current` = stanze già nel gioco: restano ammesse anche se archiviate. Stesso errore per le stanze altrui e per quelle inesistenti.
 */
async function requireUsableRooms(companyId: string, roomIds: string[], current: string[] = []) {
  const added = roomIds.filter((id) => getRoom(id)?.companyId && !current.includes(id));
  const usable = added.length ? await prisma.customRoom.count({ where: { id: { in: added }, companyId, publishedAt: { not: null }, archivedAt: null } }) : 0;
  if (usable !== added.length || !ownRooms(companyId, roomIds)) {
    throw new AppError(400, "validation_error", "Campo non valido: roomIds (stanze ripetute o di un altro ruolo)");
  }
}

/** Gioco dell'azienda utilizzabile per un invito: attivo e con stanze ancora nel catalogo. */
export async function findActiveGame(companyId: string, id: string) {
  const g = await prisma.customGame.findFirst({ where: { id, companyId, archivedAt: null } });
  if (!g) return null;
  const roomIds = JSON.parse(g.roomIds) as string[];
  return isComposableRole(g.role) && gameRole(composeGameId(g.role, roomIds)) && ownRooms(companyId, roomIds) ? { id: g.id, role: g.role, roomIds } : null;
}

/** Gioco composto di un invito, dalla copia salvata nell'invito; niente per i giochi standard. */
export const customGameOf = (c: { gameId: string | null; customGameId: string | null; customGame: { name: string } | null }) =>
  c.gameId === null
    ? {}
    : {
        customGame: {
          id: c.customGameId,
          name: c.customGame?.name ?? "Gioco composto",
          rooms: roleRoomIds(c.gameId).map((id) => ({ id, title: getRoom(id)!.title, timeSec: getRoom(id)!.timeLimitSec, ...customFlag(getRoom(id)) })),
        },
      };

/** Giochi con i dati delle stanze; una sola query per le versioni delle stanze aziendali di tutti i giochi. */
async function views(companyId: string, games: (CustomGame & { _count: { candidates: number } })[]) {
  const lists = games.map((g) => JSON.parse(g.roomIds) as string[]);
  const versions = lists.flat().some((id) => getRoom(id)?.companyId)
    ? await prisma.customRoom.findMany({
        where: { companyId, publishedAt: { not: null } },
        orderBy: { version: "asc" },
        select: { id: true, rootId: true, archivedAt: true },
      })
    : [];
  const byId = new Map(versions.map((v) => [v.id, v]));
  const latest = new Map(versions.filter((v) => !v.archivedAt).map((v) => [v.rootId, v.id])); // l'ultima versione vince
  return games.map((g, i) => ({
    id: g.id,
    name: g.name,
    role: g.role,
    roomIds: lists[i]!,
    // Le stanze altrui o illeggibili non compaiono
    rooms: lists[i]!.flatMap((id) => {
      const room = getRoom(id);
      if (!room || !ownRooms(companyId, [id])) return [];
      const version = byId.get(id);
      const latestId = version && latest.get(version.rootId);
      return [{
        id, title: room.title, timeSec: room.timeLimitSec, ...customFlag(room),
        ...(version?.archivedAt ? { archived: true as const } : {}),
        ...(latestId && latestId !== id ? { latestId } : {}),
      }];
    }),
    candidates: g._count.candidates,
    createdAt: g.createdAt.toISOString(),
  }));
}
const include = { _count: { select: { candidates: true } } } as const;

export async function customGameRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const authCreate = { preHandler: app.authenticate, config: { rateLimit: companyCreateLimit } };
  const own = (request: { params: unknown; companyId: string }) => ({
    id: (request.params as { id: string }).id,
    companyId: request.companyId,
    archivedAt: null,
  });

  app.get("/custom-games", auth, async (request) => {
    const games = await prisma.customGame.findMany({
      where: { companyId: request.companyId, archivedAt: null },
      orderBy: { createdAt: "desc" },
      include,
    });
    return { games: await views(request.companyId, games) };
  });

  app.post("/custom-games", authCreate, async (request, reply) => {
    const { name, role, roomIds } = parse(gameBody, request.body);
    await requireUsableRooms(request.companyId, roomIds);
    const active = await prisma.customGame.count({ where: { companyId: request.companyId, archivedAt: null } });
    if (active >= MAX_ACTIVE_GAMES) throw new AppError(409, "conflict", `Hai già ${MAX_ACTIVE_GAMES} giochi attivi: archiviane uno`);
    const game = await prisma.customGame.create({
      data: { companyId: request.companyId, name, role, roomIds: JSON.stringify(roomIds) },
      include,
    });
    return reply.status(201).send((await views(request.companyId, [game]))[0]);
  });

  // Gli inviti già creati tengono la loro copia dell'elenco (Candidate.gameId)
  app.put("/custom-games/:id", auth, async (request) => {
    const { name, role, roomIds } = parse(gameBody, request.body);
    const where = own(request);
    const game = await prisma.customGame.findFirst({ where });
    if (!game) throw new AppError(404, "not_found", "Gioco non trovato");
    await requireUsableRooms(request.companyId, roomIds, JSON.parse(game.roomIds) as string[]);
    const r = await prisma.customGame.updateMany({ where, data: { name, role, roomIds: JSON.stringify(roomIds) } });
    if (r.count === 0) throw new AppError(404, "not_found", "Gioco non trovato");
    return (await views(request.companyId, [await prisma.customGame.findUniqueOrThrow({ where: { id: where.id }, include })]))[0];
  });

  app.delete("/custom-games/:id", auth, async (request, reply) => {
    const r = await prisma.customGame.updateMany({ where: own(request), data: { archivedAt: new Date() } });
    if (r.count === 0) throw new AppError(404, "not_found", "Gioco non trovato");
    return reply.status(204).send();
  });
}
