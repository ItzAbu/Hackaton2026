// Portale del candidato con account (/api/candidate): inviti e recensione. Vedi docs/api-sito.md
import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import type { Candidate, Company, Session } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { isValidInviteToken } from "../middleware/rate-limit.js";
import { ROLES, gameRole, getRoom, roleRoomIds } from "../rooms/catalog.js";
import { isLegacySession } from "../services/game.js";
import { candidateStatus, closeExpiredSessions } from "../services/session.js";
import { gameOf } from "./play.js";
import { reviewBody, reviewView } from "./review-shared.js";

type Row = Candidate & { company: Company; session: Session | null };
type PortalStatus = "invited" | "consented" | "in_progress" | "completed" | "expired";

// Mappatura dagli stati interni (candidateStatus) a quelli del portale:
// invited -> invited, consented -> consented, playing -> in_progress,
// finished -> completed, expired (tempo scaduto) -> expired.
// In più: invito mai iniziato con scadenza passata -> expired.
function portalStatus(c: Row, session: Session | null): PortalStatus {
  const s = candidateStatus(c, session);
  if (s === "playing") return "in_progress";
  if (s === "finished") return "completed";
  if (s === "expired") return "expired";
  if (c.inviteExpiresAt.getTime() < Date.now() && !session?.startedAt) return "expired";
  return s;
}

// Titolo dell'invito: le partite v2 (e gli inviti non ancora iniziati) sono le stanze del gioco (5, 2 nella demo, da 1 a 5 se composto),
// quelle vecchie il titolo della loro stanza (dev-1)
function roomTitle(c: Row, session: Session | null): string {
  if (!session?.startedAt || !isLegacySession(session)) {
    const id = session?.startedAt ? session.roomId : gameOf(c);
    const role = gameRole(id);
    const n = roleRoomIds(id).length;
    return role ? `${ROLES[role].title} · ${n} ${n === 1 ? "stanza" : "stanze"}` : "Gioco non più disponibile";
  }
  return getRoom(session.roomId)?.title ?? "";
}

function inviteView(c: Row, session: Session | null) {
  const status = portalStatus(c, session);
  const playable = status === "invited" || status === "consented" || status === "in_progress";
  return {
    id: c.id,
    companyName: c.company.name,
    roomTitle: roomTitle(c, session),
    status,
    invitedAt: c.createdAt.toISOString(),
    expiresAt: c.inviteExpiresAt.toISOString(),
    finishedAt: session?.finishedAt?.toISOString() ?? null,
    playUrl: playable ? `/play/${c.inviteToken}` : null,
  };
}

// Carica gli inviti con le sessioni scadute già chiuse
async function withClosedSessions(rows: Row[]): Promise<Array<[Row, Session | null]>> {
  const closed = await closeExpiredSessions(prisma, rows.flatMap((r) => (r.session ? [r.session] : [])));
  return rows.map((r) => [r, r.session ? (closed.get(r.session.id) ?? r.session) : null]);
}

const claimBody = z.object({ link: z.string().trim().min(1).max(500) });
const include = { company: true, session: true } as const;

export async function portalRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateCandidate };

  async function loadAccount(id: string) {
    const account = await prisma.candidateAccount.findUnique({ where: { id } });
    if (!account) throw new AppError(401, "unauthorized", "Account non trovato");
    return account;
  }

  app.get("/invites", auth, async (request) => {
    const account = await loadAccount(request.candidateAccountId);
    const own = await prisma.candidate.findMany({ where: { accountId: account.id }, include });
    let byEmail: Row[] = [];
    if (account.emailVerifiedAt) {
      // Confronto in minuscolo anche lato DB (le email dei candidati possono avere maiuscole)
      const ids = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Candidate" WHERE lower(email) = ${account.email.toLowerCase()} AND "accountId" IS NULL`;
      if (ids.length > 0) {
        byEmail = await prisma.candidate.findMany({ where: { id: { in: ids.map((r) => r.id) } }, include });
      }
    }
    const rows = [...own, ...byEmail].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const invites = (await withClosedSessions(rows)).map(([c, s]) => inviteView(c, s));
    return { invites };
  });

  app.post("/invites/claim", auth, async (request) => {
    const { link } = parse(claimBody, request.body);
    const account = await loadAccount(request.candidateAccountId);
    // Link completo o token nudo: si prende l'ultimo segmento dopo /play/ (senza query o frammento)
    const idx = link.lastIndexOf("/play/");
    const raw = idx >= 0 ? link.slice(idx + 6) : link;
    const token = raw.split(/[?#/]/)[0] ?? "";
    if (!isValidInviteToken(token)) throw new AppError(404, "not_found", "Invito non trovato");

    const candidate = await prisma.candidate.findUnique({ where: { inviteToken: token }, include });
    if (!candidate) {
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const deleted = await prisma.deletedInvite.findUnique({ where: { tokenHash } });
      if (deleted) throw new AppError(410, "invite_expired", "I dati di questo invito sono stati cancellati");
      throw new AppError(404, "not_found", "Invito non trovato");
    }
    if (candidate.accountId && candidate.accountId !== account.id) {
      throw new AppError(409, "conflict", "Invito già collegato a un altro account");
    }
    if (!candidate.accountId) {
      // Collegamento condizionale: se nel frattempo lo ha preso un altro account, 409
      const res = await prisma.candidate.updateMany({ where: { id: candidate.id, accountId: null }, data: { accountId: account.id } });
      if (res.count === 0) {
        const now = await prisma.candidate.findUnique({ where: { id: candidate.id }, select: { accountId: true } });
        if (now?.accountId !== account.id) throw new AppError(409, "conflict", "Invito già collegato a un altro account");
      }
    }
    const [[row, session]] = await withClosedSessions([candidate]);
    return { invite: inviteView(row!, session) };
  });

  app.get("/review", auth, async (request) => {
    const review = await prisma.review.findUnique({ where: { candidateAccountId: request.candidateAccountId } });
    return { review: review ? reviewView(review) : null };
  });

  app.put("/review", auth, async (request) => {
    const body = parse(reviewBody, request.body);
    const account = await loadAccount(request.candidateAccountId);
    // Serve almeno un invito concluso o scaduto (chi ha usato il servizio)
    const rows = await prisma.candidate.findMany({ where: { accountId: account.id }, include });
    const used = (await withClosedSessions(rows)).some(([c, s]) => {
      const st = portalStatus(c, s);
      return st === "completed" || st === "expired";
    });
    if (!used) throw new AppError(403, "forbidden", "Puoi recensire dopo aver concluso almeno un invito");
    const review = await prisma.review.upsert({
      where: { candidateAccountId: account.id },
      create: { authorType: "candidate", candidateAccountId: account.id, rating: body.rating, comment: body.comment },
      update: { rating: body.rating, comment: body.comment },
    });
    return { review: reviewView(review) };
  });
}
