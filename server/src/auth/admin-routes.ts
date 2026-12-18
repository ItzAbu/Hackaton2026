import type { FastifyInstance } from "fastify";
import { prisma } from "../db/client.js";
import { AppError, parse } from "../middleware/errors.js";
import { signToken } from "./plugin.js";

const publicAdmin = (a: { id: string; email: string }) => ({ id: a.id, email: a.email });

export async function adminAuthRoutes(app: FastifyInstance) {
  app.get("/me", { preHandler: app.authenticateAdmin }, async (request) => {
    const admin = await prisma.admin.findUnique({ where: { id: request.adminId } });
    if (!admin) throw new AppError(401, "unauthorized", "Token non valido");
    return { admin: publicAdmin(admin) };
  });
}
