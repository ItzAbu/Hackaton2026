// Demo pubblica: crea un candidato usa e getta per provare un gioco senza invito (/api/demo)
import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { newInviteToken, inviteExpiry } from "../auth/invite.js";
import { config } from "../config.js";
import { hashPassword } from "../auth/password.js";
import { prisma, type Db } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { demoLimit } from "../middleware/rate-limit.js";
import { isRoleId } from "../rooms/catalog.js";

const MAX_DEMO_CANDIDATES = 500;
const TWO_HOURS = 2 * 60 * 60 * 1000;
export const DEMO_DOMAIN = "@demo.invalid";
// Nella demo il gioco si presenta come offerto dalla piattaforma, non dall'azienda che la ospita
export const DEMO_COMPANY_NAME = "SkillEscape";

/** Partita della demo pubblica. Servono sia l'email sia l'azienda: un'azienda vera può invitare qualunque indirizzo */
export const isDemo = (c: { email: string; company: { email: string } }) =>
  c.email.endsWith(DEMO_DOMAIN) && c.company.email === config.demoCompanyEmail;

/** Cancella le partite della demo create prima di `before`. Anche l'azienda deve essere quella della demo: un'azienda vera può invitare qualunque indirizzo */
export async function purgeDemo(db: Db, before: Date): Promise<number> {
  const { count } = await db.candidate.deleteMany({
    where: { email: { endsWith: DEMO_DOMAIN }, company: { email: config.demoCompanyEmail }, createdAt: { lt: before } },
  });
  return count;
}

const body = z.object({ role: z.string().max(40).optional() });

export async function demoRoutes(app: FastifyInstance) {
  app.post("/", { config: { rateLimit: demoLimit } }, async (request, reply) => {
    const role = parse(body, request.body ?? {}).role ?? "sviluppatore";
    if (!isRoleId(role)) throw new AppError(400, "validation_error", "Campo non valido: role (ruolo non disponibile)");
    // L'azienda che ospita le demo si crea da sola se manca (il deploy su Netlify la cancella con remove-demo).
    // Password casuale mai comunicata: nessuno può entrare con questo account.
    // Prima la lettura: l'hash della password è lento e serve solo la prima volta
    const where = { email: config.demoCompanyEmail };
    const company = (await prisma.company.findUnique({ where })) ?? (await prisma.company.upsert({
      where,
      update: {},
      create: { email: config.demoCompanyEmail, name: DEMO_COMPANY_NAME, passwordHash: await hashPassword(randomBytes(24).toString("hex")) },
    }));
    let total = await prisma.candidate.count({
      where: { companyId: company.id, email: { endsWith: DEMO_DOMAIN } },
    });
    if (total >= MAX_DEMO_CANDIDATES) total -= await purgeDemo(prisma, new Date(Date.now() - TWO_HOURS));
    if (total >= MAX_DEMO_CANDIDATES) throw new AppError(409, "conflict", "Limite delle demo raggiunto");
    const candidate = await prisma.candidate.create({
      data: {
        companyId: company.id,
        name: "Candidato demo",
        email: `demo-${randomBytes(4).toString("hex")}${DEMO_DOMAIN}`,
        role,
        inviteToken: newInviteToken(),
        inviteExpiresAt: inviteExpiry(),
      },
    });
    return reply.status(201).send({ token: candidate.inviteToken, role: candidate.role });
  });
}
