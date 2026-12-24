// Costruisce l'app Fastify: plugin comuni e rotte. Usato da index.ts e dai test.
import Fastify, { type FastifyRequest } from "fastify";
import cors, { type FastifyCorsOptions } from "@fastify/cors";
import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { Readable } from "node:stream";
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
import { resetRoutes } from "./auth/reset-routes.js";
import { portalRoutes } from "./routes/portal.js";
import { companyReviewRoutes } from "./routes/company-review.js";
import { companyGamesRoutes } from "./routes/company-games.js";
import { companyAiRoutes } from "./routes/company-ai.js";
import { companyPlanRoutes } from "./routes/company-plan.js";
import { customGameRoutes } from "./routes/custom-games.js";
import { positionRoutes } from "./routes/positions.js";
import { companyRequestRoutes } from "./routes/company-request.js";
import { teamInviteRoutes, teamRoutes } from "./routes/team.js";
import { adminCompanyRequestRoutes } from "./admin/company-requests.js";
import { adminRoutes } from "./admin/routes.js";
import { adminAiRoutes } from "./admin/ai.js";
import { candidateRoutes } from "./routes/candidates.js";
import { customRoomRoutes } from "./routes/custom-rooms.js";
import { loadCompanyRooms } from "./rooms/company-rooms.js";
import { demoRoutes } from "./routes/demo.js";
import { PUBLIC_AGENTIC_PATHS, publicAgenticRoutes } from "./agentic/public.js";
import { mcpRoutes } from "./agentic/mcp.js";
import { llmRoutes } from "./agentic/llm.js";
import { byokRoutes } from "./agentic/byok.js";

// Nei log solo il percorso: la query può avere nomi ed email cercati dall'admin o codici.
// Il token d'invito è la credenziale del candidato: mascherato nelle API e nelle pagine del sito
export function logPath(url: string): string {
  return url.split("?")[0].replace(/^(\/api)?\/play\/[^/]+/, "$1/play/***");
}

