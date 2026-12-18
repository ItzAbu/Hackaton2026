// Costruisce l'app Fastify: plugin comuni e rotte. Usato da index.ts e dai test.
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { registerErrorHandler } from "./middleware/errors.js";
import { registerRateLimit } from "./middleware/rate-limit.js";
import { registerAuth } from "./auth/plugin.js";
import { authRoutes } from "./auth/routes.js";
import { playRoutes } from "./routes/play.js";
import { candidateAuthRoutes } from "./auth/candidate-routes.js";
import { adminAuthRoutes } from "./auth/admin-routes.js";
import { loginRoutes } from "./auth/login-routes.js";
import { portalRoutes } from "./routes/portal.js";
import { companyReviewRoutes } from "./routes/company-review.js";
import { companyGamesRoutes } from "./routes/company-games.js";
import { companyRequestRoutes } from "./routes/company-request.js";
import { adminCompanyRequestRoutes } from "./admin/company-requests.js";
import { adminRoutes } from "./admin/routes.js";
import { candidateRoutes } from "./routes/candidates.js";
import { demoRoutes } from "./routes/demo.js";

// Il token d'invito è la credenziale del candidato: mai nei log
function maskToken(url: string): string {
  // vale per le API e per le pagine del sito servite dallo stesso server
  return url.replace(/^(\/api)?\/play\/[^/?]+/, "$1/play/***").replace(/([?&]code=)[^&]+/, "$1***");
}

export async function buildApp(opts: { logger?: boolean } = {}) {
  // Nessun log di IP né del nome macchina (docs/dati.md)
  const app = Fastify({
    logger: opts.logger === false ? false : { level: "info", base: null, serializers: { req: (req) => ({ method: req.method, url: maskToken(req.url) }) } },
  });
  await app.register(cors, { origin: config.webUrl });
  // Header di sicurezza: CSP compatibile con il sito (Vite, React, three.js), niente iframe, niente Referer
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        workerSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: "no-referrer" },
    crossOriginEmbedderPolicy: false,
    hsts: config.isProduction ? { maxAge: 15552000 } : false,
  });
  const webDist = config.webDist ? path.resolve(config.webDist) : undefined;
  const serveWeb = !!webDist && existsSync(path.join(webDist, "index.html"));
  registerErrorHandler(app, serveWeb);
  await registerRateLimit(app);
  await registerAuth(app);

  app.get("/api/health", async () => ({ ok: true }));
  await app.register(loginRoutes, { prefix: "/api" });
  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(playRoutes, { prefix: "/api/play" });
  await app.register(candidateRoutes, { prefix: "/api/candidates" });
  await app.register(demoRoutes, { prefix: "/api/demo" });
  // Parti 3 e 4 del sito e recensioni (docs/api-sito.md)
  await app.register(candidateAuthRoutes, { prefix: "/api/candidate" });
  await app.register(portalRoutes, { prefix: "/api/candidate" });
  await app.register(companyRequestRoutes, { prefix: "/api/candidate" });
  await app.register(companyReviewRoutes, { prefix: "/api/company" });
  await app.register(companyGamesRoutes, { prefix: "/api/company" });
  await app.register(adminAuthRoutes, { prefix: "/api/admin" });
  await app.register(adminRoutes, { prefix: "/api/admin" });
  await app.register(adminCompanyRequestRoutes, { prefix: "/api/admin" });

  // Sito compilato servito dallo stesso server (un solo indirizzo pubblico)
  // Niente wildcard: false: fisserebbe l'elenco dei file all'avvio e una ricompilazione darebbe pagina bianca
  if (serveWeb && webDist) await app.register(fastifyStatic, { root: webDist });

  return app;
}
