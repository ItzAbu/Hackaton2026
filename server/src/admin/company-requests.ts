// Amministrazione: valutazione delle richieste azienda degli utenti.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { sendMail } from "../mail/mailer.js";
import { listPending } from "../mail/pending.js";
import { AppError, parse } from "../middleware/errors.js";
import { publicCompanyRequest } from "../routes/company-request.js";

const listQuery = z.object({ status: z.enum(["pending", "approved", "rejected", "all"]).default("pending") });
const rejectBody = z.object({ note: z.string().trim().max(500).optional() }).default({});

const link = () => `${config.webUrl}/candidate/company`;

export async function adminCompanyRequestRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateAdmin };

  app.get("/company-requests", auth, async (request) => {
    const { status } = parse(listQuery, request.query);
    const [rows, pendingCount, mailCount] = await Promise.all([
      prisma.companyRequest.findMany({
        where: status === "all" ? {} : { status },
        orderBy: { createdAt: "desc" },
        take: 200,
        include: { account: { select: { name: true, email: true, emailVerifiedAt: true } } },
      }),
      prisma.companyRequest.count({ where: { status: "pending" } }),
      prisma.pendingMail.count(),
    ]);
    return {
      requests: rows.map((r) => ({
        ...publicCompanyRequest(r),
        applicantName: r.account.name,
        applicantEmail: r.account.email,
        emailVerified: r.account.emailVerifiedAt !== null,
      })),
      pendingCount,
      mailCount,
    };
  });

  // Messaggi che il sito non ha potuto spedire: l'amministratore li manda dalla sua posta e poi li toglie
  app.get("/pending-mail", auth, async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    return { messages: await listPending() };
  });

  app.delete("/pending-mail/:id", auth, async (request, reply) => {
    await prisma.pendingMail.deleteMany({ where: { id: (request.params as { id: string }).id } });
    return reply.status(204).send();
  });

  app.post("/company-requests/:id/approve", auth, async (request) => {
    const { id } = request.params as { id: string };
    const req = await prisma.companyRequest.findUnique({ where: { id }, include: { account: true } });
    if (!req) throw new AppError(404, "not_found", "Richiesta non trovata");
    if (req.status !== "pending") throw new AppError(409, "conflict", "La richiesta è già stata valutata");
    const [sameEmail, owned] = await Promise.all([
      prisma.company.findUnique({ where: { email: req.account.email } }),
      prisma.company.findUnique({ where: { ownerAccountId: req.accountId } }),
    ]);
    if (sameEmail || owned) throw new AppError(409, "conflict", "Esiste già un'azienda con questa email");

    const result = await prisma.$transaction(async (tx) => {
      // updateMany condizionato: due approvazioni contemporanee non passano entrambe
      const claimed = await tx.companyRequest.updateMany({ where: { id, status: "pending" }, data: { status: "approved", reviewedAt: new Date() } });
      if (claimed.count !== 1) throw new AppError(409, "conflict", "La richiesta è già stata valutata");
      const company = await tx.company.create({
        data: { name: req.companyName, email: req.account.email, passwordHash: req.account.passwordHash, ownerAccountId: req.accountId },
      });
      const updated = await tx.companyRequest.update({ where: { id }, data: { companyId: company.id } });
      return { company, updated };
    }).catch((err) => {
      // approvazioni parallele di due richieste dello stesso account: vince la prima
      if (err?.code === "P2002") throw new AppError(409, "conflict", "Esiste già un'azienda con questa email");
      throw err;
    });

    await sendMail({
      to: req.account.email,
      subject: "La tua richiesta azienda è stata approvata",
      text:
        `Ciao ${req.account.name},\n\n` +
        `la richiesta per l'azienda "${req.companyName}" è stata approvata.\n` +
        `Ora puoi aprire l'area aziende dal tuo account:\n${link()}\n`,
    });
    return { request: publicCompanyRequest(result.updated), company: { id: result.company.id, name: result.company.name } };
  });

  app.post("/company-requests/:id/reject", auth, async (request) => {
    const { id } = request.params as { id: string };
    const body = parse(rejectBody, request.body ?? {});
    const req = await prisma.companyRequest.findUnique({ where: { id }, include: { account: true } });
    if (!req) throw new AppError(404, "not_found", "Richiesta non trovata");
    const claimed = await prisma.companyRequest.updateMany({
      where: { id, status: "pending" },
      data: { status: "rejected", reviewedAt: new Date(), adminNote: body.note || null },
    });
    if (claimed.count !== 1) throw new AppError(409, "conflict", "La richiesta è già stata valutata");
    const updated = await prisma.companyRequest.findUniqueOrThrow({ where: { id } });
    await sendMail({
      to: req.account.email,
      subject: "La tua richiesta azienda non è stata approvata",
      text:
        `Ciao ${req.account.name},\n\n` +
        `la richiesta per l'azienda "${req.companyName}" non è stata approvata.\n` +
        (body.note ? `Nota dell'amministratore: ${body.note}\n` : "") +
        `Puoi inviare una nuova richiesta dalla tua area utente:\n${link()}\n`,
    });
    return { request: publicCompanyRequest(updated) };
  });
}
