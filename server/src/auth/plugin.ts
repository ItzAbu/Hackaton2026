import type { FastifyInstance, FastifyRequest } from "fastify";
import jwt from "@fastify/jwt";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
  interface FastifyRequest {
    companyId: string;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

export async function registerAuth(app: FastifyInstance) {
  await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: "12h" } });
  app.decorateRequest("companyId", "");
  app.decorate("authenticate", async (request: FastifyRequest) => {
    try {
      const payload = await request.jwtVerify<{ sub: string }>();
      if (!payload.sub) throw new Error("sub mancante");
      request.companyId = payload.sub;
    } catch {
      throw new AppError(401, "unauthorized", "Token assente, scaduto o non valido");
    }
  });
}
