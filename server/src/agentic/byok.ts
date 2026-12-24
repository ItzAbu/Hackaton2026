// Proxy BYOK (docs/agentic-web.md): inoltra solo la chiave del visitatore, solo ai router in elenco
import { Readable } from "node:stream";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { config } from "../config.js";
import { AppError, parse } from "../middleware/errors.js";
import { ipLimit } from "../middleware/rate-limit.js";
import { BODY_LIMIT, callUpstream, chatSchema, readJson } from "./upstream.js";

const byokSchema = chatSchema.extend({ model: z.string().min(1) });

/** Errori della chiave, del modello o del credito del visitatore: non è il sito a essere guasto */
const VISITOR_ERRORS = [400, 401, 402, 403, 404, 429];

export const byokRoutes: FastifyPluginAsync = async (app) => {
  const perMinute = ipLimit(30, 60_000);

  app.post("/byok/chat/completions", { bodyLimit: BODY_LIMIT, onRequest: async (req) => perMinute(req) }, async (req, reply) => {
    const authorization = req.headers.authorization ?? "";
    if (!/^Bearer [\x21-\x7e]+$/.test(authorization)) throw new AppError(400, "validation_error", "Manca la chiave del modello");
    const router = String(req.headers["x-agentic-router"] ?? "").replace(/\/+$/, "");
    if (!config.agentic.byokRouters.includes(router)) throw new AppError(400, "validation_error", "Router non ammesso");
    const input = parse(byokSchema, req.body);

    const res = await callUpstream(router, authorization, input, config.agentic.byokTimeoutMs, VISITOR_ERRORS);
    if (!input.stream) return readJson(res);
    return reply
      .header("Content-Type", "text/event-stream; charset=utf-8")
      .header("Cache-Control", "no-cache")
      .send(Readable.fromWeb(res.body as any));
  });
};
