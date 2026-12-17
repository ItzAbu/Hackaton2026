// Costruisce l'app Fastify: plugin comuni e rotte. Usato da index.ts e dai test.
import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config.js";
import { registerErrorHandler } from "./middleware/errors.js";
import { registerRateLimit } from "./middleware/rate-limit.js";
import { registerAuth } from "./auth/plugin.js";
import { authRoutes } from "./auth/routes.js";
import { playRoutes } from "./routes/play.js";
import { candidateRoutes } from "./routes/candidates.js";

export async function buildApp(opts: { logger?: boolean } = {}) {
  // Nessun log di IP né del nome macchina (docs/dati.md)
  const app = Fastify({
    logger: opts.logger === false ? false : { level: "info", base: null, serializers: { req: (req) => ({ method: req.method, url: req.url }) } },
  });
  await app.register(cors, { origin: config.webUrl });
  registerErrorHandler(app);
  await registerRateLimit(app);
  await registerAuth(app);

  app.get("/api/health", async () => ({ ok: true }));
  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(playRoutes, { prefix: "/api/play" });
  await app.register(candidateRoutes, { prefix: "/api/candidates" });

  return app;
}
