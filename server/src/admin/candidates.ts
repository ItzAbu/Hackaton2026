// Elenco admin dei candidati di tutte le aziende (GET /api/admin/candidates).
// Riusa candidateStatus/closeExpiredSessions/gameResult come /api/candidates dell'azienda.
import type { Prisma } from "@prisma/client";
import { containsText, prisma } from "../db/client.js";
import { isClosed } from "../auth/password.js";
import { AppError } from "../middleware/errors.js";
import { roleRoomIds } from "../rooms/catalog.js";
import { customGameOf } from "../routes/custom-games.js";
import { gameOf } from "../routes/play.js";
import { isLegacySession } from "../services/game.js";
import { endedEarlyWhere, gameResult } from "../services/results.js";
import { candidateStatus, closeExpiredSessions, deleteCandidate } from "../services/session.js";

export const CANDIDATES_PAGE_SIZE = 50;
export type AdminCandidateStatus = "invited" | "consented" | "playing" | "finished" | "interrupted" | "expired";

const openDeletion = { kind: "deletion", open: true } satisfies Prisma.CandidateRequestWhereInput;

export interface CandidatesFilter {
  companyId?: string;
  q?: string;
  status?: AdminCandidateStatus;
  /** Solo chi ha chiesto la cancellazione dei dati e aspetta */
  deletion?: boolean;
  page: number;
}

// Conclusa dal candidato. endReason può essere null: `not` da solo escluderebbe quelle righe
const closedByCandidate: Prisma.SessionWhereInput = { finishedAt: { not: null }, OR: [{ endReason: null }, { endReason: { not: "timeout" } }] };

// Filtro di stato a livello di database (specchio di candidateStatus e di endedEarly)
function statusWhere(status: AdminCandidateStatus): Prisma.CandidateWhereInput {
  switch (status) {
    case "invited":
      return { session: { is: null } };
    case "consented":
      return { session: { is: { startedAt: null, finishedAt: null } } };
    case "playing":
      return { session: { is: { startedAt: { not: null }, finishedAt: null } } };
    case "expired":
      return { session: { is: { finishedAt: { not: null }, endReason: "timeout" } } };
    case "finished":
      return { session: { is: { ...closedByCandidate, NOT: endedEarlyWhere } } };
    case "interrupted":
      return { session: { is: { AND: [closedByCandidate, endedEarlyWhere] } } };
  }
}

// Ricerca: senza badare alle maiuscole (db/client.ts); su SQLite solo per i caratteri ASCII
// (mode: "insensitive" non è supportato da SQLite). Le lettere accentate restano case-sensitive.
function buildWhere(f: CandidatesFilter): Prisma.CandidateWhereInput {
  const and: Prisma.CandidateWhereInput[] = [];
  if (f.companyId) and.push({ companyId: f.companyId });
  if (f.status) and.push(statusWhere(f.status));
  if (f.deletion) and.push({ requests: { some: openDeletion } });
  if (f.q) {
    and.push({
      OR: [{ name: containsText(f.q) }, { email: containsText(f.q) }, { company: { name: containsText(f.q) } }],
    });
  }
  return and.length ? { AND: and } : {};
}

export async function listAdminCandidates(f: CandidatesFilter) {
  const where = buildWhere(f);
  const [total, list] = await Promise.all([
    prisma.candidate.count({ where }),
    prisma.candidate.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * CANDIDATES_PAGE_SIZE,
      take: CANDIDATES_PAGE_SIZE,
      include: { company: { select: { name: true, email: true, passwordHash: true } }, requests: { where: openDeletion, select: { id: true } }, customGame: { select: { name: true } }, session: { include: { puzzles: true, rooms: true } } },
    }),
  ]);

  // Chiude le sessioni scadute della sola pagina, poi rilegge le stanze di quelle chiuse in una query sola
  const closedNow = await closeExpiredSessions(
    prisma,
    list.flatMap((c) => (c.session ? [c.session] : [])),
  );
  const reread = closedNow.size
    ? await prisma.roomState.findMany({ where: { sessionId: { in: [...closedNow.keys()] } } })
    : [];

  const candidates = list.map((c) => {
    const session = c.session ? (closedNow.get(c.session.id) ?? c.session) : null;
    const rooms = session && closedNow.has(session.id) ? reread.filter((r) => r.sessionId === session.id) : (c.session?.rooms ?? []);
    const res = session ? gameResult(session, rooms, c.session?.puzzles ?? []) : null;
    const closed = !!session?.finishedAt;
    // Solo id e nome del gioco composto: niente stanze né enigmi per l'amministratore
    const game = customGameOf(c).customGame;
    // A partita iniziata vale il gioco salvato; le partite vecchie (dev-1) hanno una stanza sola
    const started = session?.startedAt ? session : null;
    const legacy = !!started && isLegacySession(started);
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      role: c.role,
      companyId: c.companyId,
      companyName: c.company.name,
      companyClosed: isClosed(c.company),
      deletionRequested: c.requests.length > 0,
      status: candidateStatus(c, session),
      endedEarly: res?.endedEarly ?? false,
      levelReached: res?.levelReached ?? 0,
      ...(game && { customGame: { id: game.id, name: game.name } }),
      roomsSolved: legacy ? (res?.levelReached ?? 0) : (res?.rooms.filter((r) => r.status === "solved").length ?? 0),
      roomsTotal: legacy ? 1 : roleRoomIds(started?.roomId ?? gameOf(c)).length,
      language: session?.language ?? null,
      scorePct: closed && res && res.max > 0 ? Math.round((res.total / res.max) * 1000) / 1000 : null,
      createdAt: c.createdAt.toISOString(),
      startedAt: session?.startedAt?.toISOString() ?? null,
      finishedAt: session?.finishedAt?.toISOString() ?? null,
    };
  });
  return { candidates, total, page: f.page, pageSize: CANDIDATES_PAGE_SIZE };
}

/** Solo se l'azienda è chiusa: nessun altro può più cancellare. Altrimenti decide l'azienda, che ne è responsabile. */
export async function deleteForClosedCompany(id: string): Promise<void> {
  const c = await prisma.candidate.findUnique({ where: { id }, include: { company: { select: { passwordHash: true } } } });
  if (!c) throw new AppError(404, "not_found", "Candidato non trovato");
  if (!isClosed(c.company)) throw new AppError(409, "conflict", "L'azienda è attiva: i dati li cancella l'azienda");
  await deleteCandidate(c);
}
