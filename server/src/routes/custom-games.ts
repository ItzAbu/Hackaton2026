// Giochi composti dall'azienda (/api/company/custom-games): stanze del catalogo scelte e ordinate.
import type { FastifyInstance } from "fastify";
import type { CustomGame } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { MAX_GAME_ROOMS, composeGameId, gameRole, getRoom, isRoleId, roleRoomIds } from "../rooms/catalog.js";

const MAX_ACTIVE_GAMES = 20;

const gameBody = z
  .object({
    name: z.string().trim().min(2).max(60),
    role: z.string().refine(isRoleId, "ruolo non disponibile"),
    roomIds: z.array(z.string().max(40).regex(/^[\w-]+$/)).min(1).max(MAX_GAME_ROOMS),
  })
  .refine((b) => gameRole(composeGameId(b.role, b.roomIds)) !== undefined, {
    path: ["roomIds"],
    message: "stanze ripetute o di un altro ruolo",
  });

/** Gioco dell'azienda utilizzabile per un invito: attivo e con stanze ancora nel catalogo. */
export async function findActiveGame(companyId: string, id: string) {
  const g = await prisma.customGame.findFirst({ where: { id, companyId, archivedAt: null } });
  if (!g) return null;
  const roomIds = JSON.parse(g.roomIds) as string[];
  return isRoleId(g.role) && gameRole(composeGameId(g.role, roomIds)) ? { id: g.id, role: g.role, roomIds } : null;
}

/** Gioco composto di un invito, dalla copia salvata nell'invito; niente per i giochi standard. */
export const customGameOf = (c: { gameId: string | null; customGameId: string | null; customGame: { name: string } | null }) =>
  c.gameId === null
    ? {}
    : {
        customGame: {
          id: c.customGameId,
          name: c.customGame?.name ?? "Gioco composto",
          rooms: roleRoomIds(c.gameId).map((id) => ({ id, title: getRoom(id)!.title, timeSec: getRoom(id)!.timeLimitSec })),
        },
      };

const view = (g: CustomGame & { _count: { candidates: number } }) => ({
  id: g.id,
  name: g.name,
  role: g.role,
  roomIds: JSON.parse(g.roomIds) as string[],
  candidates: g._count.candidates,
  createdAt: g.createdAt.toISOString(),
});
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
    return { games: games.map(view) };
  });

  app.post("/custom-games", authCreate, async (request, reply) => {
    const { name, role, roomIds } = parse(gameBody, request.body);
    const active = await prisma.customGame.count({ where: { companyId: request.companyId, archivedAt: null } });
    if (active >= MAX_ACTIVE_GAMES) throw new AppError(409, "conflict", `Hai già ${MAX_ACTIVE_GAMES} giochi attivi: archiviane uno`);
    const game = await prisma.customGame.create({
      data: { companyId: request.companyId, name, role, roomIds: JSON.stringify(roomIds) },
      include,
    });
    return reply.status(201).send(view(game));
  });

  // Gli inviti già creati tengono la loro copia dell'elenco (Candidate.gameId)
  app.put("/custom-games/:id", auth, async (request) => {
    const { name, role, roomIds } = parse(gameBody, request.body);
    const where = own(request);
    const r = await prisma.customGame.updateMany({ where, data: { name, role, roomIds: JSON.stringify(roomIds) } });
    if (r.count === 0) throw new AppError(404, "not_found", "Gioco non trovato");
    return view(await prisma.customGame.findUniqueOrThrow({ where: { id: where.id }, include }));
  });

  app.delete("/custom-games/:id", auth, async (request, reply) => {
    const r = await prisma.customGame.updateMany({ where: own(request), data: { archivedAt: new Date() } });
    if (r.count === 0) throw new AppError(404, "not_found", "Gioco non trovato");
    return reply.status(204).send();
  });
}
