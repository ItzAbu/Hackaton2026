// Demo pubblica: crea un candidato usa e getta per provare un gioco senza invito (/api/demo)
import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { newInviteToken, inviteExpiry } from "../auth/invite.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { demoLimit } from "../middleware/rate-limit.js";
import { isRoleId } from "../rooms/catalog.js";

const MAX_DEMO_CANDIDATES = 500;
export const DEMO_DOMAIN = "@demo.invalid";
// Nella demo il gioco si presenta come offerto dalla piattaforma, non dall'azienda che la ospita
export const DEMO_COMPANY_NAME = "SkillEscape";

const body = z.object({ role: z.string().max(40).optional() });

export async function demoRoutes(app: FastifyInstance) {
  app.post("/", { config: { rateLimit: demoLimit } }, async (request, reply) => {
    const role = parse(body, request.body ?? {}).role ?? "sviluppatore";
    if (!isRoleId(role)) throw new AppError(400, "validation_error", "Campo non valido: role (ruolo non disponibile)");
    const company = await prisma.company.findUnique({ where: { email: config.demoCompanyEmail } });
    if (!company) throw new AppError(503, "unavailable", "Demo non disponibile");
    const total = await prisma.candidate.count({
      where: { companyId: company.id, email: { endsWith: DEMO_DOMAIN } },
    });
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
