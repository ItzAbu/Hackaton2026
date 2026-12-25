// Posizioni aperte dell'azienda (/api/company/positions): i candidati della stessa selezione, tutti con lo stesso gioco.
import type { Position, Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { inviteExpiry } from "../auth/invite.js";
import { prisma } from "../db/client.js";
import { AppError, ONE_LINE, parse } from "../middleware/errors.js";
import { companyCreateLimit, companyLimit } from "../middleware/rate-limit.js";
import { composeGameId, gameRole, isRoleId } from "../rooms/catalog.js";
import { romeDay, romeDayEnd } from "../services/plans.js";
import { closeExpiredSessions } from "../services/session.js";
import { findActiveGame } from "./custom-games.js";

const MAX_OPEN = 200;
const title = z.string().trim().min(1).max(80).regex(...ONE_LINE);
const closesAt = z.iso.date().nullable().optional();
const createBody = z.object({ title, role: z.string().max(40).optional(), customGameId: z.string().max(40).optional(), closesAt }).strict();
const patchBody = z.object({ title: title.optional(), closesAt, status: z.enum(["open", "closed"]).optional() }).strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined));

const notFound = () => new AppError(404, "not_found", "Posizione non trovata");

/** Gioco scelto per un invito o una posizione: composto e attivo, altrimenti quello standard del ruolo. */
export async function chooseGame(companyId: string, body: { role?: string; customGameId?: string }) {
  const game = body.customGameId === undefined ? null : await findActiveGame(companyId, body.customGameId);
  if (body.customGameId !== undefined && !game) {
    throw new AppError(400, "validation_error", "Campo non valido: customGameId (gioco non disponibile)");
  }
  const role = body.role ?? game?.role ?? "sviluppatore";
  if (game && game.role !== role) throw new AppError(400, "validation_error", "Campo non valido: role (non è il ruolo del gioco)");
  if (!game && !isRoleId(role)) throw new AppError(400, "validation_error", "Campo non valido: role (ruolo non disponibile)");
  return { role, customGameId: game?.id ?? null, gameId: game && composeGameId(game.role, game.roomIds) };
}

const closed = () => new AppError(409, "conflict", "La posizione è chiusa o è appena cambiata: non si possono creare o rinnovare inviti");

/** Posizione per un invito nuovo o rinnovato. Se è aperta lo decide `keepOpen`, insieme alla scrittura dell'invito. */
export async function positionForInvite(companyId: string, id: string): Promise<Position> {
  const position = await prisma.position.findFirst({ where: { id, companyId } });
  if (!position) throw notFound();
  if (position.closesAt && position.closesAt < romeDay()) throw closed();
  if (!gameRole(position.gameId ?? position.role)) throw new AppError(409, "conflict", "Il gioco della posizione non è più disponibile");
  return position;
}

/** Da mettere nella stessa transazione dell'invito, prima: fallisce se la posizione è chiusa o se la scadenza è cambiata. */
export const keepOpen = ({ id, closesAt }: Position) =>
  prisma.position.update({ where: { id, status: "open", closesAt }, data: { id }, select: { id: true } });

/** Errore di `keepOpen` in una risposta 409; gli altri passano. */
export function positionClosed(err: unknown): never {
  const { code, meta } = err as { code?: string; meta?: { modelName?: string } };
  throw code === "P2025" && meta?.modelName === "Position" ? closed() : err;
}

/** Scadenza dell'invito: quella normale, al più tardi la fine dell'ultimo giorno della posizione. */
export function positionExpiry(position: Position | null): Date {
  const normal = inviteExpiry();
  const last = position?.closesAt ? romeDayEnd(position.closesAt) : normal;
  return last < normal ? last : normal;
}

const include = { customGame: { select: { name: true } }, _count: { select: { candidates: true } } } as const;
type Row = Prisma.PositionGetPayload<{ include: typeof include }>;

async function views(rows: Row[]) {
  const positionId = { in: rows.map((p) => p.id) };
  // Prove con il tempo finito che nessuno ha più aperto: sono concluse
  await closeExpiredSessions(prisma, await prisma.session.findMany({ where: { startedAt: { not: null }, finishedAt: null, candidate: { positionId } } }));
  const done = await prisma.candidate.groupBy({ by: ["positionId"], where: { positionId, session: { is: { finishedAt: { not: null } } } }, _count: { _all: true } });
  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    role: p.role,
    customGameId: p.customGameId,
    customGameName: p.gameId && (p.customGame?.name ?? "Gioco composto"),
    closesAt: p.closesAt,
    status: p.status as "open" | "closed",
    createdAt: p.createdAt.toISOString(),
    counts: { invited: p._count.candidates, completed: done.find((d) => d.positionId === p.id)?._count._all ?? 0 },
  }));
}

/** Scrive e poi conta: oltre il massimo si annulla tutto. La riga dell'azienda mette in fila le richieste insieme. */
const save = (companyId: string, write: (tx: Prisma.TransactionClient) => Promise<Row>) =>
  prisma.$transaction(async (tx) => {
    await tx.company.update({ where: { id: companyId }, data: { id: companyId }, select: { id: true } });
    const position = await write(tx);
    if (position.status === "open" && (await tx.position.count({ where: { companyId, status: "open" } })) > MAX_OPEN) {
      throw new AppError(409, "conflict", `Puoi avere al massimo ${MAX_OPEN} posizioni aperte: chiudine una`);
    }
    return position;
  });

export async function positionRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const authCreate = { preHandler: app.authenticate, config: { rateLimit: companyCreateLimit } };

  app.get("/positions", auth, async (request) => {
    const rows = await prisma.position.findMany({
      where: { companyId: request.companyId },
      orderBy: [{ status: "desc" }, { createdAt: "desc" }], // "open" prima di "closed"
      include,
    });
    return { positions: await views(rows) };
  });

  app.post("/positions", authCreate, async (request, reply) => {
    const { companyId } = request;
    const { title, closesAt, ...choice } = parse(createBody, request.body);
    const game = await chooseGame(companyId, choice);
    const position = await save(companyId, (tx) => tx.position.create({ data: { companyId, title, closesAt, ...game }, include }));
    return reply.status(201).send({ position: (await views([position]))[0] });
  });

  // Il gioco non si cambia. Gli inviti già mandati tengono la loro scadenza
  app.patch("/positions/:id", auth, async (request) => {
    const { companyId } = request;
    const { id } = request.params as { id: string };
    const data = parse(patchBody, request.body);
    const position = await save(companyId, async (tx) => {
      const { count } = await tx.position.updateMany({ where: { id, companyId }, data });
      if (count === 0) throw notFound();
      return tx.position.findUniqueOrThrow({ where: { id }, include });
    });
    return { position: (await views([position]))[0] };
  });

  // I candidati restano, senza posizione (schema.prisma)
  app.delete("/positions/:id", auth, async (request, reply) => {
    const { count } = await prisma.position.deleteMany({ where: { id: (request.params as { id: string }).id, companyId: request.companyId } });
    if (count === 0) throw notFound();
    return reply.status(204).send();
  });
}
