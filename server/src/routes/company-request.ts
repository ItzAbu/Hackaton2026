// Richiesta azienda: l'utente (account del portale) chiede di diventare azienda, l'amministratore approva.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { COMPANY_CLOSED_TEXT, isClosed } from "../auth/password.js";
import { signToken } from "../auth/plugin.js";
import { prisma } from "../db/client.js";
import { AppError, ONE_LINE, parse } from "../middleware/errors.js";

const MAX_REQUESTS_PER_DAY = 3;

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const requestBody = z.object({
  companyName: z.string().trim().min(2).max(120).regex(...ONE_LINE),
  vatNumber: z.preprocess(emptyToUndefined, z.string().trim().max(20).optional()),
  website: z.preprocess(emptyToUndefined, z.string().trim().url().max(200).optional()),
  contactRole: z.preprocess(emptyToUndefined, z.string().trim().max(80).optional()),
  message: z.preprocess(emptyToUndefined, z.string().trim().max(1000).optional()),
});

export const publicCompanyRequest = (r: {
  id: string;
  companyName: string;
  vatNumber: string | null;
  website: string | null;
  contactRole: string | null;
  message: string | null;
  status: string;
  adminNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}) => ({
  id: r.id,
  companyName: r.companyName,
  vatNumber: r.vatNumber,
  website: r.website,
  contactRole: r.contactRole,
  message: r.message,
  status: r.status,
  adminNote: r.adminNote,
  createdAt: r.createdAt.toISOString(),
  reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
});

// Account con una richiesta in elaborazione: controllo e creazione non sono atomici nel DB
// shortcut: vale per un solo processo server; con più istanze serve un vincolo nel DB
const creating = new Set<string>();

export async function companyRequestRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateCandidate };

  app.get("/company", auth, async (request) => {
    const id = request.candidateAccountId;
    const [last, company] = await Promise.all([
      prisma.companyRequest.findFirst({ where: { accountId: id }, orderBy: { createdAt: "desc" } }),
      prisma.company.findUnique({ where: { ownerAccountId: id }, select: { id: true, name: true, passwordHash: true } }),
    ]);
    return {
      request: last ? publicCompanyRequest(last) : null,
      company: company && { id: company.id, name: company.name, closed: isClosed(company) },
    };
  });

  app.post("/company/request", auth, async (request, reply) => {
    const id = request.candidateAccountId;
    const body = parse(requestBody, request.body);
    if (creating.has(id)) throw new AppError(409, "conflict", "Richiesta già in elaborazione");
    creating.add(id);
    let created;
    try {
      if (!(await prisma.candidateAccount.findUnique({ where: { id }, select: { id: true } }))) {
        throw new AppError(401, "unauthorized", "Account non trovato");
      }
      const [pending, owned, today] = await Promise.all([
        prisma.companyRequest.count({ where: { accountId: id, status: "pending" } }),
        prisma.company.count({ where: { ownerAccountId: id } }),
        prisma.companyRequest.count({ where: { accountId: id, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
      ]);
      if (pending > 0) throw new AppError(409, "conflict", "Hai già una richiesta in attesa");
      if (owned > 0) throw new AppError(409, "conflict", "Il tuo account ha già un'azienda");
      if (today >= MAX_REQUESTS_PER_DAY) throw new AppError(429, "rate_limited", "Troppe richieste, riprova domani", { "Retry-After": "3600" });
      created = await prisma.companyRequest.create({
        data: {
          accountId: id,
          companyName: body.companyName,
          vatNumber: body.vatNumber ?? null,
          website: body.website ?? null,
          contactRole: body.contactRole ?? null,
          message: body.message ?? null,
        },
      });
    } finally {
      creating.delete(id);
    }
    return reply.status(201).send({ request: publicCompanyRequest(created) });
  });

  // Token azienda per l'utente che possiede un'azienda approvata
  app.post("/company/session", auth, async (request) => {
    const company = await prisma.company.findUnique({ where: { ownerAccountId: request.candidateAccountId } });
    if (!company) throw new AppError(404, "not_found", "Nessuna azienda collegata a questo account");
    if (isClosed(company)) throw new AppError(403, "company_closed", COMPANY_CLOSED_TEXT);
    // Stessa scadenza del token utente: altrimenti basterebbe richiederlo per restare dentro altre 12 ore
    return {
      token: signToken(app, company.id, "company", company.passwordHash, request.user.iat),
      company: { id: company.id, name: company.name },
    };
  });
}
