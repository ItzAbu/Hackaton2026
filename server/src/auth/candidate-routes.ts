import type { FastifyInstance } from "fastify";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { sendMail } from "../mail/mailer.js";
import { AppError, ONE_LINE, parse } from "../middleware/errors.js";
import {
  candidateRegisterLimit,
  registerWindowGuard,
  verifyCodeLimit,
  verifyResendLimit,
} from "../middleware/rate-limit.js";
import { closedCompany, hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const email = z.string().trim().toLowerCase().email().max(254);
const registerBody = z.object({
  name: z.string().trim().min(1).max(100).regex(...ONE_LINE),
  email,
  password: z.string().min(10).max(200),
});
const loginBody = z.object({ email, password: z.string().min(1).max(200) });
const verifyBody = z.object({ code: z.string().min(1).max(200) });

const VERIFY_TTL_MS = 48 * 60 * 60 * 1000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const publicAccount = (a: { id: string; name: string; email: string; emailVerifiedAt: Date | null; createdAt: Date }) => ({
  id: a.id,
  name: a.name,
  email: a.email,
  emailVerified: a.emailVerifiedAt !== null,
  createdAt: a.createdAt.toISOString(),
});

// Genera un nuovo codice, salva solo l'hash e manda l'email con il link
async function issueVerification(account: { id: string; email: string }): Promise<boolean> {
  const code = randomBytes(24).toString("base64url");
  await prisma.candidateAccount.update({
    where: { id: account.id },
    data: { verifyTokenHash: sha256(code), verifyExpiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
  });
  const link = `${config.webUrl}/candidate/verify?code=${code}`;
  return sendMail({
    to: account.email,
    subject: "Conferma il tuo indirizzo email",
    // Niente nome: lo sceglie chi si registra, che può non essere il proprietario dell'indirizzo
    text:
      `Ciao,\n\n` +
      `per confermare il tuo indirizzo email apri questo link e accedi con il tuo account (valido 48 ore):\n${link}\n\n` +
      `Se non hai creato tu l'account, ignora questo messaggio.`,
  });
}

export async function candidateAuthRoutes(app: FastifyInstance) {
  app.post("/register", { config: { rateLimit: candidateRegisterLimit } }, async (request, reply) => {
    const body = parse(registerBody, request.body);
    const existing = await prisma.candidateAccount.findUnique({ where: { email: body.email } });
    if (existing) throw new AppError(409, "conflict", "Email già registrata");
    await registerWindowGuard();
    const passwordHash = await hashPassword(body.password);
    const account = await prisma.candidateAccount
      .create({ data: { name: body.name, email: body.email, passwordHash } })
      .catch((err) => {
        // due registrazioni insieme con la stessa email
        if (err?.code === "P2002") throw new AppError(409, "conflict", "Email già registrata");
        throw err;
      });
    const emailSent = await issueVerification(account);
    return reply.status(201).send({ token: signToken(app, account.id, "candidate", passwordHash), account: publicAccount(account), emailSent });
  });

  app.get("/me", { preHandler: app.authenticateCandidate }, async (request) => {
    const account = await prisma.candidateAccount.findUnique({ where: { id: request.candidateAccountId } });
    if (!account) throw new AppError(401, "unauthorized", "Token non valido");
    return { account: publicAccount(account) };
  });

  // Il codice da solo non basta: senza accesso, chi apre il link verificherebbe l'account registrato da altri con la sua email
  app.post("/verify", { config: { rateLimit: verifyCodeLimit }, preHandler: app.authenticateCandidate }, async (request) => {
    const body = parse(verifyBody, request.body);
    const account = await prisma.candidateAccount.findUnique({ where: { id: request.candidateAccountId } });
    if (!account) throw new AppError(401, "unauthorized", "Token non valido");
    if (account.emailVerifiedAt) throw new AppError(409, "conflict", "Email già verificata");
    const verified = await prisma.candidateAccount.updateMany({
      where: { id: account.id, verifyTokenHash: sha256(body.code), verifyExpiresAt: { gte: new Date() } },
      data: { emailVerifiedAt: new Date(), verifyTokenHash: null, verifyExpiresAt: null },
    });
    // Stesso errore anche per il codice di un altro account: non si rivela che esiste
    if (verified.count !== 1) throw new AppError(400, "validation_error", "Codice di verifica errato o scaduto");
    return { verified: true };
  });

  app.post("/verify/resend", { config: { rateLimit: verifyResendLimit }, preHandler: app.authenticateCandidate }, async (request) => {
    const account = await prisma.candidateAccount.findUnique({ where: { id: request.candidateAccountId } });
    if (!account) throw new AppError(401, "unauthorized", "Token non valido");
    if (account.emailVerifiedAt) throw new AppError(409, "conflict", "Email già verificata");
    return { emailSent: await issueVerification(account) };
  });

  app.delete("/me", { preHandler: app.authenticateCandidate }, async (request, reply) => {
    const id = request.candidateAccountId;
    // Gli inviti restano all'azienda ma vengono scollegati (onDelete nello schema); la recensione va a cascata.
    // Il filtro sull'azienda sta nella cancellazione: l'approvazione o la riapertura possono arrivare in quel momento
    const { count } = await prisma.candidateAccount.deleteMany({ where: { id, OR: [{ ownedCompany: { is: null } }, { ownedCompany: { is: closedCompany } }] } });
    if (count === 0) throw new AppError(409, "conflict", "Il tuo account gestisce un'azienda: prima chiedi la chiusura dell'azienda");
    return reply.status(204).send();
  });
}
