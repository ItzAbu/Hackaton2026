import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { adminLoginLimit } from "../middleware/rate-limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./plugin.js";

const loginBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

const publicAdmin = (a: { id: string; email: string }) => ({ id: a.id, email: a.email });

// Hash fittizio: login con email inesistente costa quanto uno reale
const dummyHash = hashPassword("password-fittizia-non-valida");

export async function adminAuthRoutes(app: FastifyInstance) {
  app.post("/login", { config: { rateLimit: adminLoginLimit } }, async (request) => {
    const body = parse(loginBody, request.body);
    const admin = await prisma.admin.findUnique({ where: { email: body.email } });
    const ok = await verifyPassword(body.password, admin ? admin.passwordHash : await dummyHash);
    if (!admin || !ok) throw new AppError(401, "unauthorized", "Email o password non corretti");
    return { token: signToken(app, admin.id, "admin"), admin: publicAdmin(admin) };
  });

  app.get("/me", { preHandler: app.authenticateAdmin }, async (request) => {
    const admin = await prisma.admin.findUnique({ where: { id: request.adminId } });
    if (!admin) throw new AppError(401, "unauthorized", "Token non valido");
    return { admin: publicAdmin(admin) };
  });
}
