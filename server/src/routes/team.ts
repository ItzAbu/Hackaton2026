// Team dell'azienda: i colleghi (/api/company/members) e gli inviti visti dall'account utente (/api/candidate/team).
// Chi può fare che cosa sta in auth/permissions.ts. Contratto: docs/api-contract.md, "Team dell'azienda".
import type { CompanyMember, Prisma } from "@prisma/client";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import { z } from "zod";
import { newInviteToken } from "../auth/invite.js";
import { COMPANY_CLOSED_TEXT, isClosed } from "../auth/password.js";
import { signMemberToken } from "../auth/plugin.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { mailReady, sendMail } from "../mail/mailer.js";
import { AppError, parse } from "../middleware/errors.js";
import { companyLimit, isValidInviteToken } from "../middleware/rate-limit.js";

const MAX_MEMBERS = 50; // inviti in attesa compresi
const INVITE_MS = 7 * 24 * 60 * 60 * 1000;

const role = z.enum(["recruiter", "viewer"]);
const createBody = z.object({ email: z.string().trim().toLowerCase().email().max(254), role }).strict();
const roleBody = z.object({ role }).strict();
const tokenBody = z.object({ token: z.string().min(1).max(200) }).strict();

const ROLE_TEXT: Record<string, string> = { recruiter: "selezionatore", viewer: "sola lettura" };

// Le chiavi sono l'azienda e l'account (preHandler: dopo l'accesso): un nuovo login non azzera il conto
const inviteLimit = { hook: "preHandler" as const, max: 30, timeWindow: "1 hour", keyGenerator: (r: FastifyRequest) => `team-invite:${r.companyId}` };
const tokenLimit = { hook: "preHandler" as const, max: 30, timeWindow: "1 hour", keyGenerator: (r: FastifyRequest) => `team-token:${r.candidateAccountId}` };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const conflict = (message: string) => new AppError(409, "conflict", message);
const notInTeam = () => new AppError(404, "not_found", "Membro del team non trovato");

const memberView = (m: CompanyMember) => ({
  id: m.id,
  email: m.email,
  role: m.role,
  status: m.joinedAt ? "active" : "invited",
  invitedAt: m.invitedAt.toISOString(),
  joinedAt: m.joinedAt?.toISOString() ?? null,
  inviteExpiresAt: m.inviteExpiresAt?.toISOString() ?? null,
});

/** Tiene fermo l'account: entrare in un team e chiedere un'azienda non possono passare insieme, così un account non ne ha mai due. */
export async function lockAccount(tx: Prisma.TransactionClient, id: string) {
  const [account] = await tx.candidateAccount.updateManyAndReturn({ where: { id }, data: { id } });
  if (!account) throw new AppError(401, "unauthorized", "Account non trovato");
  return account;
}

/** Token nuovo: in chiaro solo nel link, nel database l'hash. */
function newInvite() {
  const token = newInviteToken();
  return { token, data: { inviteTokenHash: sha256(token), inviteExpiresAt: new Date(Date.now() + INVITE_MS) } };
}

async function sendInvite(member: CompanyMember, companyName: string, token: string) {
  const inviteUrl = `${config.webUrl}/candidate/team?token=${token}`;
  const sent = await sendMail({
    to: member.email,
    subject: `${companyName} ti invita nel suo team su SkillEscape`,
    text:
      `Ciao,\n\n${companyName} ti invita nel suo team su SkillEscape, con il ruolo "${ROLE_TEXT[member.role]}".\n\n` +
      `Per entrare apri questo link e accedi con un account che usa questo indirizzo email (vale 7 giorni e una volta sola):\n${inviteUrl}\n\n` +
      `Se non ti aspettavi questo invito, ignora il messaggio.\n`,
  });
  // Senza SMTP il messaggio va all'amministratore: il link si può dare anche a mano
  return { member: memberView(member), inviteUrl, emailSent: sent && mailReady };
}

