// Recupero password. Il codice è firmato e legato alla password attuale: scade (TTL_MS), vale una volta sola
// e non serve salvarlo. Gli amministratori non passano da qui (create-admin.ts).
import type { FastifyInstance } from "fastify";
import { createHmac, timingSafeEqual } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { mailReady, sendMail } from "../mail/mailer.js";
import { AppError, parse } from "../middleware/errors.js";
import { forgotLimit, resetLimit } from "../middleware/rate-limit.js";
import { closedCompany, closedHash, hashPassword, isClosed } from "./password.js";

// Se il link lo manda a mano l'amministratore serve più tempo
const TTL_HOURS = mailReady ? 1 : 48;
const TTL_MS = TTL_HOURS * 60 * 60 * 1000;
// Stessa attesa minima con o senza account: il tempo di risposta non dice se l'email è registrata
const MIN_REPLY_MS = process.env.VITEST ? 0 : 2000;

const forgotBody = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).strict();
const resetBody = z.object({ code: z.string().min(1).max(300), newPassword: z.string().min(10).max(200) }).strict();

type Kind = "user" | "company";
const select = { id: true, passwordHash: true } as const;
const find = (kind: Kind, id: string) =>
  kind === "user" ? prisma.candidateAccount.findUnique({ where: { id }, select }) : prisma.company.findUnique({ where: { id }, select });

const sign = (kind: Kind, id: string, expires: number, passwordHash: string) =>
  createHmac("sha256", config.jwtSecret).update(`password-reset|${kind}|${id}|${expires}|${passwordHash}`).digest("base64url");

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

async function sendReset(email: string) {
  const account = await prisma.candidateAccount.findUnique({ where: { email }, select });
  // Aziende create prima degli account utente: hanno solo la propria password
  const row = account ?? (await prisma.company.findUnique({ where: { email }, select }));
  if (!row || isClosed(row)) return;
  const kind: Kind = account ? "user" : "company";
  const expires = Date.now() + TTL_MS;
  const code = `${kind}.${row.id}.${expires}.${sign(kind, row.id, expires, row.passwordHash)}`;
  await sendMail({
    to: email,
    subject: "Scegli una nuova password",
    // Niente nome: lo sceglie chi registra l'account, che può non essere il proprietario dell'indirizzo
    text:
      `Ciao,\n\n` +
      `per scegliere una nuova password apri questo link (vale ${mailReady ? "un'ora" : `${TTL_HOURS} ore`} e una volta sola):\n${config.webUrl}/reset?code=${code}\n\n` +
      `Se non l'hai chiesto tu, ignora questo messaggio: la password non cambia.`,
  });
}

export async function resetRoutes(app: FastifyInstance) {
  // La risposta è uguale per email registrate e no
  app.post("/password/forgot", { config: { rateLimit: forgotLimit } }, async (request) => {
    const { email } = parse(forgotBody, request.body);
    await Promise.all([
      sendReset(email).catch((err) => request.log.error({ err: (err as Error).message }, "recupero password")),
      sleep(MIN_REPLY_MS),
    ]);
    return { mailAvailable: mailReady };
  });

  app.post("/password/reset", { config: { rateLimit: resetLimit } }, async (request, reply) => {
    const { code, newPassword } = parse(resetBody, request.body);
    const invalid = () => new AppError(400, "validation_error", "Link non valido, scaduto o già usato");
    const [kind, id, expiresText, signature] = code.split(".");
    if ((kind !== "user" && kind !== "company") || !id || !signature) throw invalid();
    const expires = Number(expiresText);
    if (!(expires > Date.now())) throw invalid();
    const row = await find(kind, id);
    if (!row || !sameText(signature, sign(kind, id, expires, row.passwordHash))) throw invalid();

    const data = { passwordHash: await hashPassword(newPassword) };
    // Il vecchio hash nel filtro: di due richieste insieme con lo stesso link ne passa una
    const where = { id, passwordHash: row.passwordHash };
    const changed = await prisma.$transaction(async (tx) => {
      if (kind === "company") return (await tx.company.updateMany({ where, data })).count;
      const { count } = await tx.candidateAccount.updateMany({ where, data });
      // Come il cambio password: account proprietario e azienda restano allineati
      if (count) {
        await tx.company.updateMany({ where: { ownerAccountId: id, NOT: closedCompany }, data });
        // Un'azienda chiusa resta chiusa
        await tx.company.updateMany({ where: { ownerAccountId: id, ...closedCompany }, data: { passwordHash: closedHash(data.passwordHash) } });
      }
      return count;
    });
    if (changed !== 1) throw invalid();
    return reply.status(204).send();
  });
}