export async function buildApp(opts: { logger?: boolean } = {}) {
  // Nessun log di IP né del nome macchina (docs/dati.md)
  const app = Fastify({
    trustProxy: config.trustProxy,
    logger: opts.logger === false ? false : { level: "info", base: null, serializers: { req: (req) => ({ method: req.method, url: logPath(req.url) }) } },
  });
  // CORS aperto (senza credenziali) solo per i file pubblici della guida agentica e per l'MCP; il resto solo il nostro sito (il router anche per AGENTIC_ROUTER_ORIGINS)
  await app.register(cors, {
    delegator: (req: FastifyRequest, done: (err: Error | null, options: FastifyCorsOptions) => void) => {
      const url = req.url.split("?")[0];
      if (PUBLIC_AGENTIC_PATHS.includes(url)) return done(null, { origin: "*", methods: ["GET", "HEAD", "OPTIONS"] });
      if (url === "/api/agentic/mcp") {
        return done(null, { origin: "*", methods: ["POST", "OPTIONS"], allowedHeaders: ["Content-Type", "Accept", "Mcp-Protocol-Version", "Mcp-Session-Id"] });
      }
      // Siti scelti da noi: solo il router del modello, stessi limiti di spesa, nessuna credenziale
      if (url === "/api/agentic/llm/chat/completions" && config.agentic.routerOrigins.length) {
        return done(null, { origin: [config.webUrl, ...config.agentic.routerOrigins], methods: ["POST", "OPTIONS"], allowedHeaders: ["Content-Type"] });
      }
      done(null, { origin: config.webUrl });
    },
  });
  // Header di sicurezza (gli stessi per le pagine su Netlify: netlify.toml): CSP compatibile con il sito (Vite, React, three.js), niente iframe, niente Referer
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'", "data:"],
        // https: per caricare dal browser reti e MCP di altri siti (docs/agentic-web.md); in sviluppo anche il sito di prova locale
        connectSrc: ["'self'", "https:", ...(config.isProduction ? [] : ["http://localhost:*", "http://127.0.0.1:*"])],
        // Riquadro nascosto con le letture che altri siti offrono agli agenti (web/src/agentic/bridge.ts)
        frameSrc: ["'self'", "https:", ...(config.isProduction ? [] : ["http://localhost:*", "http://127.0.0.1:*"])],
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
  // Visore VR (WebXR) e schermo intero solo per il nostro sito; webcam, microfono e posizione mai (docs/dati.md)
  app.addHook("onRequest", async (_request, reply) => {
    reply.header("Permissions-Policy", "xr-spatial-tracking=(self), fullscreen=(self), camera=(), microphone=(), geolocation=()");
  });
  const webDist = config.webDist ? path.resolve(config.webDist) : undefined;
  const serveWeb = !!webDist && existsSync(path.join(webDist, "index.html"));
  registerErrorHandler(app, serveWeb);
  await registerRateLimit(app);
  await registerAuth(app);

  // Stanze pubblicate dalle aziende, anche da un'altra istanza: prima di ogni rotta, così nessuna può leggere un gioco
  // a metà (darebbe un risultato vuoto senza errori). Se il database non risponde la richiesta fallisce.
  app.addHook("onRequest", async (request) => {
    const url = request.routeOptions.url;
    // La guida agentica usa solo il catalogo standard: niente database per le sue rotte pubbliche
    if (url?.startsWith("/api/") && url !== "/api/health" && !url.startsWith("/api/agentic/")) await loadCompanyRooms(request.log);
  });

  app.get("/api/health", async () => ({ ok: true }));
  await app.register(loginRoutes, { prefix: "/api" });
  await app.register(resetRoutes, { prefix: "/api" });
  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(playRoutes, { prefix: "/api/play" });
  await app.register(candidateRoutes, { prefix: "/api/candidates" });
  await app.register(demoRoutes, { prefix: "/api/demo" });
  // Parti 3 e 4 del sito e recensioni (docs/api-sito.md)
  await app.register(candidateAuthRoutes, { prefix: "/api/candidate" });
  await app.register(portalRoutes, { prefix: "/api/candidate" });
  await app.register(companyRequestRoutes, { prefix: "/api/candidate" });
  await app.register(teamInviteRoutes, { prefix: "/api/candidate" });
  await app.register(teamRoutes, { prefix: "/api/company" });
  await app.register(companyReviewRoutes, { prefix: "/api/company" });
  await app.register(companyGamesRoutes, { prefix: "/api/company" });
  await app.register(companyPlanRoutes, { prefix: "/api/company" });
  await app.register(companyAiRoutes, { prefix: "/api/company" });
  await app.register(customGameRoutes, { prefix: "/api/company" });
  await app.register(positionRoutes, { prefix: "/api/company" });
  await app.register(customRoomRoutes, { prefix: "/api/company" });
  await app.register(adminAuthRoutes, { prefix: "/api/admin" });
  await app.register(adminRoutes, { prefix: "/api/admin" });
  await app.register(adminAiRoutes, { prefix: "/api/admin" });
  await app.register(adminCompanyRequestRoutes, { prefix: "/api/admin" });
  // Guida agentica (docs/agentic-web.md): file pubblici alla radice, MCP, router del modello e BYOK
  await app.register(publicAgenticRoutes);
  await app.register(mcpRoutes, { prefix: "/api/agentic" });
  await app.register(llmRoutes, { prefix: "/api/agentic" });
  await app.register(byokRoutes, { prefix: "/api/agentic" });

  // Sito compilato servito dallo stesso server (un solo indirizzo pubblico)
  // Niente wildcard: false: fisserebbe l'elenco dei file all'avvio e una ricompilazione darebbe pagina bianca
  if (serveWeb && webDist) {
    // Anteprima dei link: og:image vuole un indirizzo completo, quello di WEB_URL; in locale la riga non c'è
    app.addHook("onSend", async (_request, reply, payload) => {
      const site = config.webUrl.replace(/\/+$/, "");
      const html = reply.statusCode === 200 && String(reply.getHeader("content-type")).startsWith("text/html");
      if (!html || /\/\/(localhost|127\.0\.0\.1)\b/.test(site)) return payload;
      (payload as Readable).destroy?.();
      reply.removeHeader("content-length");
      const page = await readFile(path.join(webDist, "index.html"), "utf8");
      return page.replace(/<!-- og:image.*?-->/, `<meta property="og:image" content="${site}/og.jpg" />`);
    });
    await app.register(fastifyStatic, { root: webDist });
  }

  return app;
}