export async function teamRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticate, config: { rateLimit: companyLimit } };
  const authInvite = { preHandler: app.authenticate, config: { rateLimit: inviteLimit } };
  const own = (request: FastifyRequest) => ({ id: (request.params as { id: string }).id, companyId: request.companyId });

  app.get("/members", auth, async (request) => {
    const rows = await prisma.companyMember.findMany({ where: { companyId: request.companyId }, orderBy: { invitedAt: "asc" } });
    return { members: rows.map(memberView) };
  });

  app.post("/members", authInvite, async (request, reply) => {
    const body = parse(createBody, request.body);
    const invite = newInvite();
    const { member, company } = await prisma.$transaction(async (tx) => {
      // La scrittura (a vuoto) tiene ferma l'azienda: due inviti insieme non superano il tetto
      const company = await tx.company.update({
        where: { id: request.companyId }, data: { id: request.companyId }, include: { ownerAccount: { select: { email: true } } },
      });
      if ([company.email, company.ownerAccount?.email].includes(body.email)) throw conflict("È l'email dell'azienda: ha già tutti i permessi");
      if (await tx.companyMember.count({ where: { companyId: company.id, email: body.email } })) throw conflict("Questa persona è già nel team o ha già un invito");
      if ((await tx.companyMember.count({ where: { companyId: company.id } })) >= MAX_MEMBERS) throw conflict(`Il team può avere al massimo ${MAX_MEMBERS} persone, inviti compresi`);
      return { company, member: await tx.companyMember.create({ data: { companyId: company.id, ...body, ...invite.data } }) };
    });
    return reply.status(201).send(await sendInvite(member, company.name, invite.token));
  });

  // Link nuovo: il vecchio smette di valere
  app.post("/members/:id/renew", authInvite, async (request) => {
    const invite = newInvite();
    const [member] = await prisma.companyMember.updateManyAndReturn({ where: { ...own(request), joinedAt: null }, data: invite.data });
    if (!member) {
      if (await prisma.companyMember.count({ where: own(request) })) throw conflict("Questa persona è già entrata nel team");
      throw notInTeam();
    }
    const { name } = await prisma.company.findUniqueOrThrow({ where: { id: request.companyId }, select: { name: true } });
    return sendInvite(member, name, invite.token);
  });

  app.patch("/members/:id", auth, async (request) => {
    const [member] = await prisma.companyMember.updateManyAndReturn({ where: own(request), data: parse(roleBody, request.body) });
    if (!member) throw notInTeam();
    return { member: memberView(member) };
  });

  app.delete("/members/:id", auth, async (request, reply) => {
    const { count } = await prisma.companyMember.deleteMany({ where: own(request) });
    if (count === 0) throw notInTeam();
    return reply.status(204).send();
  });
}

/** Invito ancora valido per questo account. Con un'altra email si risponde 403 prima di dire qualunque cosa sull'invito. */
async function openInvite(db: Prisma.TransactionClient, body: unknown, accountEmail: string) {
  const { token } = parse(tokenBody, body);
  const invite = isValidInviteToken(token)
    ? await db.companyMember.findUnique({ where: { inviteTokenHash: sha256(token) }, include: { company: true } })
    : null;
  if (!invite) throw new AppError(404, "not_found", "Invito non trovato: forse è stato annullato o c'è un link più recente");
  if (invite.email !== accountEmail) throw new AppError(403, "forbidden", "Questo invito è per un altro indirizzo email: accedi con l'account giusto");
  if (invite.joinedAt || !invite.inviteExpiresAt || invite.inviteExpiresAt <= new Date()) {
    throw new AppError(410, "invite_expired", "L'invito è scaduto o è già stato usato");
  }
  if (isClosed(invite.company)) throw new AppError(403, "company_closed", COMPANY_CLOSED_TEXT);
  return invite;
}

export async function teamInviteRoutes(app: FastifyInstance) {
  const auth = { preHandler: app.authenticateCandidate, config: { rateLimit: tokenLimit } };

  app.post("/team/preview", auth, async (request) => {
    const account = await prisma.candidateAccount.findUnique({ where: { id: request.candidateAccountId }, select: { email: true } });
    if (!account) throw new AppError(401, "unauthorized", "Account non trovato");
    const { company, role, email } = await openInvite(prisma, request.body, account.email);
    return { companyName: company.name, role, email };
  });

  app.post("/team/accept", auth, async (request) => {
    const { member, passwordHash } = await prisma.$transaction(async (tx) => {
      const { id, email, passwordHash } = await lockAccount(tx, request.candidateAccountId);
      const invite = await openInvite(tx, request.body, email);
      // L'approvazione darebbe una seconda azienda allo stesso account. Prima delle aziende: se arriva ora, l'azienda si vede sotto
      if (await tx.companyRequest.count({ where: { accountId: id, status: "pending" } })) {
        throw conflict("Hai chiesto di aprire una tua azienda: finché la richiesta è in attesa non puoi entrare in un team");
      }
      // Anche un'azienda senza account collegato ma con questa email: è la sua
      if (await tx.company.count({ where: { OR: [{ ownerAccountId: id }, { email }] } })) throw conflict("Il tuo account gestisce già un'azienda: non può entrare in un altro team");
      if (await tx.companyMember.count({ where: { accountId: id } })) throw conflict("Il tuo account è già nel team di un'azienda: prima esci da quel team");
      // Il link dev'essere ancora quello e non usato: intanto può essere stato rinnovato, annullato o accettato
      const [member] = await tx.companyMember.updateManyAndReturn({
        where: { id: invite.id, inviteTokenHash: invite.inviteTokenHash, joinedAt: null },
        data: { accountId: id, joinedAt: new Date(), inviteExpiresAt: null },
      });
      if (!member) throw new AppError(410, "invite_expired", "L'invito è scaduto o è già stato usato");
      return { member, passwordHash };
    });
    // Stessa scadenza del token utente, come /candidate/company/session
    return { token: signMemberToken(app, member, passwordHash, request.user.iat) };
  });

  app.delete("/team", auth, async (request, reply) => {
    const { count } = await prisma.companyMember.deleteMany({ where: { accountId: request.candidateAccountId } });
    if (count === 0) throw new AppError(404, "not_found", "Non sei nel team di nessuna azienda");
    return reply.status(204).send();
  });
}
